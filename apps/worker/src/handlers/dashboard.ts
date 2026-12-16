/**
 * Handlers para Dashboard
 * Stats, agendamentos próximos, alertas
 */

import type { Bindings, Variables } from '../index';

export const dashboardHandlers = {
  // ============================================
  // STATS GERAIS DO DASHBOARD
  // ============================================

  async getStats(c: any) {
    const db = c.env.DB;
    const user = c.get('user');

    const today = new Date().toISOString().split('T')[0];
    const startOfWeek = new Date();
    startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay() + 1);
    const weekStart = startOfWeek.toISOString().split('T')[0];

    let profFilter = '';
    const params: any[] = [today, today, weekStart];

    if (user.role === 'professional') {
      profFilter = ' AND professional_id = ?';
      params.push(user.professional_id, user.professional_id, user.professional_id);
    }

    // Agendamentos hoje
    const todayStats = await c.env.DB.prepare(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) as confirmed,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending
      FROM appointments
      WHERE date(scheduled_at) = ? ${profFilter}
    `).bind(...params).first();

    // Faturamento hoje
    const revenueToday = await c.env.DB.prepare(`
      SELECT COALESCE(SUM(amount_cents), 0) as total
      FROM transactions
      WHERE type = 'revenue'
      AND date(occurred_at) = ? ${profFilter.replace('professional_id', 'professional_id')}
    `).bind(...params.slice(0, 1)).first<{ total: number }>();

    // Clientes totais
    let clientFilter = '';
    const clientParams: any[] = [];
    if (user.role === 'professional') {
      clientFilter = 'WHERE (preferred_professional_id = ? OR EXISTS (SELECT 1 FROM appointments a WHERE a.client_id = clients.id AND a.professional_id = ?))';
      clientParams.push(user.professional_id, user.professional_id);
    }

    const totalClients = await c.env.DB.prepare(`
      SELECT COUNT(*) as total FROM clients ${clientFilter}
    `).bind(...clientParams).first<{ total: number }>();

    // Aniversariantes hoje
    const todayMD = today.slice(5); // MM-DD
    const birthdays = await c.env.DB.prepare(`
      SELECT id, name, phone, birth_date
      FROM clients
      WHERE strftime('%m-%d', birth_date) = ? ${clientFilter ? clientFilter.replace('WHERE', 'AND') : ''}
      ORDER BY name
    `).bind(todayMD, ...clientParams).all();

    // Agendamentos sem confirmação (pendentes > 2h)
    const unconfirmed = await c.env.DB.prepare(`
      SELECT a.*, c.name as client_name, c.phone as client_phone
      FROM appointments a
      JOIN clients c ON a.client_id = c.id
      WHERE a.status = 'pending'
      AND date(a.scheduled_at) = ?
      AND datetime(a.created_at) < datetime('now', '-2 hours')
      ${profFilter}
      ORDER BY a.scheduled_at ASC
    `).bind(today, ...(user.role === 'professional' ? [user.professional_id] : [])).all();

    return c.json({
      success: true,
      data: {
        appointments_today: todayStats?.total || 0,
        confirmed_today: todayStats?.confirmed || 0,
        pending_today: todayStats?.pending || 0,
        revenue_today_cents: revenueToday?.total || 0,
        clients_total: totalClients?.total || 0,
        birthdays_today: birthdays.results.length,
        unconfirmed_reminders: unconfirmed.results.length,
      },
    });
  },

  // ============================================
  // PRÓXIMOS AGENDAMENTOS (para cards do dashboard)
  // ============================================

  async getUpcomingAppointments(c: any) {
    const db = c.env.DB;
    const user = c.get('user');

    const limit = parseInt(c.req.query('limit')) || 5;

    let profFilter = '';
    const params: any[] = [limit];

    if (user.role === 'professional') {
      profFilter = ' AND a.professional_id = ?';
      params.push(user.professional_id);
    }

    const appointments = await db.prepare(`
      SELECT a.*, c.name as client_name, c.phone as client_phone,
             s.name as service_name, s.duration_min, s.color as service_color,
             p.name as professional_name, p.color as professional_color
      FROM appointments a
      JOIN clients c ON a.client_id = c.id
      JOIN services s ON a.service_id = s.id
      JOIN professionals p ON a.professional_id = p.id
      WHERE a.status IN ('pending', 'confirmed')
      AND date(a.scheduled_at) >= date('now')
      ${profFilter}
      ORDER BY a.scheduled_at ASC
      LIMIT ?
    `).bind(...params).all();

    return c.json({ success: true, data: appointments.results });
  },

  // ============================================
  // ALERTAS DO DASHBOARD
  // ============================================

  async getAlerts(c: any) {
    const db = c.env.DB;
    const user = c.get('user');

    const alerts: Array<{ type: 'warning' | 'info' | 'success'; message: string; action_url?: string; action_label?: string }> = [];

    let profFilter = '';
    const profParams = user.role === 'professional' ? [user.professional_id] : [];

    // 1. Agendamentos pendentes de confirmação (> 2h)
    const pendingCount = await db.prepare(`
      SELECT COUNT(*) as count
      FROM appointments
      WHERE status = 'pending'
      AND date(scheduled_at) = date('now')
      AND datetime(created_at) < datetime('now', '-2 hours')
      ${profFilter}
    `).bind(...profParams).first<{ count: number }>();

    if ((pendingCount?.count || 0) > 0) {
      alerts.push({
        type: 'warning',
        message: `${pendingCount.count} agendamento(s) de hoje sem confirmação há mais de 2h`,
        action_url: '/agenda?status=pending',
        action_label: 'Ver agendamentos',
      });
    }

    // 2. Aniversariantes hoje
    const todayMD = new Date().toISOString().slice(5);
    const birthdays = await db.prepare(`
      SELECT COUNT(*) as count
      FROM clients
      WHERE strftime('%m-%d', birth_date) = ? ${profFilter.replace('WHERE', 'AND')}
    `).bind(todayMD, ...profParams).first<{ count: number }>();

    if ((birthdays?.count || 0) > 0) {
      alerts.push({
        type: 'info',
        message: `${birthdays.count} cliente(s) fazendo aniversário hoje!`,
        action_url: '/clientes?status=birthday',
        action_label: 'Ver aniversariantes',
      });
    }

    // 3. Clientes inativos (> 45 dias)
    const inactiveCount = await db.prepare(`
      SELECT COUNT(*) as count
      FROM clients
      WHERE total_visits > 0
      AND last_visit_at IS NOT NULL
      AND date(last_visit_at) < date('now', '-45 days')
      ${profFilter.replace('WHERE', 'AND')}
    `).bind(...profParams).first<{ count: number }>();

    if ((inactiveCount?.count || 0) > 0) {
      alerts.push({
        type: 'info',
        message: `${inactiveCount.count} cliente(s) sem visitar há mais de 45 dias`,
        action_url: '/clientes?status=inactive_45d',
        action_label: 'Ver inativos',
      });
    }

    // 4. Comissões pendentes (apenas admin)
    if (user.role === 'admin') {
      const pendingCommissions = await db.prepare(`
        SELECT SUM(
          ROUND(t.amount_cents * p.commission_pct / 100) - COALESCE((
            SELECT SUM(amount_cents) FROM transactions cp
            WHERE cp.type = 'commission_payout' AND cp.appointment_id = a.id
          ), 0)
        ) as total
        FROM appointments a
        JOIN professionals p ON a.professional_id = p.id
        JOIN transactions t ON t.appointment_id = a.id AND t.type = 'revenue'
        WHERE a.status = 'completed'
        AND date(a.scheduled_at) >= date('now', '-1 month')
      `).first<{ total: number }>();

      if ((pendingCommissions?.total || 0) > 0) {
        alerts.push({
          type: 'info',
          message: `R$ ${(pendingCommissions.total! / 100).toFixed(2)} em comissões pendentes deste mês`,
          action_url: '/financeiro/comissoes',
          action_label: 'Ver comissões',
        });
      }
    }

    // 5. Serviços com baixa ocupação
    const lowOccupancy = await db.prepare(`
      SELECT s.name, COUNT(a.id) as count
      FROM services s
      LEFT JOIN appointments a ON a.service_id = s.id
        AND a.status IN ('confirmed', 'completed')
        AND date(a.scheduled_at) >= date('now', '-30 days')
      WHERE s.active = 1
      GROUP BY s.id
      HAVING count < 3
      ORDER BY count ASC
      LIMIT 3
    `).all();

    if (lowOccupancy.results.length > 0) {
      const names = lowOccupancy.results.map((r: any) => r.name).join(', ');
      alerts.push({
        type: 'info',
        message: `Serviços com pouca procura (30 dias): ${names}`,
        action_url: '/servicos',
        action_label: 'Ver serviços',
      });
    }

    return c.json({ success: true, data: alerts });
  },
};