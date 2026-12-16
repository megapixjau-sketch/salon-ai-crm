/**
 * Handlers para Agendamentos
 * CRUD completo + ações específicas (reagendar, cancelar, completar, no-show)
 */

import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import type { Bindings, Variables } from '../index';
import { AppointmentStatus, AppointmentStatusEnum } from '@salon-crm/shared/types/database';
import { CreateAppointmentSchema, UpdateAppointmentSchema, RescheduleAppointmentSchema, CancelAppointmentSchema, AppointmentQuerySchema } from '@salon-crm/shared/validators/appointment';
import { AppointmentBusinessValidator } from '@salon-crm/shared/validators/appointment';
import { ERROR_CODES } from '@salon-crm/shared/constants';

const appointments = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// ============================================
// HELPERS
// ============================================

async function getServiceDuration(db: D1Database, serviceId: string): Promise<number> {
  const service = await db.prepare('SELECT duration_min FROM services WHERE id = ?').bind(serviceId).first<{ duration_min: number }>();
  return service?.duration_min || 60;
}

async function getOpeningHours(db: D1Database): Promise<Record<string, { open: string; close: string; closed: boolean }>> {
  const setting = await db.prepare('SELECT value FROM settings WHERE key = ?').bind('opening_hours').first<{ value: string }>();
  if (setting?.value) {
    try { return JSON.parse(setting.value); } catch { /* fallback */ }
  }
  // Default
  return {
    monday: { open: '09:00', close: '19:00', closed: false },
    tuesday: { open: '09:00', close: '19:00', closed: false },
    wednesday: { open: '09:00', close: '19:00', closed: false },
    thursday: { open: '09:00', close: '19:00', closed: false },
    friday: { open: '09:00', close: '19:00', closed: false },
    saturday: { open: '09:00', close: '16:00', closed: false },
    sunday: { open: '09:00', close: '16:00', closed: true },
  };
}

async function getExistingAppointments(
  db: D1Database,
  professionalId: string,
  date: string,
  excludeId?: string
): Promise<Array<{ id: string; scheduled_at: string; ends_at: string }>> {
  const startOfDay = `${date}T00:00:00`;
  const endOfDay = `${date}T23:59:59`;

  let query = `
    SELECT id, scheduled_at, ends_at
    FROM appointments
    WHERE professional_id = ?
    AND scheduled_at >= ? AND scheduled_at <= ?
    AND status IN ('pending', 'confirmed')
  `;
  const params: any[] = [professionalId, startOfDay, endOfDay];

  if (excludeId) {
    query += ' AND id != ?';
    params.push(excludeId);
  }

  return (await db.prepare(query).bind(...params).all()).results as any[];
}

function calculateEndTime(scheduledAt: string, durationMin: number): string {
  const start = new Date(scheduledAt);
  const end = new Date(start.getTime() + durationMin * 60000);
  return end.toISOString();
}

// ============================================
// LISTAR AGENDAMENTOS
// ============================================

export const appointmentHandlers = {
  async list(c: any) {
    const query = AppointmentQuerySchema.parse(c.req.query());
    const db = c.env.DB;
    const user = c.get('user');

    const { page, limit, professional_id, status, service_id, client_id, start_date, end_date, sort_by, sort_order } = query;
    const offset = (page - 1) * limit;

    // Profissionais só veem seus agendamentos
    const profFilter = user.role === 'professional' ? user.professional_id : professional_id;

    let where = 'WHERE 1=1';
    const params: any[] = [];

    if (profFilter) {
      where += ' AND a.professional_id = ?';
      params.push(profFilter);
    }
    if (status) {
      where += ' AND a.status = ?';
      params.push(status);
    }
    if (service_id) {
      where += ' AND a.service_id = ?';
      params.push(service_id);
    }
    if (client_id) {
      where += ' AND a.client_id = ?';
      params.push(client_id);
    }
    if (start_date) {
      where += ' AND date(a.scheduled_at) >= ?';
      params.push(start_date);
    }
    if (end_date) {
      where += ' AND date(a.scheduled_at) <= ?';
      params.push(end_date);
    }

    // Query principal
    const dataQuery = `
      SELECT
        a.*,
        c.name as client_name,
        c.phone as client_phone,
        p.name as professional_name,
        p.color as professional_color,
        s.name as service_name,
        s.duration_min as service_duration_min,
        s.price_cents as service_price_cents,
        s.color as service_color
      FROM appointments a
      JOIN clients c ON a.client_id = c.id
      JOIN professionals p ON a.professional_id = p.id
      JOIN services s ON a.service_id = s.id
      ${where}
      ORDER BY a.${sort_by} ${sort_order.toUpperCase()}
      LIMIT ? OFFSET ?
    `;

    const countQuery = `
      SELECT COUNT(*) as total FROM appointments a ${where}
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
  // CRIAR AGENDAMENTO
  // ============================================

  async create(c: any) {
    const input = CreateAppointmentSchema.parse(await c.req.json());
    const db = c.env.DB;
    const user = c.get('user');

    // Se profissional, só pode criar para si mesmo
    if (user.role === 'professional' && input.professional_id !== user.professional_id) {
      throw new HTTPException(403, { message: 'Você só pode criar agendamentos para si mesmo' });
    }

    // Buscar duração do serviço
    const durationMin = await getServiceDuration(db, input.service_id);
    const endsAt = calculateEndTime(input.scheduled_at, durationMin);

    // Buscar horários de funcionamento
    const openingHours = await getOpeningHours(db);

    // Buscar agendamentos existentes do profissional no dia
    const date = input.scheduled_at.split('T')[0];
    const existing = await getExistingAppointments(db, input.professional_id, date);

    // Validações de negócio
    const validation = AppointmentBusinessValidator.validateCreate(input, {
      serviceDuration: durationMin,
      openingHours,
      existingAppointments: existing,
    });

    if (!validation.valid) {
      throw new HTTPException(400, { message: validation.errors.join('; ') });
    }

    // Criar agendamento
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    await db.prepare(`
      INSERT INTO appointments (id, client_id, professional_id, service_id, scheduled_at, ends_at, status, source, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)
    `).bind(
      id,
      input.client_id,
      input.professional_id,
      input.service_id,
      input.scheduled_at,
      endsAt,
      input.source || 'manual',
      input.notes || null,
      now,
      now
    ).run();

    // Log da ação
    await db.prepare(`
      INSERT INTO conversation_logs (id, client_id, direction, message_type, content, ai_intent, created_at)
      VALUES (?, ?, 'outbound', 'text', ?, 'appointment_created', ?)
    `).bind(crypto.randomUUID(), input.client_id, `Agendamento criado via dashboard por ${user.role}`, now).run();

    // Retornar agendamento completo
    const appointment = await db.prepare(`
      SELECT a.*, c.name as client_name, c.phone as client_phone,
             p.name as professional_name, p.color as professional_color,
             s.name as service_name, s.duration_min, s.price_cents, s.color as service_color
      FROM appointments a
      JOIN clients c ON a.client_id = c.id
      JOIN professionals p ON a.professional_id = p.id
      JOIN services s ON a.service_id = s.id
      WHERE a.id = ?
    `).bind(id).first();

    return c.json({ success: true, data: appointment }, 201);
  },

  // ============================================
  // BUSCAR POR ID
  // ============================================

  async getById(c: any) {
    const id = c.req.param('id');
    const db = c.env.DB;
    const user = c.get('user');

    const appointment = await db.prepare(`
      SELECT a.*, c.name as client_name, c.phone as client_phone, c.email as client_email,
             p.name as professional_name, p.color as professional_color,
             s.name as service_name, s.duration_min, s.price_cents, s.color as service_color
      FROM appointments a
      JOIN clients c ON a.client_id = c.id
      JOIN professionals p ON a.professional_id = p.id
      JOIN services s ON a.service_id = s.id
      WHERE a.id = ?
    `).bind(id).first();

    if (!appointment) {
      throw new HTTPException(404, { message: 'Agendamento não encontrado' });
    }

    // Verificar permissão
    if (user.role === 'professional' && appointment.professional_id !== user.professional_id) {
      throw new HTTPException(403, { message: 'Acesso negado' });
    }

    return c.json({ success: true, data: appointment });
  },

  // ============================================
  // ATUALIZAR AGENDAMENTO
  // ============================================

  async update(c: any) {
    const id = c.req.param('id');
    const input = UpdateAppointmentSchema.parse(await c.req.json());
    const db = c.env.DB;
    const user = c.get('user');

    const existing = await db.prepare('SELECT * FROM appointments WHERE id = ?').bind(id).first();
    if (!existing) {
      throw new HTTPException(404, { message: 'Agendamento não encontrado' });
    }

    if (user.role === 'professional' && existing.professional_id !== user.professional_id) {
      throw new HTTPException(403, { message: 'Acesso negado' });
    }

    // Se mudando profissional/serviço/data, validar
    if (input.professional_id || input.service_id || input.scheduled_at) {
      const professionalId = input.professional_id || existing.professional_id;
      const serviceId = input.service_id || existing.service_id;
      const scheduledAt = input.scheduled_at || existing.scheduled_at;

      const durationMin = await getServiceDuration(db, serviceId);
      const endsAt = calculateEndTime(scheduledAt, durationMin);
      const openingHours = await getOpeningHours(db);
      const date = scheduledAt.split('T')[0];
      const existingAppointments = await getExistingAppointments(db, professionalId, date, id);

      const validation = AppointmentBusinessValidator.validateReschedule(
        { new_scheduled_at: scheduledAt },
        {
          serviceDuration: durationMin,
          openingHours,
          existingAppointments,
          currentAppointmentId: id,
        }
      );

      if (!validation.valid) {
        throw new HTTPException(400, { message: validation.errors.join('; ') });
      }

      input.scheduled_at = scheduledAt;
      (input as any).ends_at = endsAt;
    }

    // Construir query de update dinamicamente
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

    await db.prepare(`UPDATE appointments SET ${fields.join(', ')} WHERE id = ?`).bind(...params).run();

    return c.json({ success: true, message: 'Agendamento atualizado' });
  },

  // ============================================
  // DELETAR AGENDAMENTO
  // ============================================

  async delete(c: any) {
    const id = c.req.param('id');
    const db = c.env.DB;
    const user = c.get('user');

    const existing = await db.prepare('SELECT * FROM appointments WHERE id = ?').bind(id).first();
    if (!existing) {
      throw new HTTPException(404, { message: 'Agendamento não encontrado' });
    }

    if (user.role === 'professional' && existing.professional_id !== user.professional_id) {
      throw new HTTPException(403, { message: 'Acesso negado' });
    }

    // Só pode deletar se não estiver concluído
    if (existing.status === 'completed') {
      throw new HTTPException(400, { message: 'Não é possível excluir agendamento concluído' });
    }

    await db.prepare('DELETE FROM appointments WHERE id = ?').bind(id).run();

    return c.json({ success: true, message: 'Agendamento excluído' });
  },

  // ============================================
  // REAGENDAR
  // ============================================

  async reschedule(c: any) {
    const id = c.req.param('id');
    const input = RescheduleAppointmentSchema.parse(await c.req.json());
    const db = c.env.DB;
    const user = c.get('user');

    const existing = await db.prepare('SELECT * FROM appointments WHERE id = ?').bind(id).first();
    if (!existing) {
      throw new HTTPException(404, { message: 'Agendamento não encontrado' });
    }

    if (user.role === 'professional' && existing.professional_id !== user.professional_id) {
      throw new HTTPException(403, { message: 'Acesso negado' });
    }

    if (existing.status === 'completed' || existing.status === 'cancelled') {
      throw new HTTPException(400, { message: 'Não é possível reagendar agendamento concluído ou cancelado' });
    }

    const durationMin = await getServiceDuration(db, existing.service_id);
    const newEndsAt = calculateEndTime(input.new_scheduled_at, durationMin);
    const openingHours = await getOpeningHours(db);
    const date = input.new_scheduled_at.split('T')[0];
    const existingAppointments = await getExistingAppointments(db, existing.professional_id, date, id);

    const validation = AppointmentBusinessValidator.validateReschedule(input, {
      serviceDuration: durationMin,
      openingHours,
      existingAppointments,
      currentAppointmentId: id,
    });

    if (!validation.valid) {
      throw new HTTPException(400, { message: validation.errors.join('; ') });
    }

    await db.prepare(`
      UPDATE appointments
      SET scheduled_at = ?, ends_at = ?, status = 'pending', updated_at = ?, notes = COALESCE(notes, '') || '\n[Reagendado: ' || ? || '] ' || ?
      WHERE id = ?
    `).bind(input.new_scheduled_at, newEndsAt, new Date().toISOString(), input.reason || 'Sem motivo', input.reason || 'Sem motivo', id).run();

    return c.json({ success: true, message: 'Agendamento reagendado com sucesso' });
  },

  // ============================================
  // CANCELAR
  // ============================================

  async cancel(c: any) {
    const id = c.req.param('id');
    const input = CancelAppointmentSchema.parse(await c.req.json());
    const db = c.env.DB;
    const user = c.get('user');

    const existing = await db.prepare('SELECT * FROM appointments WHERE id = ?').bind(id).first();
    if (!existing) {
      throw new HTTPException(404, { message: 'Agendamento não encontrado' });
    }

    if (user.role === 'professional' && existing.professional_id !== user.professional_id) {
      throw new HTTPException(403, { message: 'Acesso negado' });
    }

    if (existing.status === 'completed') {
      throw new HTTPException(400, { message: 'Não é possível cancelar agendamento concluído' });
    }

    if (existing.status === 'cancelled') {
      throw new HTTPException(400, { message: 'Agendamento já está cancelado' });
    }

    const now = new Date().toISOString();
    await db.prepare(`
      UPDATE appointments
      SET status = 'cancelled', updated_at = ?, notes = COALESCE(notes, '') || '\n[Cancelado por ' || ? || ': ' || ? || ']'
      WHERE id = ?
    `).bind(now, input.cancelled_by, input.reason, id).run();

    // TODO: Enviar WhatsApp de cancelamento se for cliente

    return c.json({ success: true, message: 'Agendamento cancelado' });
  },

  // ============================================
  // MARCAR COMO CONCLUÍDO
  // ============================================

  async complete(c: any) {
    const id = c.req.param('id');
    const db = c.env.DB;
    const user = c.get('user');

    const existing = await db.prepare('SELECT * FROM appointments WHERE id = ?').bind(id).first();
    if (!existing) {
      throw new HTTPException(404, { message: 'Agendamento não encontrado' });
    }

    if (user.role === 'professional' && existing.professional_id !== user.professional_id) {
      throw new HTTPException(403, { message: 'Acesso negado' });
    }

    if (existing.status === 'completed') {
      throw new HTTPException(400, { message: 'Agendamento já está concluído' });
    }

    if (existing.status === 'cancelled') {
      throw new HTTPException(400, { message: 'Não é possível concluir agendamento cancelado' });
    }

    const now = new Date().toISOString();
    const priceCents = await db.prepare('SELECT price_cents FROM services WHERE id = ?').bind(existing.service_id).first<{ price_cents: number }>();

    // Transação: atualizar agendamento + criar histórico + criar transação financeira
    await db.batch([
      db.prepare(`
        UPDATE appointments
        SET status = 'completed', updated_at = ?, ends_at = ?
        WHERE id = ?
      `).bind(now, now, id),

      db.prepare(`
        INSERT INTO service_history (id, appointment_id, client_id, professional_id, service_id, performed_at, price_charged_cents, payment_method, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'pix', ?)
      `).bind(crypto.randomUUID(), id, existing.client_id, existing.professional_id, existing.service_id, now, priceCents?.price_cents || 0, now),

      db.prepare(`
        INSERT INTO transactions (id, appointment_id, client_id, professional_id, type, amount_cents, description, category, payment_method, status, occurred_at, created_at)
        VALUES (?, ?, ?, ?, 'revenue', ?, ?, 'service', 'pix', 'completed', ?, ?)
      `).bind(crypto.randomUUID(), id, existing.client_id, existing.professional_id, priceCents?.price_cents || 0, `Serviço: ${existing.service_id}`, now, now),

      db.prepare(`
        UPDATE clients
        SET total_visits = total_visits + 1, total_spent_cents = total_spent_cents + ?, last_visit_at = ?, updated_at = ?
        WHERE id = ?
      `).bind(priceCents?.price_cents || 0, now, now, existing.client_id),
    ]);

    return c.json({ success: true, message: 'Agendamento concluído e financeiro lançado' });
  },

  // ============================================
  // MARCAR COMO NO-SHOW
  // ============================================

  async markNoShow(c: any) {
    const id = c.req.param('id');
    const db = c.env.DB;
    const user = c.get('user');

    const existing = await db.prepare('SELECT * FROM appointments WHERE id = ?').bind(id).first();
    if (!existing) {
      throw new HTTPException(404, { message: 'Agendamento não encontrado' });
    }

    if (user.role === 'professional' && existing.professional_id !== user.professional_id) {
      throw new HTTPException(403, { message: 'Acesso negado' });
    }

    if (existing.status !== 'confirmed' && existing.status !== 'pending') {
      throw new HTTPException(400, { message: 'Só é possível marcar como no-show agendamentos confirmados ou pendentes' });
    }

    await db.prepare(`
      UPDATE appointments
      SET status = 'no_show', updated_at = ?
      WHERE id = ?
    `).bind(new Date().toISOString(), id).run();

    return c.json({ success: true, message: 'Marcado como não compareceu' });
  },
};