/**
 * Handlers para WhatsApp
 * Status, envio de mensagens, teste de templates
 */

import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import type { Bindings, Variables } from '../index';
import { requireAdmin } from '../middleware/auth';
import { sendWhatsAppMessage, getWhatsAppStatus } from '../services/whatsapp';

const whatsapp = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// Schema para envio
const SendMessageSchema = z.object({
  number: z.string().min(10),
  text: z.string().optional(),
  template_name: z.string().optional(),
  template_params: z.record(z.string()).optional(),
}).refine(
  data => data.text || data.template_name,
  { message: 'text ou template_name é obrigatório' }
);

export const whatsappHandlers = {
  // ============================================
  // STATUS DA CONEXÃO
  // ============================================

  async getStatus(c: any) {
    const status = await getWhatsAppStatus(c.env);
    return c.json({ success: true, data: status });
  },

  // ============================================
  // ENVIAR MENSAGEM
  // ============================================

  async sendMessage(c: any) {
    const input = SendMessageSchema.parse(await c.req.json());
    const { number, text, template_name, template_params } = input;

    try {
      const result = await sendWhatsAppMessage(c.env, {
        number,
        text,
        template_name,
        template_params,
      });

      return c.json({ success: true, data: result });
    } catch (error) {
      console.error('[WhatsApp Send] Error:', error);
      throw new HTTPException(500, { message: 'Erro ao enviar mensagem' });
    }
  },

  // ============================================
  // TESTAR TEMPLATE
  // ============================================

  async testTemplate(c: any) {
    const schema = z.object({
      template_name: z.string(),
      test_number: z.string().optional(),
      params: z.record(z.string()).optional(),
    });

    const input = schema.parse(await c.req.json());
    const { template_name, test_number, params } = input;

    const number = test_number || c.env.ADMIN_PHONE;

    if (!number) {
      throw new HTTPException(400, { message: 'Número de teste não configurado' });
    }

    try {
      const result = await sendWhatsAppMessage(c.env, {
        number,
        template_name,
        template_params: params,
      });

      return c.json({ success: true, data: result });
    } catch (error) {
      console.error('[WhatsApp Test Template] Error:', error);
      throw new HTTPException(500, { message: 'Erro ao testar template' });
    }
  },
};