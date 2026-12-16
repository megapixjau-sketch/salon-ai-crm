/**
 * Cron Job - Alertas de Manutenção/Retorno
 * Roda diariamente às 09:00
 * Verifica clientes que fizeram alongamento há 18 dias e não têm agendamento futuro
 */

import type { D1Database } from '@cloudflare/workers-types';
import { sendTextMessage } from '../services/whatsapp';

interface Env {
  DB: D1Database;
  EVOLUTION_API_URL: string;
  EVOLUTION_API_KEY: string;
  EVOLUTION_INSTANCE: string;
}

/**
 * Verificar e enviar alertas de manutenção
 * Para alongamentos (fibra, gel, acrigel): alerta aos 18 dias
 */
export async function checkManutencaoAlerts(env: Env): Promise<{ sent: number; failed: number; errors: string[] }> {
  const { DB } = env;

  // Buscar configuração de dias para alerta (padrão 18)
  const daysSetting = await DB.prepare('SELECT value FROM settings WHERE key = ?').bind('manutencao_alert_days').first<{ value: string }>();
  const alertDays = parseInt(daysSetting?.value || '18');

  // Buscar template
  const templateSetting = await DB.prepare('SELECT value FROM settings WHERE key = ?').bind('reminder_manutencao_template').first<{ value: string }>();
  const template = templateSetting?.value || `Oi {{nome}}! Já faz {{dias}} dias desde seu {{servico_anterior}}. Que tal agendar a manutenção? Responda aqui ou acesse nosso link! 😊`;

  // Buscar clientes que fizeram alongamento há X dias e não têm agendamento futuro
  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() - alertDays);
  const targetDateStr = targetDate.toISOString().split('T')[0];

  // Serviços de alongamento (categoria 'alongamento')
  const alongamentoServices = await DB.prepare(`
    SELECT id FROM services WHERE category = 'alongamento' AND active = 1
  `).all();

  const serviceIds = alongamentoServices.results.map((s: any) => s.id);
  if (serviceIds.length === 0) {
    return { sent: 0, failed: 0, errors: ['Nenhum serviço de alongamento cadastrado'] };
  }

  const placeholders = serviceIds.map(() => '?').join(',');

  // Clientes que fizeram alongamento na data alvo
  const clients = await DB.prepare(`
    SELECT DISTINCT c.id, c.name, c.phone, sh.performed_at, s.name as service_name
    FROM service_history sh
    JOIN clients c ON sh.client_id = c.id
    JOIN services s ON sh.service_id = s.id
    WHERE sh.service_id IN (${placeholders})
    AND date(sh.performed_at) = ?
    AND c.phone IS NOT NULL
    AND c.phone != ''
    -- Que NÃO têm agendamento futuro de alongamento
    AND c.id NOT IN (
      SELECT DISTINCT a.client_id
      FROM appointments a
      JOIN services s ON a.service_id = s.id
      WHERE a.status IN ('pending', 'confirmed')
      AND date(a.scheduled_at) >= date('now')
      AND s.category = 'alongamento'
    )
  `).bind(...serviceIds, targetDateStr).all();

  let sent = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const client of clients.results) {
    try {
      const dias = alertDays;
      const message = template
        .replace('{{nome}}', client.name)
        .replace('{{dias}}', dias.toString())
        .replace('{{servico_anterior}}', client.service_name);

      const success = await sendTextMessage(env, client.phone, message);

      if (success) {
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