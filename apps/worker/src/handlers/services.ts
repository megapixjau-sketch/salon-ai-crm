/**
 * Handlers para Serviços
 * CRUD completo do catálogo de serviços
 */

import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import type { Bindings, Variables } from '../index';
import { CreateServiceSchema, UpdateServiceSchema, ServiceQuerySchema } from '@salon-crm/shared/validators/service';
import { ERROR_CODES } from '@salon-crm/shared/constants';

const services = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// ============================================
// LISTAR SERVIÇOS
// ============================================

export const serviceHandlers = {
  async list(c: any) {
    const query = ServiceQuerySchema.parse(c.req.query());
    const db = c.env.DB;

    const { page, limit, category, active, professional_id, sort_by, sort_order } = query;
    const offset = (page - 1) * limit;

    let where = 'WHERE 1=1';
    const params: any[] = [];

    if (category) {
      where += ' AND category = ?';
      params.push(category);
    }
    if (active !== undefined) {
      where += ' AND active = ?';
      params.push(active ? 1 : 0);
    }
    if (professional_id) {
      where += ' AND (professional_ids = "[]" OR professional_ids LIKE ?)';
      params.push(`%${professional_id}%`);
    }

    const dataQuery = `
      SELECT * FROM services
      ${where}
      ORDER BY ${sort_by} ${sort_order.toUpperCase()}
      LIMIT ? OFFSET ?
    `;

    const countQuery = `SELECT COUNT(*) as total FROM services ${where}`;

    const [dataResult, countResult] = await Promise.all([
      db.prepare(dataQuery).bind(...params, limit, offset).all(),
      db.prepare(countQuery).bind(...params).first<{ total: number }>(),
    ]);

    // Parse professional_ids JSON
    const data = dataResult.results.map((s: any) => ({
      ...s,
      professional_ids: s.professional_ids ? JSON.parse(s.professional_ids) : [],
      active: Boolean(s.active),
    }));

    return c.json({
      success: true,
      data,
      pagination: {
        page,
        limit,
        total: countResult?.total || 0,
        total_pages: Math.ceil((countResult?.total || 0) / limit),
      },
    });
  },

  // ============================================
  // CRIAR SERVIÇO
  // ============================================

  async create(c: any) {
    const input = CreateServiceSchema.parse(await c.req.json());
    const db = c.env.DB;

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const color = input.color || getDefaultColorForCategory(input.category);

    await db.prepare(`
      INSERT INTO services (id, name, description, duration_min, price_cents, category, professional_ids, color, active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `).bind(
      id,
      input.name,
      input.description || null,
      input.duration_min,
      input.price_cents,
      input.category,
      JSON.stringify(input.professional_ids || []),
      color,
      now,
      now
    ).run();

    return c.json({
      success: true,
      data: { id, ...input, color, active: true, created_at: now },
    }, 201);
  },

  // ============================================
  // BUSCAR POR ID
  // ============================================

  async getById(c: any) {
    const id = c.req.param('id');
    const db = c.env.DB;

    const service = await db.prepare('SELECT * FROM services WHERE id = ?').bind(id).first();

    if (!service) {
      throw new HTTPException(404, { message: 'Serviço não encontrado' });
    }

    return c.json({
      success: true,
      data: {
        ...service,
        professional_ids: service.professional_ids ? JSON.parse(service.professional_ids) : [],
        active: Boolean(service.active),
      },
    });
  },

  // ============================================
  // ATUALIZAR SERVIÇO
  // ============================================

  async update(c: any) {
    const id = c.req.param('id');
    const input = UpdateServiceSchema.parse(await c.req.json());
    const db = c.env.DB;

    const existing = await db.prepare('SELECT * FROM services WHERE id = ?').bind(id).first();
    if (!existing) {
      throw new HTTPException(404, { message: 'Serviço não encontrado' });
    }

    const fields: string[] = [];
    const params: any[] = [];

    Object.entries(input).forEach(([key, value]) => {
      if (value !== undefined) {
        if (key === 'professional_ids') {
          fields.push('professional_ids = ?');
          params.push(JSON.stringify(value));
        } else if (key === 'active') {
          fields.push('active = ?');
          params.push(value ? 1 : 0);
        } else if (key === 'color' && !value) {
          // Se não enviou cor, usar padrão da categoria
          fields.push('color = ?');
          params.push(getDefaultColorForCategory(input.category || existing.category));
        } else {
          fields.push(`${key} = ?`);
          params.push(value);
        }
      }
    });

    if (fields.length === 0) {
      throw new HTTPException(400, { message: 'Nenhum campo para atualizar' });
    }

    fields.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(id);

    await db.prepare(`UPDATE services SET ${fields.join(', ')} WHERE id = ?`).bind(...params).run();

    return c.json({ success: true, message: 'Serviço atualizado' });
  },

  // ============================================
  // DELETAR SERVIÇO (soft delete)
  // ============================================

  async delete(c: any) {
    const id = c.req.param('id');
    const db = c.env.DB;

    const existing = await db.prepare('SELECT id FROM services WHERE id = ?').bind(id).first();
    if (!existing) {
      throw new HTTPException(404, { message: 'Serviço não encontrado' });
    }

    // Verificar se tem agendamentos futuros
    const futureAppointments = await db.prepare(`
      SELECT 1 FROM appointments WHERE service_id = ? AND status IN ('pending', 'confirmed') AND date(scheduled_at) >= date('now')
    `).bind(id).first();

    if (futureAppointments) {
      // Soft delete - apenas inativa
      await db.prepare('UPDATE services SET active = 0, updated_at = ? WHERE id = ?').bind(new Date().toISOString(), id).run();
      return c.json({ success: true, message: 'Serviço inativado (tem agendamentos futuros)' });
    }

    // Hard delete se não tem agendamentos
    await db.prepare('DELETE FROM services WHERE id = ?').bind(id).run();

    return c.json({ success: true, message: 'Serviço excluído' });
  },
};

// ============================================
// HELPERS
// ============================================

function getDefaultColorForCategory(category: string): string {
  const colors: Record<string, string> = {
    manicure: '#8B5CF6',
    pedicure: '#EC4899',
    alongamento: '#F59E0B',
    design: '#10B981',
    outro: '#6B7280',
  };
  return colors[category] || colors.outro;
}