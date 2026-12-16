/**
 * Cron Job - Detecção de No-Show
 * Roda diariamente às 06:00
 * Marca agendamentos passados não concluídos como no-show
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
 * Detectar e marcar no-shows
 * Agendamentos de ontem com status 'confirmed' ou 'pending' que não foram concluídos
 */
export async function detectNoShows(env: Env): Promise<{ marked: number; notified: number; errors: string[] }> {
  const { DB } = env;

  // Data de ontem
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split('T')[0];

  // Buscar agendamentos de ontem que não foram concluídos
  const noShowAppointments = await DB.prepare(`
    SELECT a.*, c.name as client_name, c.phone as client_phone,
           s.name as service_name, p.name as professional_name
    FROM appointments a
    JOIN clients c ON a.client_id = c.id
    JOIN services s ON a.service_id = s.id
    JOIN professionals p ON a.professional_id = p.id
    WHERE a.status IN ('confirmed', 'pending')
    AND date(a.scheduled_at) = ?
    AND a.id NOT IN (
      SELECT appointment_id FROM service_history WHERE appointment_id IS NOT NULL
    )
  `).bind(yesterdayStr).all();

  let marked = 0;
  let notified = 0;
  const errors: string[] = [];

  for (const apt of noShowAppointments.results) {
    try {
      // Marcar como no-show
      await DB.prepare(`
        UPDATE appointments
        SET status = 'no_show', updated_at = ?
        WHERE id = ?
      `).bind(new Date().toISOString(), apt.id).run();

      marked++;

      // Notificar cliente (opcional - pode ser configurado)
      const notifySetting = await DB.prepare('SELECT value FROM settings WHERE key = ?').bind('notify_no_show_client').first<{ value: string }>();
      if (notifySetting?.value === 'true' && apt.client_phone) {
        try {
          const message = `Oi ${apt.client_name}! Notamos que você não pôde comparecer ao seu agendamento de ${apt.service_name} ontem. Tudo bem? Quer remarcar? Estamos à disposição! 😊`;
          await sendTextMessage(env, apt.client_phone, message);
          notified++;
        } catch (notifyError) {
          console.error('[No-Show Notify] Error:', notifyError);
        }
      }

      // Notificar profissional/admin
      const notifyAdminSetting = await DB.prepare('SELECT value FROM settings WHERE key = ?').bind('notify_no_show_admin').first<{ value: string }>();
      if (notifyAdminSetting?.value === 'true') {
        const adminPhone = env.ADMIN_PHONE || '';
        if (adminPhone) {
          try {
            const message = `⚠️ *No-Show Detectado*\n${apt.client_name} não compareceu ao agendamento de ${apt.service_name} ontem (${apt.scheduled_at.slice(11, 16)}) com ${apt.professional_name}.`;
            await sendTextMessage(env, adminPhone, message);
          } catch (adminError) {
            console.error('[No-Show Admin Notify] Error:', adminError);
          }
        }
      }

    } catch (error) {
      errors.push(`${apt.client_name}: ${error instanceof Error ? error.message : 'Erro desconhecido'}`);
    }
  }

  return { marked, notified, errors };
}