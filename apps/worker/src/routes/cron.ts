/**
 * Cron Routes - Jobs agendados pelo Cloudflare
 * Chamados automaticamente pelos triggers definidos no wrangler.toml
 *
 * Endpoints protegidos - só podem ser chamados pelo Cloudflare Cron
 */

import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { Bindings, Variables } from '../index';

// Importar handlers de cron
import { sendReminders24h, sendReminders2h } from '../cron/reminders';
import { checkManutencaoAlerts } from '../cron/manutencao';
import { detectNoShows } from '../cron/no-show';
import { sendDailySummary } from '../cron/daily-summary';
import { sendReativacaoAlerts } from '../cron/reativacao';
import { calculateCommissions } from '../cron/commissions';
import { sendBirthdayGreetings } from '../cron/birthday';

const cron = new Hono<{ Bindings: Bindings; Variables: Variables }>();

/**
 * Middleware para validar que a requisição veio do Cloudflare Cron
 * Verifica header cf-scheduled ou secret
 */
async function verifyCronAuth(c: any, next: () => Promise<void>) {
  // Em produção, Cloudflare envia header cf-scheduled
  const isCron = c.req.header('cf-scheduled') === 'true';

  // Ou valida secret para testes manuais
  const secret = c.req.header('X-Cron-Secret') || c.req.query('secret');
  const validSecret = secret === c.env.WEBHOOK_SECRET; // Reusa o secret

  if (!isCron && !validSecret) {
    throw new HTTPException(401, { message: 'Não autorizado - apenas Cloudflare Cron' });
  }

  await next();
}

cron.use('*', verifyCronAuth);

// ============================================
// LEMBRETES (a cada 15 min)
// ============================================

/**
 * POST /cron/reminders/24h
 * Envia lembretes para agendamentos em 24h
 */
cron.post('/reminders/24h', async (c) => {
  console.log('[Cron] Iniciando lembretes 24h...');
  const result = await sendReminders24h(c.env);
  return c.json({ success: true, ...result });
});

/**
 * POST /cron/reminders/2h
 * Envia lembretes para agendamentos em 2h
 */
cron.post('/reminders/2h', async (c) => {
  console.log('[Cron] Iniciando lembretes 2h...');
  const result = await sendReminders2h(c.env);
  return c.json({ success: true, ...result });
});

// ============================================
// MANUTENÇÃO / RETORNO (diário 09:00)
// ============================================

/**
 * POST /cron/manutencao
 * Verifica clientes que precisam de manutenção (18 dias pós alongamento)
 */
cron.post('/manutencao', async (c) => {
  console.log('[Cron] Verificando alertas de manutenção...');
  const result = await checkManutencaoAlerts(c.env);
  return c.json({ success: true, ...result });
});

// ============================================
// NO-SHOW DETECTION (diário 06:00)
// ============================================

/**
 * POST /cron/no-show
 * Marca agendamentos passados não concluídos como no-show
 */
cron.post('/no-show', async (c) => {
  console.log('[Cron] Detectando no-shows...');
  const result = await detectNoShows(c.env);
  return c.json({ success: true, ...result });
});

// ============================================
// RESUMO DIÁRIO (diário 09:00)
// ============================================

/**
 * POST /cron/daily-summary
 * Envia resumo do dia para admin
 */
cron.post('/daily-summary', async (c) => {
  console.log('[Cron] Enviando resumo diário...');
  const result = await sendDailySummary(c.env);
  return c.json({ success: true, ...result });
});

// ============================================
// ANIVERSÁRIOS (diário 09:00)
// ============================================

/**
 * POST /cron/birthday
 * Envia parabéns para aniversariantes do dia
 */
cron.post('/birthday', async (c) => {
  console.log('[Cron] Enviando felicitações de aniversário...');
  const result = await sendBirthdayGreetings(c.env);
  return c.json({ success: true, ...result });
});

// ============================================
// REATIVAÇÃO (semanal - Segunda 09:00)
// ============================================

/**
 * POST /cron/reativacao
 * Envia campanhas para clientes inativos > 45 dias
 */
cron.post('/reativacao', async (c) => {
  console.log('[Cron] Enviando campanhas de reativação...');
  const result = await sendReativacaoAlerts(c.env);
  return c.json({ success: true, ...result });
});

// ============================================
// COMISSÕES (mensal - Dia 1, 00:00)
// ============================================

/**
 * POST /cron/commissions
 * Calcula comissões do mês anterior
 */
cron.post('/commissions', async (c) => {
  console.log('[Cron] Calculando comissões mensais...');
  const result = await calculateCommissions(c.env);
  return c.json({ success: true, ...result });
});

// ============================================
// HEALTH CHECK DO CRON
// ============================================

cron.get('/health', (c) => {
  return c.json({
    success: true,
    message: 'Cron endpoints ativos',
    timestamp: new Date().toISOString(),
    triggers: [
      'reminders/24h (*/15)',
      'reminders/2h (*/15)',
      'manutencao (0 9 * * *)',
      'no-show (0 6 * * *)',
      'daily-summary (0 9 * * *)',
      'birthday (0 9 * * *)',
      'reativacao (0 9 * * 1)',
      'commissions (0 0 1 * *)',
    ],
  });
});

export { cron };
export { cron as cronRoutes };