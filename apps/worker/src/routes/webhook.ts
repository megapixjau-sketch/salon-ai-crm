import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { Bindings, Variables } from '../index';
import {
  handleConnectionUpdate,
  handleQRCodeUpdate,
  processIncomingMessage,
  sendWhatsAppMessage,
} from '../services/whatsapp';
import { webhookRateLimiter } from '../middleware/rate-limiter';

const webhook = new Hono<{ Bindings: Bindings; Variables: Variables }>();

webhook.use('*', webhookRateLimiter);

webhook.post('/whatsapp', async (c) => {
  const secret = c.req.header('X-Webhook-Secret') || c.req.query('secret');

  if (!secret || secret !== c.env.WEBHOOK_SECRET) {
    throw new HTTPException(401, { message: 'Webhook secret invalido' });
  }

  try {
    const body = await c.req.json();
    switch (body.event) {
      case 'messages.upsert':
        await processIncomingMessage(c.env, body.data);
        break;
      case 'messages.update':
        console.log('[Webhook] Message update:', body.data.key?.id);
        break;
      case 'connection.update':
        await handleConnectionUpdate(c.env, body.data);
        break;
      case 'qr.updated':
        await handleQRCodeUpdate(c.env, body.data);
        break;
      default:
        console.log('[Webhook] Evento nao tratado:', body.event);
    }

    return c.json({ success: true, received: true });
  } catch (error) {
    console.error('[Webhook] Erro ao processar:', error);
    throw new HTTPException(500, { message: 'Erro interno ao processar webhook' });
  }
});

webhook.get('/whatsapp/status', async (c) => {
  try {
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

webhook.post('/whatsapp/send', async (c) => {
  const body = await c.req.json();
  const { number, text, template_name, template_params } = body;

  if (!number || (!text && !template_name)) {
    throw new HTTPException(400, { message: 'number e (text ou template_name) sao obrigatorios' });
  }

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
});

webhook.post('/test', (c) => c.json({
  success: true,
  message: 'Webhook funcionando!',
  timestamp: new Date().toISOString(),
}));

export { webhook };
export { webhook as webhookRoutes };
