/**
 * Handlers para IA / Chat
 * Chat, conversas, base de conhecimento, prompt editor, logs
 */

import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import type { Bindings, Variables } from '../index';
import { requireAdmin } from '../middleware/auth';
import { aiRateLimiter } from '../middleware/rate-limiter';
import { OpenAI } from 'openai';
import { AI_FUNCTIONS } from '../services/ai-functions';
import { SYSTEM_PROMPT } from '../services/ai-prompt';

const ai = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// Aplicar rate limiter específico para IA
ai.use('*', aiRateLimiter);

// ============================================
// CHAT COM IA
// ============================================

export const aiHandlers = {
  async chat(c: any) {
    const schema = z.object({
      messages: z.array(z.object({
        role: z.enum(['user', 'assistant', 'system', 'function']),
        content: z.string(),
        function_call: z.object({
          name: z.string(),
          arguments: z.string(),
        }).optional(),
        function_result: z.object({
          name: z.string(),
          result: z.string(),
        }).optional(),
      })),
      client_phone: z.string().optional(),
      stream: z.boolean().default(false),
    });

    const input = schema.parse(await c.req.json());
    const { messages, client_phone, stream } = input;

    const db = c.env.DB;
    const openai = new OpenAI({ apiKey: c.env.OPENAI_API_KEY });

    // Buscar contexto do cliente se telefone fornecido
    let clientContext = null;
    let upcomingAppointments = [];

    if (client_phone) {
      // Normalizar telefone
      const normalizedPhone = client_phone.startsWith('+') ? client_phone : `+55${client_phone.replace(/\D/g, '')}`;

      const client = await db.prepare(`
        SELECT * FROM clients WHERE phone = ?
      `).bind(normalizedPhone).first();

      if (client) {
        clientContext = client;
        // Buscar próximos agendamentos
        const appointments = await db.prepare(`
          SELECT a.*, s.name as service_name, p.name as professional_name
          FROM appointments a
          JOIN services s ON a.service_id = s.id
          JOIN professionals p ON a.professional_id = p.id
          WHERE a.client_id = ?
          AND a.status IN ('pending', 'confirmed')
          AND date(a.scheduled_at) >= date('now')
          ORDER BY a.scheduled_at ASC
          LIMIT 5
        `).bind(client.id).all();
        upcomingAppointments = appointments.results;
      }
    }

    // Buscar configurações do salão
    const settings = await db.prepare('SELECT key, value FROM settings').all();
    const salonSettings: Record<string, string> = {};
    settings.results.forEach((s: any) => { salonSettings[s.key] = s.value; });

    // Preparar mensagens para OpenAI
    const systemMessage = {
      role: 'system' as const,
      content: SYSTEM_PROMPT(salonSettings),
    };

    // Adicionar contexto do cliente
    let contextMessage = '';
    if (clientContext) {
      contextMessage = `\n\n--- CONTEXTO DO CLIENTE ---
Nome: ${clientContext.name}
Telefone: ${clientContext.phone}
Total de visitas: ${clientContext.total_visits}
Total gasto: ${clientContext.total_spent_cents / 100} BRL
Última visita: ${clientContext.last_visit_at || 'Nenhuma'}
Profissional preferida: ${clientContext.preferred_professional_id || 'Nenhuma'}
Observações: ${clientContext.notes || 'Nenhuma'}
Alergias: ${clientContext.allergies || 'Nenhuma'}`;

      if (upcomingAppointments.length > 0) {
        contextMessage += `\n\nPróximos agendamentos:`;
        upcomingAppointments.forEach((a: any) => {
          contextMessage += `\n- ${a.service_name} em ${new Date(a.scheduled_at).toLocaleString('pt-BR')} com ${a.professional_name}`;
        });
      }
    }

    const fullMessages = [
      systemMessage,
      ...(contextMessage ? [{ role: 'system' as const, content: contextMessage }] : []),
      ...messages,
    ];

    // Chamar OpenAI com function calling
    const completion = await openai.chat.completions.create({
      model: c.env.OPENAI_MODEL || 'gpt-4o-mini',
      temperature: parseFloat(c.env.OPENAI_TEMPERATURE || '0.3'),
      max_tokens: parseInt(c.env.OPENAI_MAX_TOKENS || '500'),
      messages: fullMessages,
      tools: AI_FUNCTIONS,
      tool_choice: 'auto',
      stream,
    });

    if (stream) {
      // Streaming response
      const encoder = new TextEncoder();
      const readable = new ReadableStream({
        async start(controller) {
          for await (const chunk of completion) {
            const content = chunk.choices[0]?.delta?.content || '';
            if (content) {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content })}\n\n`));
            }
            // Handle function calls in streaming
            const toolCalls = chunk.choices[0]?.delta?.tool_calls;
            if (toolCalls) {
              // Function calls não suportam streaming bem, logar para debug
              console.log('[AI Stream] Function calls:', toolCalls);
            }
          }
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
        },
      });

      return new Response(readable, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
        },
      });
    }

    const message = completion.choices[0].message;
    const toolCalls = message.tool_calls;

    // Se há function calls, executar
    let functionResults: any[] = [];
    if (toolCalls && toolCalls.length > 0) {
      for (const toolCall of toolCalls) {
        const functionName = toolCall.function.name;
        const functionArgs = JSON.parse(toolCall.function.arguments);

        const fn = AI_FUNCTIONS.find(f => f.name === functionName);
        if (fn) {
          try {
            // Contexto para a function
            const context = {
              client: clientContext,
              upcoming_appointments: upcomingAppointments,
              current_time: new Date().toISOString(),
              salon_settings: salonSettings,
            };

            const result = await fn.handler(functionArgs, context);
            functionResults.push({
              call_id: toolCall.id,
              name: functionName,
              result,
            });
          } catch (error) {
            console.error(`[AI Function Error] ${functionName}:`, error);
            functionResults.push({
              call_id: toolCall.id,
              name: functionName,
              result: null,
              error: error instanceof Error ? error.message : 'Erro desconhecido',
            });
          }
        }
      }
    }

    // Log da conversa
    const logId = crypto.randomUUID();
    const now = new Date().toISOString();
    const clientId = clientContext?.id;

    await db.prepare(`
      INSERT INTO conversation_logs (id, client_id, direction, message_type, content, ai_intent, ai_response, function_calls, created_at)
      VALUES (?, ?, 'inbound', 'text', ?, ?, ?, ?, ?)
    `).bind(
      logId,
      clientId,
      messages[messages.length - 1]?.content || '',
      functionResults.length > 0 ? functionResults[0].name : null,
      message.content || '',
      JSON.stringify(functionResults),
      now
    ).run();

    // Se houve function calls, fazer segunda chamada para IA responder com resultados
    let finalResponse = message.content || '';

    if (functionResults.length > 0) {
      const secondCompletion = await openai.chat.completions.create({
        model: c.env.OPENAI_MODEL || 'gpt-4o-mini',
        temperature: 0.3,
        max_tokens: 500,
        messages: [
          ...fullMessages,
          {
            role: 'assistant',
            content: message.content,
            tool_calls: toolCalls!.map(tc => ({
              id: tc.id,
              type: 'function' as const,
              function: { name: tc.function.name, arguments: tc.function.arguments },
            })),
          },
          ...functionResults.map(fr => ({
            role: 'function' as const,
            tool_call_id: fr.call_id,
            name: fr.name,
            content: JSON.stringify(fr.result || { error: fr.error }),
          })),
        ],
      });

      finalResponse = secondCompletion.choices[0].message.content || finalResponse;

      // Log da resposta final
      await db.prepare(`
        INSERT INTO conversation_logs (id, client_id, direction, message_type, content, ai_intent, created_at)
        VALUES (?, ?, 'outbound', 'text', ?, ?, ?)
      `).bind(
        crypto.randomUUID(),
        clientId,
        finalResponse,
        functionResults[0]?.name || 'response',
        new Date().toISOString()
      ).run();
    }

    // Verificar se deve escalar para humano
    const escalated = finalResponse.includes('[ESCALAR]') || messages.some(m => m.content.toLowerCase().includes('falar com humano') || m.content.toLowerCase().includes('atendente'));

    return c.json({
      success: true,
      data: {
        message: finalResponse.replace('[ESCALAR]', '').trim(),
        function_calls: functionResults,
        escalated,
        intent: functionResults[0]?.name,
      },
    });
  },

  // ============================================
  // LISTAR CONVERSAS
  // ============================================

  async listConversations(c: any) {
    const query = c.req.query();
    const db = c.env.DB;
    const user = c.get('user');

    const page = parseInt(query.page) || 1;
    const limit = Math.min(parseInt(query.limit) || 20, 100);
    const offset = (page - 1) * limit;

    // Últimas conversas agrupadas por cliente
    const conversations = await db.prepare(`
      SELECT
        cl.client_id,
        c.name as client_name,
        c.phone as client_phone,
        MAX(cl.created_at) as last_message_at,
        COUNT(*) as message_count,
        MAX(CASE WHEN cl.direction = 'inbound' THEN cl.content END) as last_client_message,
        MAX(CASE WHEN cl.direction = 'outbound' THEN cl.content END) as last_ai_message,
        MAX(cl.ai_intent) as last_intent
      FROM conversation_logs cl
      JOIN clients c ON cl.client_id = c.id
      WHERE cl.client_id IS NOT NULL
      GROUP BY cl.client_id, c.name, c.phone
      ORDER BY last_message_at DESC
      LIMIT ? OFFSET ?
    `).bind(limit, offset).all();

    return c.json({
      success: true,
      data: conversations.results,
      pagination: { page, limit },
    });
  },

  // ============================================
  // DETALHAR CONVERSA
  // ============================================

  async getConversation(c: any) {
    const clientId = c.req.param('id');
    const db = c.env.DB;

    const client = await db.prepare('SELECT * FROM clients WHERE id = ?').bind(clientId).first();
    if (!client) {
      throw new HTTPException(404, { message: 'Cliente não encontrado' });
    }

    const messages = await db.prepare(`
      SELECT * FROM conversation_logs
      WHERE client_id = ?
      ORDER BY created_at ASC
      LIMIT 100
    `).bind(clientId).all();

    return c.json({
      success: true,
      data: {
        client,
        messages: messages.results,
      },
    });
  },

  // ============================================
  // ASSUMIR CONVERSA (humano assume)
  // ============================================

  async takeoverConversation(c: any) {
    const clientId = c.req.param('id');
    const db = c.env.DB;
    const user = c.get('user');

    const client = await db.prepare('SELECT * FROM clients WHERE id = ?').bind(clientId).first();
    if (!client) {
      throw new HTTPException(404, { message: 'Cliente não encontrado' });
    }

    // Notificar admin via WhatsApp (opcional)
    const adminPhone = c.env.ADMIN_PHONE;
    if (adminPhone) {
      const { sendWhatsAppMessage } = await import('../services/whatsapp');
      await sendWhatsAppMessage(c.env, {
        number: adminPhone,
        text: `🤝 *Assumiu conversa*\n${user.name} assumiu o atendimento de ${client.name} (${client.phone}).`,
      });
    }

    return c.json({ success: true, message: 'Conversa assumida com sucesso' });
  },

  // ============================================
  // BASE DE CONHECIMENTO (FAQ)
  // ============================================

  async getKnowledgeBase(c: any) {
    const db = c.env.DB;

    const entries = await db.prepare(`
      SELECT * FROM knowledge_base ORDER BY category, question ASC
    `).all();

    return c.json({ success: true, data: entries.results });
  },

  async createKnowledgeEntry(c: any) {
    const schema = z.object({
      category: z.string().min(1).max(50),
      question: z.string().min(5).max(200),
      answer: z.string().min(10).max(2000),
      keywords: z.array(z.string()).optional(),
    });

    const input = schema.parse(await c.req.json());
    const db = c.env.DB;

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    await db.prepare(`
      INSERT INTO knowledge_base (id, category, question, answer, keywords, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).bind(id, input.category, input.question, input.answer, JSON.stringify(input.keywords || []), now, now).run();

    return c.json({ success: true, data: { id, ...input } }, 201);
  },

  async updateKnowledgeEntry(c: any) {
    const id = c.req.param('id');
    const schema = z.object({
      category: z.string().optional(),
      question: z.string().optional(),
      answer: z.string().optional(),
      keywords: z.array(z.string()).optional(),
    });

    const input = schema.parse(await c.req.json());
    const db = c.env.DB;

    const existing = await db.prepare('SELECT * FROM knowledge_base WHERE id = ?').bind(id).first();
    if (!existing) {
      throw new HTTPException(404, { message: 'Entrada não encontrada' });
    }

    const fields: string[] = [];
    const params: any[] = [];

    Object.entries(input).forEach(([key, value]) => {
      if (value !== undefined) {
        fields.push(`${key} = ?`);
        params.push(key === 'keywords' ? JSON.stringify(value) : value);
      }
    });

    if (fields.length === 0) {
      throw new HTTPException(400, { message: 'Nenhum campo para atualizar' });
    }

    fields.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(id);

    await db.prepare(`UPDATE knowledge_base SET ${fields.join(', ')} WHERE id = ?`).bind(...params).run();

    return c.json({ success: true, message: 'Entrada atualizada' });
  },

  async deleteKnowledgeEntry(c: any) {
    const id = c.req.param('id');
    const db = c.env.DB;

    await db.prepare('DELETE FROM knowledge_base WHERE id = ?').bind(id).run();

    return c.json({ success: true, message: 'Entrada excluída' });
  },

  // ============================================
  // PROMPT EDITOR
  // ============================================

  async getPrompt(c: any) {
    const db = c.env.DB;

    const prompt = await db.prepare('SELECT value FROM settings WHERE key = ?').bind('ai_system_prompt').first<{ value: string }>();

    return c.json({
      success: true,
      data: {
        prompt: prompt?.value || SYSTEM_PROMPT({}),
        default_prompt: SYSTEM_PROMPT({}),
      },
    });
  },

  async updatePrompt(c: any) {
    const schema = z.object({
      prompt: z.string().min(100),
    });

    const input = schema.parse(await c.req.json());
    const db = c.env.DB;
    const now = new Date().toISOString();

    await db.prepare(`
      INSERT INTO settings (key, value, updated_at)
      VALUES ('ai_system_prompt', ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = ?, updated_at = ?
    `).bind(input.prompt, now, input.prompt, now).run();

    return c.json({ success: true, message: 'Prompt atualizado' });
  },

  // ============================================
  // LOGS DE FUNCTION CALLING
  // ============================================

  async getFunctionLogs(c: any) {
    const query = c.req.query();
    const db = c.env.DB;

    const page = parseInt(query.page) || 1;
    const limit = Math.min(parseInt(query.limit) || 50, 200);
    const offset = (page - 1) * limit;

    const logs = await db.prepare(`
      SELECT * FROM conversation_logs
      WHERE function_calls IS NOT NULL AND function_calls != ''
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `).bind(limit, offset).all();

    return c.json({ success: true, data: logs.results });
  },
};