/**
 * Cron Job - Resumo Diário
 * Roda diariamente às 09:00
 * Envia resumo do dia para admin via WhatsApp
 */

import type { D1Database } from '@cloudflare/workers-types';
import { sendTextMessage } from '../services/whatsapp';

interface Env {
  DB: D1Database;
  ADMIN_PHONE: string;
  EVOLUTION_API_URL: string;
  EVOLUTION_API_KEY: string;
  EVOLUTION_INSTANCE: string;
}

/**
 * Enviar resumo diário para admin
 */
export async function sendDailySummary(env: Env): Promise<{ sent: boolean; error?: string }> {
  const { DB, ADMIN_PHONE } = env;

  if (!ADMIN_PHONE) {
    return { sent: false, error: 'ADMIN_PHONE não configurado' };
  }

  const today = new Date().toISOString().split('T')[0];

  try {
    // Agendamentos de hoje
    const todayAppointments = await DB.prepare(`
      SELECT a.*, c.name as client_name, s.name as service_name, p.name as professional_name
      FROM appointments a
      JOIN clients c ON a.client_id = c.id
      JOIN services s ON a.service_id = s.id
      JOIN professionals p ON a.professional_id = p.id
      WHERE date(a.scheduled_at) = ?
      AND a.status IN ('pending', 'confirmed')
      ORDER BY a.scheduled_at ASC
    `).bind(today).all();

    // Faturamento de hoje
    const revenue = await DB.prepare(`
      SELECT COALESCE(SUM(amount_cents), 0) as total
      FROM transactions
      WHERE type = 'revenue' AND date(occurred_at) = ?
    `).bind(today).first<{ total: number }>();

    // Agendamentos pendentes de confirmação
    const pendingCount = await DB.prepare(`
      SELECT COUNT(*) as count
      FROM appointments
      WHERE status = 'pending' AND date(scheduled_at) = ?
    `).bind(today).first<{ count: number }>();

    // Aniversariantes
    const todayMD = today.slice(5);
    const birthdays = await DB.prepare(`
      SELECT name FROM clients WHERE strftime('%m-%d', birth_date) = ?
    `).bind(today.slice(5)).all();

    // Montar mensagem
    const dateFormatted = new Date(today).toLocaleDateString('pt-BR', {
      weekday: 'long', day: 'numeric', month: 'long'
    });

    let message = `📊 *Resumo do Dia - ${dateFormatted}*\n\n`;

    message += `📅 *Agendamentos (${todayAppointments.results.length}):*\n`;
    if (todayAppointments.results.length === 0) {
      message += '  Nenhum agendamento hoje.\n';
    } else {
      for (const apt of todayAppointments.results) {
        const time = new Date(apt.scheduled_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        const statusEmoji = apt.status === 'confirmed' ? '✅' : '⏳';
        message += `  ${statusEmoji} ${time} - ${apt.client_name} - ${apt.service_name} (${apt.professional_name})\n`;
      }
    }

    message += `\n💰 *Faturamento: R$ ${(revenue?.total || 0) / 100}.\n`;

    if ((pendingCount?.count || 0) > 0) {
      message += `\n⚠️ *Pendentes confirmação: ${pendingCount.count}*\n`;
    }

    if (birthdays.results.length > 0) {
      message += `\n🎂 *Aniversariantes:* ${birthdays.results.map((b: any) => b.name).join(', ')}\n`;
    }

    // Enviar para admin
    await sendTextMessage(env, env.ADMIN_PHONE, message);

    return { sent: true };
  } catch (error) {
    console.error('[Daily Summary] Error:', error);
    return { sent: false, error: error instanceof Error ? error.message : 'Erro desconhecido' };
  }
}