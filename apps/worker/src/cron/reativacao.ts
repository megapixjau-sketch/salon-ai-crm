/**
 * Cron Job - Reativação de Clientes Inativos
 * Roda semanalmente (Segunda 09:00)
 * Envia campanha para clientes sem visitar há > 45 dias
 */

import type { D1Database } from '@cloudflare/workers-types';
import { sendTextMessage, sendTemplateMessage } from '../services/whatsapp';

interface Env {
  DB: D1Database;
  EVOLUTION_API_URL: string;
  EVOLUTION_API_KEY: string;
  EVOLUTION_INSTANCE: string;
}

/**
 * Enviar campanhas de reativação
 */
export async function sendReativacaoAlerts(env: Env): Promise<{ sent: number; failed: number; errors: string[] }> {
  const { DB } = env;

  // Buscar configuração de dias (padrão 45)
  const daysSetting = await DB.prepare('SELECT value FROM settings WHERE key = ?').bind('reativacao_days').first<{ value: string }>();
  const inactiveDays = parseInt(daysSetting?.value || '45');

  // Buscar template
  const templateSetting = await DB.prepare('SELECT value FROM settings WHERE key = ?').bind('reminder_reativacao_template').first<{ value: string }>();
  const template = templateSetting?.value || `Oi {{nome}}! Sentimos sua falta! Faz {{dias_sem_vir}} dias que não nos visita. Volta pra gente? Temos horários livres esta semana! 💕`;

  // Buscar clientes inativos
  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() - inactiveDays);
  const targetDateStr = targetDate.toISOString().split('T')[0];

  const clients = await DB.prepare(`
    SELECT id, name, phone, last_visit_at
    FROM clients
    WHERE total_visits > 0
    AND last_visit_at IS NOT NULL
    AND date(last_visit_at) <= ?
    AND phone IS NOT NULL
    AND phone != ''
    -- Que NÃO têm agendamento futuro
    AND id NOT IN (
      SELECT DISTINCT client_id FROM appointments
      WHERE status IN ('pending', 'confirmed')
      AND date(scheduled_at) >= date('now')
    )
    -- E não receberam reativação nos últimos 30 dias
    AND id NOT IN (
      SELECT DISTINCT client_id FROM conversation_logs
      WHERE direction = 'outbound'
      AND ai_intent = 'reativacao'
      AND date(created_at) >= date('now', '-30 days')
    )
  `).bind(targetDateStr).all();

  let sent = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const client of clients.results) {
    try {
      const lastVisit = client.last_visit_at ? new Date(client.last_visit_at).toLocaleDateString('pt-BR') : 'um tempo';
      const daysSince = Math.floor((new Date().getTime() - new Date(client.last_visit_at).getTime()) / (1000 * 60 * 60 * 24));

      const message = template
        .replace('{{nome}}', client.name)
        .replace('{{dias_sem_vir}}', daysSince.toString())
        .replace('{{ultima_visita}}', lastVisit);

      // Tentar template primeiro
      let success = false;
      try {
        await sendTemplateMessage(
          { ...env, EVOLUTION_API_URL: '', EVOLUTION_API_KEY: '', EVOLUTION_INSTANCE: '' },
          client.phone,
          'reativacao_cliente',
          { nome: client.name, dias_sem_vir: daysSince.toString(), ultima_visita: lastVisit }
        );
        success = true;
      } catch (templateError) {
        // Fallback texto
        await sendTextMessage({ ...env }, client.phone, message);
        success = true;
      }

      if (success) {
        // Registrar log de reativação enviada
        const logId = crypto.randomUUID();
        const now = new Date().toISOString();
        await DB.prepare(`
          INSERT INTO conversation_logs (id, client_id, direction, message_type, content, ai_intent, created_at)
          VALUES (?, ?, 'outbound', 'template', ?, 'reativacao', ?)
        `).bind(logId, client.id, message, now).run();

        sent++;
      } else {
        failed++;
        errors.push(`Falha ao enviar para ${client.phone}`);
      }
    } catch (error) {
      failed++;
      errors.push(`${client.name}: ${error instanceof Error ? error.message : 'Erro desconhecido'}`);
    }
  }

  return { sent, failed, errors };
}