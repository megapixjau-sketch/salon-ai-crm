/**
 * Cron Job - Aniversariantes
 * Roda diariamente às 09:00
 * Envia parabéns para clientes aniversariantes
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
 * Enviar felicitações de aniversário
 */
export async function sendBirthdayGreetings(env: Env): Promise<{ sent: number; failed: number; errors: string[] }> {
  const { DB } = env;

  const todayMD = new Date().toISOString().slice(5); // MM-DD

  // Buscar template
  const templateSetting = await DB.prepare('SELECT value FROM settings WHERE key = ?').bind('reminder_aniversario_template').first<{ value: string }>();
  const template = templateSetting?.value || `Parabéns {{nome}}! 🎉 Feliz aniversário! Seu presente: 20% OFF no próximo atendimento. Agende este mês e use o cupom ANIVERSARIO20. 🎁`;

  // Buscar aniversariantes de hoje
  const birthdays = await DB.prepare(`
    SELECT id, name, phone
    FROM clients
    WHERE strftime('%m-%d', birth_date) = ?
    AND phone IS NOT NULL
    AND phone != ''
  `).bind(todayMD).all();

  let sent = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const client of birthdays.results) {
    try {
      const message = template.replace('{{nome}}', client.name);

      // Tentar enviar template primeiro
      let success = false;
      try {
        await sendTemplateMessage(env, client.phone, 'parabens_aniversario', { nome: client.name });
        success = true;
      } catch (templateError) {
        // Fallback para texto
        const { sendTextMessage } = await import('../services/whatsapp');
        await sendTextMessage(env, client.phone, message);
        success = true;
      }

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