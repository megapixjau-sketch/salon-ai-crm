/**
 * Handlers para Configurações
 * Salão, WhatsApp, IA, Lembretes
 */

import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import type { Bindings, Variables } from '../index';
import { requireAdmin } from '../middleware/auth';

const settings = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// Schema de validação para configurações do salão
const SalonSettingsSchema = z.object({
  salon_name: z.string().min(1).max(100).optional(),
  salon_address: z.string().max(200).optional(),
  salon_phone: z.string().max(20).optional(),
  salon_email: z.string().email().optional().nullable(),
  timezone: z.string().optional(),
  opening_hours: z.record(z.object({
    open: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
    close: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
    closed: z.boolean(),
  })).optional(),
  logo_url: z.string().url().optional().nullable(),
  pix_key: z.string().max(100).optional().nullable(),
  reminder_24h_enabled: z.boolean().optional(),
  reminder_2h_enabled: z.boolean().optional(),
  reminder_manutencao_enabled: z.boolean().optional(),
  reminder_aniversario_enabled: z.boolean().optional(),
  reminder_reativacao_enabled: z.boolean().optional(),
  reminder_24h_template: z.string().max(500).optional(),
  reminder_2h_template: z.string().max(500).optional(),
  reminder_manutencao_template: z.string().max(500).optional(),
  reminder_aniversario_template: z.string().max(500).optional(),
  reminder_reativacao_template: z.string().max(500).optional(),
});

export const settingsHandlers = {
  // ============================================
  // BUSCAR TODAS CONFIGURAÇÕES
  // ============================================

  async get(c: any) {
    const db = c.env.DB;

    const settings = await db.prepare('SELECT key, value FROM settings').all();

    const result: Record<string, any> = {};
    for (const setting of settings.results) {
      try {
        result[setting.key] = JSON.parse(setting.value);
      } catch {
        result[setting.key] = setting.value;
      }
    }

    // Se não tiver configurações, retornar defaults
    if (Object.keys(result).length === 0) {
      const { DEFAULT_SALON_SETTINGS } = await import('@salon-crm/shared/constants');
      result.salon_name = DEFAULT_SALON_SETTINGS.salon_name;
      result.opening_hours = DEFAULT_SALON_SETTINGS.opening_hours;
      result.timezone = DEFAULT_SALON_SETTINGS.timezone;
      result.reminder_24h_enabled = DEFAULT_SALON_SETTINGS.reminder_24h_enabled;
      result.reminder_2h_enabled = DEFAULT_SALON_SETTINGS.reminder_2h_enabled;
      result.reminder_manutencao_enabled = DEFAULT_SALON_SETTINGS.reminder_manutencao_enabled;
      result.reminder_aniversario_enabled = DEFAULT_SALON_SETTINGS.reminder_aniversario_enabled;
      result.reminder_reativacao_enabled = DEFAULT_SALON_SETTINGS.reminder_reativacao_enabled;
    }

    return c.json({ success: true, data: result });
  },

  // ============================================
  // ATUALIZAR CONFIGURAÇÕES
  // ============================================

  async update(c: any) {
    const input = SalonSettingsSchema.parse(await c.req.json());
    const db = c.env.DB;
    const now = new Date().toISOString();

    const updates = [];

    for (const [key, value] of Object.entries(input)) {
      if (value !== undefined) {
        const jsonValue = typeof value === 'object' ? JSON.stringify(value) : String(value);
        updates.push(
          db.prepare(`
            INSERT INTO settings (key, value, updated_at)
            VALUES (?, ?, ?)
            ON CONFLICT(key) DO UPDATE SET value = ?, updated_at = ?
          `).bind(key, jsonValue, now, jsonValue, now)
        );
      }
    }

    if (updates.length > 0) {
      await db.batch(updates);
    }

    return c.json({ success: true, message: 'Configurações atualizadas' });
  },

  // ============================================
  // RESET PARA DEFAULTS
  // ============================================

  async reset(c: any) {
    const db = c.env.DB;

    const { DEFAULT_SALON_SETTINGS } = await import('@salon-crm/shared/constants');
    const now = new Date().toISOString();

    const updates = Object.entries(DEFAULT_SALON_SETTINGS).map(([key, value]) => {
      const jsonValue = typeof value === 'object' ? JSON.stringify(value) : String(value);
      return db.prepare(`
        INSERT INTO settings (key, value, updated_at)
        VALUES (?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET value = ?, updated_at = ?
      `).bind(key, jsonValue, now, jsonValue, now);
    });

    await db.batch(updates);

    return c.json({ success: true, message: 'Configurações resetadas para padrão' });
  },
};