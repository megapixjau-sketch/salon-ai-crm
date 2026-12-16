/**
 * Cron Jobs - Lembretes de Agendamento
 * 24h antes e 2h antes
 */

import type { D1Database, KVNamespace } from '@cloudflare/workers-types';
import { sendTemplateMessage } from '../services/whatsapp';

interface Env {
  DB: D1Database;
  CACHE: KVNamespace;
  EVOLUTION_API_URL: string;
  EVOLUTION_API_KEY: string;
  EVOLUTION_INSTANCE: string;
}

/**
 * Enviar lembretes de 24h antes
 * Roda a cada 15 minutos
 */
export async function sendReminders24h(env: Env): Promise<{ sent: number; failed: number; errors: string[] }> {
  const { DB } = env;
  const now = new Date();
  const targetTime = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24h no futuro
  const targetDate = targetTime.toISOString().split('T')[0];
  const targetHour = targetTime.getHours();
  const targetMinute = targetTime.getMinutes();

  // Buscar agendamentos confirmados/pendentes para o horário alvo (±15 min)
  const appointments = await DB.prepare(`
    SELECT a.*, c.name as client_name, c.phone as client_phone,
           s.name as service_name, p.name as professional_name
    FROM appointments a
    JOIN clients c ON a.client_id = c.id
    JOIN services s ON a.service_id = s.id
    JOIN professionals p ON a.professional_id = p.id
    WHERE a.status IN ('pending', 'confirmed')
    AND a.reminder_sent = 0
    AND date(a.scheduled_at) = ?
    AND strftime('%H', a.scheduled_at) = ?
    AND strftime('%M', a.scheduled_at) = ?
  `).bind(targetDate, targetHour.toString().padStart(2, '0'), targetMinute.toString().padStart(2, '0')).all();

  let sent = 0;
  let failed = 0;
  const errors: string[] = [];

  // Buscar template
  const templateSetting = await DB.prepare('SELECT value FROM settings WHERE key = ?').bind('reminder_24h_template').first<{ value: string }>();
  const template = templateSetting?.value || `Oi {{nome}}! Lembrando do seu agendamento de {{servico}} amanhã às {{hora}} com {{profissional}}. Responda 1 para confirmar ou 2 para reagendar. 💅`;

  for (const apt of appointments.results) {
    try {
      const phone = apt.client_phone;
      const params = {
        nome: apt.client_name,
        servico: apt.service_name,
        hora: new Date(apt.scheduled_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        profissional: apt.professional_name,
      };

      // Substituir variáveis no template
      let message = template;
      Object.entries(params).forEach(([key, value]) => {
        message = message.replace(new RegExp(`{{${key}}}`, 'g'), value);
      });

      // Enviar via template se tiver telefone válido
      const success = await sendTextReminder(env, phone, message);

      if (success) {
        // Marcar como enviado
        await DB.prepare('UPDATE appointments SET reminder_sent = 1 WHERE id = ?').bind(apt.id).run();
        sent++;
      } else {
        failed++;
        errors.push(`Falha ao enviar para ${phone}`);
      }
    } catch (error) {
      failed++;
      errors.push(`${apt.client_name}: ${error instanceof Error ? error.message : 'Erro desconhecido'}`);
    }
  }

  return { sent, failed, errors };
}

/**
 * Enviar lembretes de 2h antes
 * Roda a cada 15 minutos
 */
export async function sendReminders2h(env: Env): Promise<{ sent: number; failed: number; errors: string[] }> {
  const { DB } = env;
  const now = new Date();
  const targetTime = new Date(now.getTime() + 2 * 60 * 60 * 1000); // 2h no futuro
  const targetDate = targetTime.toISOString().split('T')[0];
  const targetHour = targetTime.getHours();
  const targetMinute = targetTime.getMinutes();

  const appointments = await DB.prepare(`
    SELECT a.*, c.name as client_name, c.phone as client_phone,
           s.name as service_name, p.name as professional_name
    FROM appointments a
    JOIN clients c ON a.client_id = c.id
    JOIN services s ON a.service_id = s.id
    JOIN professionals p ON a.professional_id = p.id
    WHERE a.status IN ('pending', 'confirmed')
    AND a.reminder_2h_sent = 0
    AND date(a.scheduled_at) = ?
    AND strftime('%H', a.scheduled_at) = ?
    AND strftime('%M', a.scheduled_at) = ?
  `).bind(targetDate, targetHour.toString().padStart(2, '0'), targetMinute.toString().padStart(2, '0')).all();

  let sent = 0;
  let failed = 0;
  const errors: string[] = [];

  const templateSetting = await DB.prepare('SELECT value FROM settings WHERE key = ?').bind('reminder_2h_template').first<{ value: string }>();
  const template = templateSetting?.value || `Oi {{nome}}! Seu horário de {{servico}} é daqui a 2h ({{hora}}) com {{profissional}}. Te esperamos! ✨`;

  for (const apt of appointments.results) {
    try {
      const phone = apt.client_phone;
      const params = {
        nome: apt.client_name,
        servico: apt.service_name,
        hora: new Date(apt.scheduled_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        profissional: apt.professional_name,
      };

      let message = template;
      Object.entries(params).forEach(([key, value]) => {
        message = message.replace(new RegExp(`{{${key}}}`, 'g'), value);
      });

      const success = await sendTextReminder(env, phone, message);

      if (success) {
        await DB.prepare('UPDATE appointments SET reminder_2h_sent = 1 WHERE id = ?').bind(apt.id).run();
        sent++;
      } else {
        failed++;
        errors.push(`Falha ao enviar para ${phone}`);
      }
    } catch (error) {
      failed++;
      errors.push(`${apt.client_name}: ${error instanceof Error ? error.message : 'Erro desconhecido'}`);
    }
  }

  return { sent, failed, errors };
}

/**
 * Enviar lembrete simples via texto (fallback se template falhar)
 */
async function sendTextReminder(env: Env, phone: string, message: string): Promise<boolean> {
  try {
    const { sendTextMessage } = await import('../services/whatsapp');
    await sendTextMessage(env, phone, message);
    return true;
  } catch (error) {
    console.error(`[Reminder] Falha ao enviar texto para ${phone}:`, error);
    return false;
  }
}