/**
 * WhatsApp Service - Evolution API Integration
 * Envio de mensagens, templates, status de conexão
 */

import type { D1Database, KVNamespace } from '@cloudflare/workers-types';

interface Env {
  EVOLUTION_API_URL: string;
  EVOLUTION_API_KEY: string;
  EVOLUTION_INSTANCE: string;
  CACHE: KVNamespace;
  DB: D1Database;
}

interface SendMessageOptions {
  number: string;
  text?: string;
  template_name?: string;
  template_params?: Record<string, string>;
}

interface WhatsAppStatus {
  connected: boolean;
  instance_name: string;
  phone_number?: string;
  qr_code?: string;
  state?: string;
  last_update?: string;
}

// ============================================
// NORMALIZAÇÃO DE TELEFONE
// ============================================

export function normalizePhone(number: string): string {
  // Remove tudo que não é dígito
  let digits = number.replace(/\D/g, '');

  // Se já tem código do país (55)
  if (digits.startsWith('55')) {
    return digits;
  }

  // Se tem DDD + número (10 ou 11 dígitos)
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }

  // Se já começa com +
  if (number.startsWith('+')) {
    return number.replace('+', '');
  }

  throw new Error('Formato de telefone inválido');
}

function formatPhoneForEvolution(number: string): string {
  const normalized = normalizePhone(number);
  // Evolution API espera: 5511999999999 (sem +)
  return normalized;
}

// ============================================
// CHAMADAS PARA EVOLUTION API
// ============================================

async function evolutionFetch(env: Env, endpoint: string, options: RequestInit = {}) {
  const url = `${env.EVOLUTION_API_URL.replace(/\/$/, '')}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    'apikey': env.EVOLUTION_API_KEY,
    ...options.headers,
  };

  const response = await fetch(url, { ...options, headers });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Evolution API error (${response.status}): ${errorText}`);
  }

  return response.json();
}

// ============================================
// ENVIAR MENSAGEM DE TEXTO
// ============================================

export async function sendTextMessage(env: Env, number: string, text: string) {
  const formattedNumber = formatPhoneForEvolution(number);

  return evolutionFetch(env, `/message/sendText/${env.EVOLUTION_INSTANCE}`, {
    method: 'POST',
    body: JSON.stringify({
      number: formattedNumber,
      text,
      options: {
        delay: 1000,
        presence: 'composing',
      },
    }),
  });
}

// ============================================
// ENVIAR TEMPLATE (WhatsApp Business API)
// ============================================

export async function sendTemplateMessage(
  env: Env,
  number: string,
  templateName: string,
  params: Record<string, string> = {},
  languageCode = 'pt_BR'
) {
  const formattedNumber = formatPhoneForEvolution(number);

  // Converter params para formato da Evolution API
  const components = Object.entries(params).map(([key, value]) => ({
    type: 'body',
    parameters: [{ type: 'text', text: value }],
  }));

  return evolutionFetch(env, `/message/sendTemplate/${env.EVOLUTION_INSTANCE}`, {
    method: 'POST',
    body: JSON.stringify({
      number: formattedNumber,
      templateName,
      languageCode,
      components,
    }),
  });
}

// ============================================
// FUNÇÃO PRINCIPAL DE ENVIO
// ============================================

export async function sendWhatsAppMessage(env: Env, options: SendMessageOptions) {
  const { number, text, template_name, template_params } = options;

  if (template_name) {
    return sendTemplateMessage(env, number, template_name, template_params || {});
  }

  if (text) {
    return sendTextMessage(env, number, text);
  }

  throw new Error('text ou template_name é obrigatório');
}

// ============================================
// STATUS DA CONEXÃO
// ============================================

export async function getWhatsAppStatus(env: Env): Promise<WhatsAppStatus> {
  try {
    // Tentar buscar do cache primeiro (atualizado pelo webhook)
    const cached = await env.CACHE.get('whatsapp:connection:status', { type: 'json' });
    if (cached) {
      return cached as WhatsAppStatus;
    }

    // Se não tem cache, buscar da Evolution API
    const response = await evolutionFetch(env, `/instance/connectionState/${env.EVOLUTION_INSTANCE}`);

    const status: WhatsAppStatus = {
      connected: response.instance?.state === 'open',
      instance_name: env.EVOLUTION_INSTANCE,
      phone_number: response.instance?.profileName,
      state: response.instance?.state,
      last_update: new Date().toISOString(),
    };

    // Cache por 30 segundos
    await env.CACHE.put('whatsapp:connection:status', JSON.stringify(status), { expirationTtl: 30 });

    return status;
  } catch (error) {
    console.error('[WhatsApp Status] Error:', error);
    return {
      connected: false,
      instance_name: env.EVOLUTION_INSTANCE,
      state: 'error',
      last_update: new Date().toISOString(),
    };
  }
}

// ============================================
// OBTER QR CODE PARA PAREAMENTO
// ============================================

export async function getWhatsAppQRCode(env: Env): Promise<string | null> {
  try {
    const cached = await env.CACHE.get('whatsapp:qrcode', { type: 'json' });
    if (cached) {
      return (cached as any).qrcode;
    }

    const response = await evolutionFetch(env, `/instance/qrcode/${env.EVOLUTION_INSTANCE}`);

    if (response.qrcode) {
      await env.CACHE.put('whatsapp:qrcode', JSON.stringify({ qrcode: response.qrcode }), { expirationTtl: 60 });
      return response.qrcode;
    }

    return null;
  } catch (error) {
    console.error('[WhatsApp QR] Error:', error);
    return null;
  }
}

// ============================================
// PROCESSAR MENSAGEM RECEBIDA (Webhook)
// ============================================

export async function processIncomingMessage(env: Env, messageData: any) {
  const { DB, CACHE } = env;

  try {
    // Evolution API envia array de mensagens em data.messages
    const messages = messageData.messages || [messageData];

    for (const msg of messages) {
      // Ignorar mensagens próprias (fromMe)
      if (msg.key?.fromMe) continue;

      const from = msg.key?.remoteJid?.replace('@s.whatsapp.net', '') || '';
      const body = msg.message?.conversation ||
                   msg.message?.extendedTextMessage?.text ||
                   msg.message?.imageMessage?.caption ||
                   '';

      if (!from || !body) continue;

      // Normalizar telefone (remover @s.whatsapp.net e sufixos)
      const phone = from.replace('@s.whatsapp.net', '').replace('@c.us', '');

      // Salvar log de conversa
      const logId = crypto.randomUUID();
      const now = new Date().toISOString();

      await DB.prepare(`
        INSERT INTO conversation_logs (id, client_id, direction, message_type, content, created_at)
        VALUES (?, ?, 'inbound', 'text', ?, ?)
      `).bind(
        logId,
        null, // client_id será preenchido depois se encontrar
        body,
        now
      ).run();

      // Tentar vincular ao cliente existente
      const normalizedPhone = `+${phone}`;
      const client = await DB.prepare('SELECT id FROM clients WHERE phone = ?').bind(normalizedPhone).first();

      if (client) {
        await DB.prepare('UPDATE conversation_logs SET client_id = ? WHERE id = ?').bind(client.id, logId).run();
      }

      console.log(`[WhatsApp In] ${phone}: ${body.substring(0, 100)}`);
    }

    return { success: true, processed: messages.length };
  } catch (error) {
    console.error('[Process Incoming] Error:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
  }
}

// ============================================
// HANDLERS DE CONEXÃO E QR CODE
// ============================================

export async function handleConnectionUpdate(env: Env, data: any) {
  const { CACHE } = env;

  const status: WhatsAppStatus = {
    connected: data.state === 'open',
    instance_name: env.EVOLUTION_INSTANCE,
    state: data.state,
    last_update: new Date().toISOString(),
  };

  await CACHE.put('whatsapp:connection:status', JSON.stringify(status), { expirationTtl: 300 });

  console.log('[WhatsApp Connection] State:', data.state);
}

export async function handleQRCodeUpdate(env: Env, data: any) {
  const { CACHE } = env;

  if (data.qrcode) {
    await CACHE.put('whatsapp:qrcode', JSON.stringify({ qrcode: data.qrcode }), { expirationTtl: 300 });
    console.log('[WhatsApp QR] Novo QR Code gerado');
  }
}

// ============================================
// ENVIAR LEMBRETES (usado pelos cron jobs)
// ============================================

export async function sendReminder(
  env: Env,
  phone: string,
  templateName: string,
  params: Record<string, string>
): Promise<boolean> {
  try {
    await sendTemplateMessage(env, phone, templateName, params);
    return true;
  } catch (error) {
    console.error(`[Reminder] Falha ao enviar para ${phone}:`, error);
    return false;
  }
}

export async function sendTextReminder(
  env: Env,
  phone: string,
  text: string
): Promise<boolean> {
  try {
    await sendTextMessage(env, phone, text);
    return true;
  } catch (error) {
    console.error(`[Text Reminder] Falha ao enviar para ${phone}:`, error);
    return false;
  }
}