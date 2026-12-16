/**
 * Webhook Routes - Evolution API (WhatsApp)
 * Recebe mensagens, status de conexão, QR codes
 */

import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { Bindings, Variables } from '../index';
import { webhookRateLimiter } from '../middleware/rate-limiter';
import { processIncomingMessage } from '../services/whatsapp-processor';
import { handleConnectionUpdate, handleQRCodeUpdate } from '../services/whatsapp-handlers';

const webhook = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// Aplicar rate limiter específico para webhook
webhook.use('*', webhookRateLimiter);

/**
 * POST /webhook/whatsapp
 * Endpoint principal para receber mensagens da Evolution API
 */
webhook.post('/whatsapp', async (c) => {
  const secret = c.req.header('X-Webhook-Secret') || c.req.query('secret');
  const expectedSecret = c.env.WEBHOOK_SECRET;

  // Validar secret do webhook
  if (!secret || secret !== expectedSecret) {
    console.warn('Webhook secret inválido', { received: secret ? 'present' : 'missing' });
    throw new HTTPException(401, { message: 'Webhook secret inválido' });
  }

  try {
    const body = await c.req.json();
    const event = body.event;

    console.log(`[Webhook] Evento recebido: ${event}`, { instance: body.instance });

    switch (event) {
      case 'messages.upsert':
        // Nova mensagem recebida
        await processIncomingMessage(c.env, body.data);
        break;

      case 'messages.update':
        // Mensagem atualizada (status: sent, delivered, read)
        // Opcional: atualizar status no banco
        console.log('[Webhook] Message update:', body.data.key?.id);
        break;

      case 'connection.update':
        // Status de conexão mudou (open, close, connecting)
        await handleConnectionUpdate(c.env, body.data);
        break;

      case 'qr.updated':
        // QR Code atualizado para pareamento
        await handleQRCodeUpdate(c.env, body.data);
        break;

      default:
        console.log('[Webhook] Evento não tratado:', event);
    }

    return c.json({ success: true, received: true });
  } catch (error) {
    console.error('[Webhook] Erro ao processar:', error);
    throw new HTTPException(500, { message: 'Erro interno ao processar webhook' });
  }
});

/**
 * GET /webhook/whatsapp/status
 * Verifica status da conexão WhatsApp (para dashboard)
 */
webhook.get('/whatsapp/status', async (c) => {
  try {
    // Buscar status do KV (atualizado pelo connection.update)
    const status = await c.env.CACHE.get('whatsapp:connection:status', { type: 'json' });

    return c.json({
      success: true,
      data: status || {
        connected: false,
        state: 'disconnected',
        last_update: null,
      },
    });
  } catch (error) {
    console.error('[Webhook Status] Erro:', error);
    return c.json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Erro ao buscar status' },
    }, 500);
  }
});

/**
 * POST /webhook/whatsapp/send
 * Envia mensagem via WhatsApp (para dashboard/admin)
 * Requer auth (será protegido pelo middleware auth)
 */
webhook.post('/whatsapp/send', async (c) => {
  const body = await c.req.json();
  const { number, text, template_name, template_params } = body;

  if (!number || (!text && !template_name)) {
    throw new HTTPException(400, { message: 'number e (text ou template_name) são obrigatórios' });
  }

  try {
    const { sendWhatsAppMessage } = await import('../services/whatsapp');
    const result = await sendWhatsAppMessage(c.env, {
      number,
      text,
      template_name,
      template_params,
    });

    return c.json({ success: true, data: result });
  } catch (error) {
    console.error('[Webhook Send] Erro:', error);
    throw new HTTPException(500, { message: 'Erro ao enviar mensagem' });
  }
});

/**
 * POST /webhook/test
 * Endpoint de teste para validar webhook
 */
webhook.post('/test', async (c) => {
  return c.json({
    success: true,
    message: 'Webhook funcionando!',
    timestamp: new Date().toISOString(),
  });
});

export { webhook };