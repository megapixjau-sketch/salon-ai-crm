/**
 * Handlers para Relatórios
 * Faturamento, Ocupação, Clientes, Comissões
 */

import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import type { Bindings, Variables } from '../index';
import { requireAdmin } from '../middleware/auth';
import { ERROR_CODES } from '@salon-crm/shared/constants';

const reports = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// Schema de validação para período
const DateRangeSchema = z.object({
  start_date: z.string().date('Data inicial deve ser YYYY-MM-DD'),
  end_date: z.string().date('Data final deve ser YYYY-MM-DD'),
  professional_id: z.string().uuid().optional(),
  service_id: z.string().uuid().optional(),
});

export const reportHandlers = {
  // ============================================
  // RELATÓRIO DE FATURAMENTO
  // ============================================

  async getRevenue(c: any) {
    const query = DateRangeSchema.parse(c.req.query());
    const db = c.env.DB;
    const user = c.get('user');

    const { start_date, end_date, professional_id, service_id } = query;

    let profFilter = '';
    const params: any[] = [start_date, end_date];

    if (user.role === 'professional') {
      profFilter = ' AND a.professional_id = ?';
      params.push(user.professional_id);
    } else if (professional_id) {
      profFilter = ' AND a.professional_id = ?';
      params.push(professional_id);
    }

    let serviceFilter = '';
    if (service_id) {
      serviceFilter = ' AND a.service_id = ?';
      params.push(service_id);
    }

    // Faturamento total
    const totalRevenue = await db.prepare(`
      SELECT COALESCE(SUM(t.amount_cents), 0) as total_cents, COUNT(*) as count
      FROM transactions t
      JOIN appointments a ON t.appointment_id = a.id
      WHERE t.type = 'revenue'
      AND date(t.occurred_at) BETWEEN ? AND ? ${profFilter} ${serviceFilter}
    `).bind(...params).first<{ total_cents: number; count: number }>();

    // Por serviço
    const byService = await db.prepare(`
      SELECT s.id as service_id, s.name as service_name, s.category,
             COUNT(*) as count,
             COALESCE(SUM(t.amount_cents), 0) as revenue_cents
      FROM transactions t
      JOIN appointments a ON t.appointment_id = a.id
      JOIN services s ON a.service_id = s.id
      WHERE t.type = 'revenue'
      AND date(t.occurred_at) BETWEEN ? AND ? ${profFilter}
      GROUP BY s.id, s.name, s.category
      ORDER BY revenue_cents DESC
    `).bind(...params).all();

    // Por profissional
    const byProfessional = await db.prepare(`
      SELECT p.id as professional_id, p.name as professional_name,
             COUNT(*) as count,
             COALESCE(SUM(t.amount_cents), 0) as revenue_cents
      FROM transactions t
      JOIN appointments a ON t.appointment_id = a.id
      JOIN professionals p ON a.professional_id = p.id
      WHERE t.type = 'revenue'
      AND date(t.occurred_at) BETWEEN ? AND ? ${serviceFilter}
      GROUP BY p.id, p.name
      ORDER BY revenue_cents DESC
    `).bind(...params).all();

    // Por forma de pagamento
    const byPaymentMethod = await db.prepare(`
      SELECT t.payment_method,
             COUNT(*) as count,
             COALESCE(SUM(t.amount_cents), 0) as revenue_cents
      FROM transactions t
      JOIN appointments a ON t.appointment_id = a.id
      WHERE t.type = 'revenue'
      AND date(t.occurred_at) BETWEEN ? AND ? ${profFilter} ${serviceFilter}
      GROUP BY t.payment_method
    `).bind(...params).all();

    // Diário
    const daily = await db.prepare(`
      SELECT date(t.occurred_at) as date,
             COUNT(*) as count,
             COALESCE(SUM(t.amount_cents), 0) as revenue_cents
      FROM transactions t
      JOIN appointments a ON t.appointment_id = a.id
      WHERE t.type = 'revenue'
      AND date(t.occurred_at) BETWEEN ? AND ? ${profFilter} ${serviceFilter}
      GROUP BY date(t.occurred_at)
      ORDER BY date ASC
    `).bind(...params).all();

    const totalCents = totalRevenue?.total_cents || 0;
    const avgTicket = totalRevenue?.count ? Math.round(totalCents / totalRevenue.count) : 0;

    return c.json({
      success: true,
      data: {
        period: { start: start_date, end: end_date },
        total_revenue_cents: totalCents,
        total_appointments: totalRevenue?.count || 0,
        average_ticket_cents: avgTicket,
        by_service: byService.results,
        by_professional: byProfessional.results,
        by_payment_method: byPaymentMethod.results,
        daily: daily.results,
      },
    });
  },

  // ============================================
  // RELATÓRIO DE OCUPAÇÃO
  // ============================================

  async getOccupancy(c: any) {
    const query = DateRangeSchema.parse(c.req.query());
    const db = c.env.DB;
    const user = c.get('user');

    const { start_date, end_date, professional_id } = query;

    let profFilter = '';
    const params: any[] = [start_date, end_date];

    if (user.role === 'professional') {
      profFilter = ' AND a.professional_id = ?';
      params.push(user.professional_id);
    } else if (professional_id) {
      profFilter = ' AND a.professional_id = ?';
      params.push(professional_id);
    }

    // Total de slots disponíveis vs preenchidos
    // Assumindo horário de funcionamento padrão para cálculo
    const professionals = await db.prepare(`
      SELECT id, name FROM professionals WHERE active = 1 AND role = 'professional' ${profFilter ? profFilter.replace('a.', 'p.') : ''}
    `).bind(...(professional_id ? [professional_id] : user.role === 'professional' ? [user.professional_id] : [])).all();

    let totalSlots = 0;
    let filledSlots = 0;

    for (const prof of professionals.results) {
      // Calcular dias úteis no período para este profissional
      const daysResult = await db.prepare(`
        SELECT COUNT(DISTINCT date(scheduled_at)) as working_days
        FROM appointments
        WHERE professional_id = ?
        AND status IN ('confirmed', 'completed')
        AND date(scheduled_at) BETWEEN ? AND ?
      `).bind(prof.id, start_date, end_date).first<{ working_days: number }>();

      // Estimar slots: 8h/dia * 60min / 30min (slot padrão) = 16 slots/dia
      // Ajustar conforme horário real do salão
      const estimatedSlotsPerDay = 16;
      const workingDays = daysResult?.working_days || 0;
      const profSlots = workingDays * estimatedSlotsPerDay;

      totalSlots += profSlots;

      // Slots preenchidos
      const filled = await db.prepare(`
        SELECT COUNT(*) as count
        FROM appointments
        WHERE professional_id = ?
        AND status IN ('confirmed', 'completed')
        AND date(scheduled_at) BETWEEN ? AND ?
      `).bind(prof.id, start_date, end_date).first<{ count: number }>();

      filledSlots += filled?.count || 0;
    }

    const occupancyRate = totalSlots > 0 ? (filledSlots / totalSlots) * 100 : 0;

    // Por profissional
    const byProfessional = [];
    for (const prof of professionals.results) {
      const profFilled = await db.prepare(`
        SELECT COUNT(*) as count
        FROM appointments
        WHERE professional_id = ?
        AND status IN ('confirmed', 'completed')
        AND date(scheduled_at) BETWEEN ? AND ?
      `).bind(prof.id, start_date, end_date).first<{ count: number }>();

      const estimatedSlots = 16 * (await db.prepare(`
        SELECT COUNT(DISTINCT date(scheduled_at)) as days
        FROM appointments
        WHERE professional_id = ? AND date(scheduled_at) BETWEEN ? AND ?
      `).bind(prof.id, start_date, end_date).first<{ days: number }>())?.days || 0) * 16;

      byProfessional.push({
        professional_id: prof.id,
        professional_name: prof.name,
        total_slots: profSlots || 0,
        filled_slots: profFilled?.count || 0,
        rate: profSlots > 0 ? ((profFilled?.count || 0) / (profSlots || 1)) * 100 : 0,
      });
    }

    // Por dia da semana
    const byDayOfWeek = await db.prepare(`
      SELECT
        CAST(strftime('%w', scheduled_at) AS INTEGER) as day,
        CASE CAST(strftime('%w', scheduled_at) AS INTEGER)
          WHEN 0 THEN 'Domingo' WHEN 1 THEN 'Segunda' WHEN 2 THEN 'Terça'
          WHEN 3 THEN 'Quarta' WHEN 4 THEN 'Quinta' WHEN 5 THEN 'Sexta' WHEN 6 THEN 'Sábado'
        END as day_name,
        COUNT(*) as count
      FROM appointments
      WHERE status IN ('confirmed', 'completed')
      AND date(scheduled_at) BETWEEN ? AND ? ${profFilter}
      GROUP BY day
      ORDER BY day
    `).bind(...params).all();

    // Por hora
    const byHour = await db.prepare(`
      SELECT CAST(strftime('%H', scheduled_at) AS INTEGER) as hour,
             COUNT(*) as count
      FROM appointments
      WHERE status IN ('confirmed', 'completed')
      AND date(scheduled_at) BETWEEN ? AND ? ${profFilter}
      GROUP BY hour
      ORDER BY hour
    `).bind(...params).all();

    return c.json({
      success: true,
      data: {
        period: { start: start_date, end: end_date },
        total_slots: totalSlots,
        filled_slots: filledSlots,
        occupancy_rate: Math.round(occupancyRate * 100) / 100,
        by_professional: byProfessional,
        by_day_of_week: byDayOfWeek.results,
        by_hour: byHour.results,
      },
    });
  },

  // ============================================
  // RELATÓRIO DE CLIENTES
  // ============================================

  async getClients(c: any) {
    const query = DateRangeSchema.parse(c.req.query());
    const db = c.env.DB;
    const user = c.get('user');

    const { start_date, end_date } = query;

    let profFilter = '';
    const params: any[] = [];

    if (user.role === 'professional') {
      profFilter = ' AND (c.preferred_professional_id = ? OR EXISTS (SELECT 1 FROM appointments a WHERE a.client_id = c.id AND a.professional_id = ?))';
      params.push(user.professional_id, user.professional_id);
    }

    // Novos clientes no período
    const newClients = await db.prepare(`
      SELECT COUNT(*) as count
      FROM clients c
      WHERE date(c.created_at) BETWEEN ? AND ? ${profFilter}
    `).bind(start_date, end_date, ...params).first<{ count: number }>();

    // Clientes ativos (pelo menos 1 agendamento no período)
    const activeClients = await db.prepare(`
      SELECT COUNT(DISTINCT c.id) as count
      FROM clients c
      JOIN appointments a ON a.client_id = c.id
      WHERE date(a.scheduled_at) BETWEEN ? AND ?
      AND a.status IN ('confirmed', 'completed') ${profFilter}
    `).bind(start_date, end_date, ...params).first<{ count: number }>();

    // Clientes inativos (sem agendamento no período mas ativos antes)
    const inactiveClients = await db.prepare(`
      SELECT COUNT(*) as count
      FROM clients c
      WHERE c.total_visits > 0
      AND c.id NOT IN (
        SELECT DISTINCT client_id FROM appointments
        WHERE date(scheduled_at) BETWEEN ? AND ? AND status IN ('confirmed', 'completed')
      ) ${profFilter}
    `).bind(start_date, end_date, ...params).first<{ count: number }>();

    // Clientes reativados (inativos antes, ativos agora)
    const reactivatedClients = await db.prepare(`
      SELECT COUNT(DISTINCT c.id) as count
      FROM clients c
      JOIN appointments a ON a.client_id = c.id
      WHERE date(a.scheduled_at) BETWEEN ? AND ?
      AND a.status IN ('confirmed', 'completed')
      AND c.last_visit_at < ? ${profFilter}
    `).bind(start_date, end_date, start_date, ...params).first<{ count: number }>();

    // LTV médio
    const ltv = await db.prepare(`
      SELECT AVG(total_spent_cents) as avg_ltv
      FROM clients
      WHERE total_visits > 0 ${profFilter}
    `).bind(...params).first<{ avg_ltv: number }>();

    // Ticket médio
    const ticket = await db.prepare(`
      SELECT AVG(total_spent_cents * 1.0 / total_visits) as avg_ticket
      FROM clients
      WHERE total_visits > 0 ${profFilter}
    `).bind(...params).first<{ avg_ticket: number }>();

    // Top clientes
    const topClients = await db.prepare(`
      SELECT c.id, c.name, c.phone, c.total_visits, c.total_spent_cents, c.last_visit_at
      FROM clients c
      WHERE c.total_visits > 0 ${profFilter}
      ORDER BY c.total_spent_cents DESC
      LIMIT 20
    `).bind(...params).all();

    return c.json({
      success: true,
      data: {
        period: { start: start_date, end: end_date },
        new_clients: newClients?.count || 0,
        active_clients: activeClients?.count || 0,
        inactive_clients: inactiveClients?.count || 0,
        reactivated_clients: reactivatedClients?.count || 0,
        ltv_average_cents: Math.round(ltv?.avg_ltv || 0),
        ticket_average_cents: Math.round(ticket?.avg_ticket || 0),
        top_clients: topClients.results,
      },
    });
  },

  // ============================================
  // RELATÓRIO DE COMISSÕES
  // ============================================

  async getCommissions(c: any) {
    const query = z.object({
      start_date: z.string().date(),
      end_date: z.string().date(),
      professional_id: z.string().uuid(),
    }).parse(c.req.query());

    const db = c.env.DB;
    const { start_date, end_date, professional_id } = query;

    const professional = await db.prepare(`
      SELECT id, name, commission_pct FROM professionals WHERE id = ?
    `).bind(professional_id).first();

    if (!professional) {
      throw new HTTPException(404, { message: 'Profissional não encontrado' });
    }

    // Receita gerada
    const revenue = await db.prepare(`
      SELECT COALESCE(SUM(t.amount_cents), 0) as revenue_cents
      FROM transactions t
      JOIN appointments a ON t.appointment_id = a.id
      WHERE t.type = 'revenue'
      AND a.professional_id = ?
      AND date(t.occurred_at) BETWEEN ? AND ?
    `).bind(professional_id, start_date, end_date).first<{ revenue_cents: number }>();

    const revenueCents = revenue?.revenue_cents || 0;
    const commissionCents = Math.round(revenueCents * (professional.commission_pct / 100));

    // Comissões pagas
    const paid = await db.prepare(`
      SELECT COALESCE(SUM(amount_cents), 0) as paid_cents
      FROM transactions
      WHERE type = 'commission_payout' AND professional_id = ?
      AND date(occurred_at) BETWEEN ? AND ?
    `).bind(professional_id, start_date, end_date).first<{ paid_cents: number }>();

    const paidCents = paid?.paid_cents || 0;

    // Detalhamento por agendamento
    const details = await db.prepare(`
      SELECT
        a.id as appointment_id,
        date(a.scheduled_at) as date,
        s.name as service_name,
        t.amount_cents as revenue_cents,
        ROUND(t.amount_cents * ? / 100) as commission_cents,
        CASE WHEN cp.id IS NOT NULL THEN 'paid' ELSE 'pending' END as status
      FROM appointments a
      JOIN services s ON a.service_id = s.id
      JOIN transactions t ON t.appointment_id = a.id AND t.type = 'revenue'
      LEFT JOIN transactions cp ON cp.type = 'commission_payout' AND cp.appointment_id = a.id
      WHERE a.professional_id = ?
      AND date(a.scheduled_at) BETWEEN ? AND ?
      AND a.status IN ('confirmed', 'completed')
      ORDER BY a.scheduled_at DESC
    `).bind(professional.commission_pct, professional_id, start_date, end_date).all();

    return c.json({
      success: true,
      data: {
        period: { start: start_date, end: end_date },
        professional_id: professional.id,
        professional_name: professional.name,
        commission_pct: professional.commission_pct,
        revenue_cents: revenueCents,
        commission_cents: commissionCents,
        paid_cents: paidCents,
        pending_cents: commissionCents - paidCents,
        details: details.results,
      },
    });
  },

  // ============================================
  // EXPORTAR RELATÓRIO (CSV)
  // ============================================

  async exportReport(c: any) {
    const type = c.req.param('type');
    const query = c.req.query();

    const validTypes = ['revenue', 'occupancy', 'clients', 'commissions', 'appointments'];
    if (!validTypes.includes(type)) {
      throw new HTTPException(400, { message: 'Tipo de relatório inválido' });
    }

    // TODO: Implementar geração de CSV
    // Por enquanto, retorna JSON que o frontend pode converter

    return c.json({
      success: true,
      message: 'Exportação em desenvolvimento. Use a API correspondente e converta no frontend.',
      data: { type, query },
    });
  },
};