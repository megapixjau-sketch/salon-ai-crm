/**
 * Handlers para Clientes
 * CRUD + histórico, agendamentos futuros, registro de visita avulsa
 */

import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import type { Bindings, Variables } from '../index';
import { CreateClientSchema, UpdateClientSchema, ClientQuerySchema, phoneSchema } from '@salon-crm/shared/validators/client';
import { ERROR_CODES } from '@salon-crm/shared/constants';

const clients = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// ============================================
// LISTAR CLIENTES
// ============================================

export const clientHandlers = {
  async list(c: any) {
    const query = ClientQuerySchema.parse(c.req.query());
    const db = c.env.DB;
    const user = c.get('user');

    const { page, limit, search, status, professional_id, sort_by, sort_order } = query;
    const offset = (page - 1) * limit;

    // Profissionais só veem seus clientes (que já atenderam ou são preferência)
    let profFilter = '';
    const params: any[] = [];

    if (user.role === 'professional') {
      profFilter = `AND (c.preferred_professional_id = ? OR EXISTS (
        SELECT 1 FROM appointments a WHERE a.client_id = c.id AND a.professional_id = ?
      ))`;
      params.push(user.professional_id, user.professional_id);
    } else if (professional_id) {
      profFilter = `AND (c.preferred_professional_id = ? OR EXISTS (
        SELECT 1 FROM appointments a WHERE a.client_id = c.id AND a.professional_id = ?
      ))`;
      params.push(professional_id, professional_id);
    }

    let where = 'WHERE 1=1';
    if (search) {
      where += ` AND (c.name LIKE ? OR c.phone LIKE ? OR c.email LIKE ?)`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }
    if (status === 'active') {
      where += ` AND c.total_visits > 0`;
    } else if (status === 'inactive') {
      where += ` AND c.total_visits = 0`;
    } else if (status === 'birthday') {
      const today = new Date().toISOString().slice(5, 10); // MM-DD
      where += ` AND strftime('%m-%d', c.birth_date) = ?`;
      params.push(today);
    } else if (status === 'inactive_45d') {
      where += ` AND c.last_visit_at IS NOT NULL AND date(c.last_visit_at) < date('now', '-45 days')`;
    }

    // Query de dados
    const dataQuery = `
      SELECT c.*,
             (SELECT COUNT(*) FROM appointments a WHERE a.client_id = c.id AND a.status IN ('pending', 'confirmed') AND date(a.scheduled_at) >= date('now')) as upcoming_appointments,
             (SELECT COUNT(*) FROM appointments a WHERE a.client_id = c.id AND a.status = 'completed') as past_appointments,
             p.name as preferred_professional_name
      FROM clients c
      LEFT JOIN professionals p ON c.preferred_professional_id = p.id
      ${where} ${profFilter}
      ORDER BY c.${sort_by} ${sort_order.toUpperCase()}
      LIMIT ? OFFSET ?
    `;

    const countQuery = `
      SELECT COUNT(*) as total FROM clients c ${where} ${profFilter}
    `;

    const [dataResult, countResult] = await Promise.all([
      db.prepare(dataQuery).bind(...params, limit, offset).all(),
      db.prepare(countQuery).bind(...params).first<{ total: number }>(),
    ]);

    return c.json({
      success: true,
      data: dataResult.results,
      pagination: {
        page,
        limit,
        total: countResult?.total || 0,
        total_pages: Math.ceil((countResult?.total || 0) / limit),
      },
    });
  },

  // ============================================
  // CRIAR CLIENTE
  // ============================================

  async create(c: any) {
    const input = CreateClientSchema.parse(await c.req.json());
    const db = c.env.DB;
    const user = c.get('user');

    // Verificar se telefone já existe
    const existing = await db.prepare('SELECT id FROM clients WHERE phone = ?').bind(input.phone).first();
    if (existing) {
      throw new HTTPException(409, { message: 'Cliente com este telefone já existe' });
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    await db.prepare(`
      INSERT INTO clients (id, name, phone, email, birth_date, notes, allergies, preferred_professional_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      id,
      input.name,
      input.phone,
      input.email || null,
      input.birth_date || null,
      input.notes || null,
      input.allergies || null,
      input.preferred_professional_id || null,
      now,
      now
    ).run();

    return c.json({ success: true, data: { id, ...input } }, 201);
  },

  // ============================================
  // BUSCAR POR ID
  // ============================================

  async getById(c: any) {
    const id = c.req.param('id');
    const db = c.env.DB;
    const user = c.get('user');

    const client = await db.prepare(`
      SELECT c.*, p.name as preferred_professional_name
      FROM clients c
      LEFT JOIN professionals p ON c.preferred_professional_id = p.id
      WHERE c.id = ?
    `).bind(id).first();

    if (!client) {
      throw new HTTPException(404, { message: 'Cliente não encontrado' });
    }

    // Verificar permissão
    if (user.role === 'professional') {
      const hasAccess = await db.prepare(`
        SELECT 1 FROM appointments WHERE client_id = ? AND professional_id = ?
      `).bind(id, user.professional_id).first();

      const isPreferred = client.preferred_professional_id === user.professional_id;

      if (!hasAccess && !isPreferred) {
        throw new HTTPException(403, { message: 'Acesso negado a este cliente' });
      }
    }

    return c.json({ success: true, data: client });
  },

  // ============================================
  // ATUALIZAR CLIENTE
  // ============================================

  async update(c: any) {
    const id = c.req.param('id');
    const input = UpdateClientSchema.parse(await c.req.json());
    const db = c.env.DB;
    const user = c.get('user');

    const existing = await db.prepare('SELECT * FROM clients WHERE id = ?').bind(id).first();
    if (!existing) {
      throw new HTTPException(404, { message: 'Cliente não encontrado' });
    }

    if (user.role === 'professional') {
      const hasAccess = await db.prepare(`
        SELECT 1 FROM appointments WHERE client_id = ? AND professional_id = ?
      `).bind(id, user.professional_id).first();

      const isPreferred = existing.preferred_professional_id === user.professional_id;

      if (!hasAccess && !isPreferred) {
        throw new HTTPException(403, { message: 'Acesso negado' });
      }
    }

    // Se mudando telefone, verificar duplicata
    if (input.phone && input.phone !== existing.phone) {
      const phoneExists = await db.prepare('SELECT id FROM clients WHERE phone = ? AND id != ?').bind(input.phone, id).first();
      if (phoneExists) {
        throw new HTTPException(409, { message: 'Telefone já cadastrado para outro cliente' });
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

    await db.prepare(`UPDATE clients SET ${fields.join(', ')} WHERE id = ?`).bind(...params).run();

    return c.json({ success: true, message: 'Cliente atualizado' });
  },

  // ============================================
  // DELETAR CLIENTE (soft delete - inativar)
  // ============================================

  async delete(c: any) {
    const id = c.req.param('id');
    const db = c.env.DB;
    const user = c.get('user');

    if (user.role !== 'admin') {
      throw new HTTPException(403, { message: 'Apenas administradores podem excluir clientes' });
    }

    const existing = await db.prepare('SELECT id FROM clients WHERE id = ?').bind(id).first();
    if (!existing) {
      throw new HTTPException(404, { message: 'Cliente não encontrado' });
    }

    // Soft delete - apenas inativa
    await db.prepare('UPDATE clients SET active = 0, updated_at = ? WHERE id = ?').bind(new Date().toISOString(), id).run();

    return c.json({ success: true, message: 'Cliente inativado' });
  },

  // ============================================
  // HISTÓRICO DO CLIENTE
  // ============================================

  async getHistory(c: any) {
    const id = c.req.param('id');
    const db = c.env.DB;
    const user = c.get('user');

    const client = await db.prepare('SELECT id FROM clients WHERE id = ?').bind(id).first();
    if (!client) {
      throw new HTTPException(404, { message: 'Cliente não encontrado' });
    }

    if (user.role === 'professional') {
      const hasAccess = await db.prepare(`
        SELECT 1 FROM appointments WHERE client_id = ? AND professional_id = ?
      `).bind(id, user.professional_id).first();
      if (!hasAccess) {
        throw new HTTPException(403, { message: 'Acesso negado' });
      }
    }

    const history = await db.prepare(`
      SELECT
        sh.*,
        s.name as service_name,
        s.category as service_category,
        p.name as professional_name,
        a.scheduled_at as appointment_date
      FROM service_history sh
      JOIN services s ON sh.service_id = s.id
      JOIN professionals p ON sh.professional_id = p.id
      LEFT JOIN appointments a ON sh.appointment_id = a.id
      WHERE sh.client_id = ?
      ORDER BY sh.performed_at DESC
    `).bind(id).all();

    return c.json({ success: true, data: history.results });
  },

  // ============================================
  // PRÓXIMOS AGENDAMENTOS DO CLIENTE
  // ============================================

  async getUpcoming(c: any) {
    const id = c.req.param('id');
    const db = c.env.DB;
    const user = c.get('user');

    const client = await db.prepare('SELECT id FROM clients WHERE id = ?').bind(id).first();
    if (!client) {
      throw new HTTPException(404, { message: 'Cliente não encontrado' });
    }

    if (user.role === 'professional') {
      const hasAccess = await db.prepare(`
        SELECT 1 FROM appointments WHERE client_id = ? AND professional_id = ?
      `).bind(id, user.professional_id).first();
      if (!hasAccess) {
        throw new HTTPException(403, { message: 'Acesso negado' });
      }
    }

    const appointments = await db.prepare(`
      SELECT a.*, s.name as service_name, s.duration_min, s.price_cents, s.color as service_color,
             p.name as professional_name, p.color as professional_color
      FROM appointments a
      JOIN services s ON a.service_id = s.id
      JOIN professionals p ON a.professional_id = p.id
      WHERE a.client_id = ?
      AND a.status IN ('pending', 'confirmed')
      AND date(a.scheduled_at) >= date('now')
      ORDER BY a.scheduled_at ASC
    `).bind(id).all();

    return c.json({ success: true, data: appointments.results });
  },

  // ============================================
  // REGISTRAR VISITA AVULSA (sem agendamento prévio)
  // ============================================

  async registerVisit(c: any) {
    const id = c.req.param('id');
    const db = c.env.DB;
    const user = c.get('user');

    const schema = z.object({
      service_id: z.string().uuid(),
      professional_id: z.string().uuid().optional(),
      price_charged_cents: z.number().int().positive().optional(), // Se não informado, usa preço do serviço
      payment_method: z.enum(['pix', 'cash', 'card', 'transfer']).default('pix'),
      notes: z.string().max(500).optional(),
      performed_at: z.string().datetime({ offset: true }).optional(), // Default: agora
    });

    const input = schema.parse(await c.req.json());
    const professionalId = input.professional_id || user.professional_id;

    if (user.role === 'professional' && input.professional_id && input.professional_id !== user.professional_id) {
      throw new HTTPException(403, { message: 'Você só pode registrar visitas para si mesmo' });
    }

    const client = await db.prepare('SELECT * FROM clients WHERE id = ?').bind(id).first();
    if (!client) {
      throw new HTTPException(404, { message: 'Cliente não encontrado' });
    }

    const service = await db.prepare('SELECT * FROM services WHERE id = ?').bind(input.service_id).first();
    if (!service) {
      throw new HTTPException(404, { message: 'Serviço não encontrado' });
    }

    // Verificar se profissional pode fazer o serviço
    if (service.professional_ids) {
      const profIds = JSON.parse(service.professional_ids);
      if (profIds.length > 0 && !profIds.includes(professionalId)) {
        throw new HTTPException(400, { message: 'Este profissional não realiza este serviço' });
      }
    }

    const performedAt = input.performed_at || new Date().toISOString();
    const priceCharged = input.price_charged_cents || service.price_cents;
    const historyId = crypto.randomUUID();
    const now = new Date().toISOString();

    await db.batch([
      db.prepare(`
        INSERT INTO service_history (id, client_id, professional_id, service_id, performed_at, price_charged_cents, payment_method, notes, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(historyId, id, professionalId, input.service_id, performedAt, priceCharged, input.payment_method, input.notes || null, now),

      db.prepare(`
        INSERT INTO transactions (id, client_id, professional_id, type, amount_cents, description, category, payment_method, status, occurred_at, created_at)
        VALUES (?, ?, ?, 'revenue', ?, ?, 'service', ?, 'completed', ?, ?)
      `).bind(crypto.randomUUID(), id, professionalId, priceCharged, `Visita avulsa: ${service.name}`, input.payment_method, performedAt, now),

      db.prepare(`
        UPDATE clients
        SET total_visits = total_visits + 1, total_spent_cents = total_spent_cents + ?, last_visit_at = ?, updated_at = ?
        WHERE id = ?
      `).bind(priceCharged, performedAt, now, id),
    ]);

    return c.json({ success: true, message: 'Visita registrada com sucesso', data: { history_id: historyId } });
  },
};