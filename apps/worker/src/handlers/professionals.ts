/**
 * Handlers para Profissionais
 * CRUD (apenas admin) + listagem
 */

import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import type { Bindings, Variables } from '../index';
import { ERROR_CODES } from '@salon-crm/shared/constants';

const professionals = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// Schema de validação
const ProfessionalSchema = z.object({
  name: z.string().min(2).max(100).transform(v => v.trim()),
  role: z.enum(['admin', 'professional']).default('professional'),
  commission_pct: z.number().min(0).max(100).default(50),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  email: z.string().email().optional().nullable(),
  avatar_url: z.string().url().optional().nullable(),
});

const UpdateProfessionalSchema = ProfessionalSchema.partial().refine(
  data => Object.keys(data).length > 0,
  { message: 'Pelo menos um campo deve ser informado' }
);

export const professionalHandlers = {
  // ============================================
  // LISTAR PROFISSIONAIS
  // ============================================

  async list(c: any) {
    const db = c.env.DB;
    const user = c.get('user');

    let query = `
      SELECT p.*,
             (SELECT COUNT(*) FROM appointments a WHERE a.professional_id = p.id AND a.status IN ('pending', 'confirmed') AND date(a.scheduled_at) >= date('now')) as upcoming_appointments,
             (SELECT COUNT(*) FROM appointments a WHERE a.professional_id = p.id AND a.status = 'completed' AND date(a.performed_at) >= date('now', '-30 days')) as completed_last_30d
      FROM professionals p
      WHERE p.active = 1
    `;

    const params: any[] = [];

    // Profissionais só veem a si mesmos
    if (user.role === 'professional') {
      query += ' AND p.id = ?';
      params.push(user.professional_id);
    }

    query += ' ORDER BY p.name ASC';

    const result = await db.prepare(query).bind(...params).all();

    return c.json({ success: true, data: result.results });
  },

  // ============================================
  // CRIAR PROFISSIONAL (apenas admin)
  // ============================================

  async create(c: any) {
    const input = ProfessionalSchema.parse(await c.req.json());
    const db = c.env.DB;

    // Verificar email único se fornecido
    if (input.email) {
      const existing = await db.prepare('SELECT id FROM professionals WHERE email = ?').bind(input.email).first();
      if (existing) {
        throw new HTTPException(409, { message: 'Email já cadastrado' });
      }
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const color = input.color || getNextAvailableColor(db);

    await db.prepare(`
      INSERT INTO professionals (id, name, role, commission_pct, color, email, avatar_url, active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `).bind(id, input.name, input.role, input.commission_pct, color, input.email || null, input.avatar_url || null, now, now).run();

    return c.json({ success: true, data: { id, ...input, color, active: true, created_at: now } }, 201);
  },

  // ============================================
  // BUSCAR POR ID
  // ============================================

  async getById(c: any) {
    const id = c.req.param('id');
    const db = c.env.DB;
    const user = c.get('user');

    // Profissional só pode ver a si mesmo
    if (user.role === 'professional' && id !== user.professional_id) {
      throw new HTTPException(403, { message: 'Acesso negado' });
    }

    const professional = await db.prepare('SELECT * FROM professionals WHERE id = ?').bind(id).first();

    if (!professional) {
      throw new HTTPException(404, { message: 'Profissional não encontrado' });
    }

    return c.json({ success: true, data: professional });
  },

  // ============================================
  // ATUALIZAR PROFISSIONAL (apenas admin)
  // ============================================

  async update(c: any) {
    const id = c.req.param('id');
    const input = UpdateProfessionalSchema.parse(await c.req.json());
    const db = c.env.DB;

    const existing = await db.prepare('SELECT * FROM professionals WHERE id = ?').bind(id).first();
    if (!existing) {
      throw new HTTPException(404, { message: 'Profissional não encontrado' });
    }

    // Verificar email único
    if (input.email && input.email !== existing.email) {
      const emailExists = await db.prepare('SELECT id FROM professionals WHERE email = ? AND id != ?').bind(input.email, id).first();
      if (emailExists) {
        throw new HTTPException(409, { message: 'Email já cadastrado' });
      }
    }

    const fields: string[] = [];
    const params: any[] = [];

    Object.entries(input).forEach(([key, value]) => {
      if (value !== undefined) {
        fields.push(`${key} = ?`);
        params.push(value);
      }
    });

    if (fields.length === 0) {
      throw new HTTPException(400, { message: 'Nenhum campo para atualizar' });
    }

    fields.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(id);

    await db.prepare(`UPDATE professionals SET ${fields.join(', ')} WHERE id = ?`).bind(...params).run();

    return c.json({ success: true, message: 'Profissional atualizado' });
  },

  // ============================================
  // DELETAR PROFISSIONAL (apenas admin - soft delete)
  // ============================================

  async delete(c: any) {
    const id = c.req.param('id');
    const db = c.env.DB;

    const existing = await db.prepare('SELECT * FROM professionals WHERE id = ?').bind(id).first();
    if (!existing) {
      throw new HTTPException(404, { message: 'Profissional não encontrado' });
    }

    // Não pode deletar a si mesmo
    const user = c.get('user');
    if (user.professional_id === id) {
      throw new HTTPException(400, { message: 'Você não pode excluir a si mesmo' });
    }

    // Verificar agendamentos futuros
    const futureAppointments = await db.prepare(`
      SELECT 1 FROM appointments WHERE professional_id = ? AND status IN ('pending', 'confirmed') AND date(scheduled_at) >= date('now')
    `).bind(id).first();

    if (futureAppointments) {
      await db.prepare('UPDATE professionals SET active = 0, updated_at = ? WHERE id = ?').bind(new Date().toISOString(), id).run();
      return c.json({ success: true, message: 'Profissional inativado (tem agendamentos futuros)' });
    }

    await db.prepare('DELETE FROM professionals WHERE id = ?').bind(id).run();

    return c.json({ success: true, message: 'Profissional excluído' });
  },
};

// ============================================
// HELPERS
// ============================================

async function getNextAvailableColor(db: D1Database): Promise<string> {
  const usedColors = await db.prepare('SELECT color FROM professionals WHERE active = 1').all();
  const used = new Set(usedColors.results.map((r: any) => r.color));

  const availableColors = [
    '#8B5CF6', '#EC4899', '#10B981', '#F59E0B',
    '#3B82F6', '#EF4444', '#8B5CF6', '#EC4899',
  ];

  for (const color of availableColors) {
    if (!used.has(color)) return color;
  }

  return availableColors[0];
}