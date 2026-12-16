/**
 * Handlers para Financeiro
 * Transações, comissões, resumo financeiro
 */

import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import type { Bindings, Variables } from '../index';
import { requireAdmin, requireOwnDataOrAdmin } from '../middleware/auth';
import { ERROR_CODES } from '@salon-crm/shared/constants';

const finance = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// Schema de validação
const TransactionSchema = z.object({
  appointment_id: z.string().uuid().optional(),
  client_id: z.string().uuid().optional(),
  professional_id: z.string().uuid().optional(),
  type: z.enum(['revenue', 'expense', 'commission_payout']),
  amount_cents: z.number().int().positive(),
  description: z.string().min(1).max(200),
  category: z.enum(['service', 'product', 'rent', 'supplies', 'commission']),
  payment_method: z.enum(['pix', 'cash', 'card', 'transfer']).optional(),
  occurred_at: z.string().datetime({ offset: true }),
});

const UpdateTransactionSchema = TransactionSchema.partial().refine(
  data => Object.keys(data).length > 0,
  { message: 'Pelo menos um campo deve ser informado' }
);

export const financeHandlers = {
  // ============================================
  // LISTAR TRANSAÇÕES
  // ============================================

  async list(c: any) {
    const query = c.req.query();
    const db = c.env.DB;
    const user = c.get('user');

    const page = parseInt(query.page) || 1;
    const limit = Math.min(parseInt(query.limit) || 20, 100);
    const offset = (page - 1) * limit;

    const { type, category, professional_id, payment_method, start_date, end_date, sort_by, sort_order } = query;

    let where = 'WHERE 1=1';
    const params: any[] = [];

    // Profissionais só veem suas transações
    if (user.role === 'professional') {
      where += ' AND (t.professional_id = ? OR t.type = "commission_payout")';
      params.push(user.professional_id);
    } else if (professional_id) {
      where += ' AND t.professional_id = ?';
      params.push(professional_id);
    }

    if (type) {
      where += ' AND t.type = ?';
      params.push(type);
    }
    if (category) {
      where += ' AND t.category = ?';
      params.push(category);
    }
    if (payment_method) {
      where += ' AND t.payment_method = ?';
      params.push(payment_method);
    }
    if (start_date) {
      where += ' AND date(t.occurred_at) >= ?';
      params.push(start_date);
    }
    if (end_date) {
      where += ' AND date(t.occurred_at) <= ?';
      params.push(end_date);
    }

    const sortBy = sort_by || 'occurred_at';
    const sortOrder = (sort_order || 'desc').toUpperCase();

    const dataQuery = `
      SELECT t.*,
             c.name as client_name,
             p.name as professional_name
      FROM transactions t
      LEFT JOIN clients c ON t.client_id = c.id
      LEFT JOIN professionals p ON t.professional_id = p.id
      ${where}
      ORDER BY t.${sortBy} ${sortOrder}
      LIMIT ? OFFSET ?
    `;

    const countQuery = `SELECT COUNT(*) as total FROM transactions t ${where}`;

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
  // CRIAR TRANSAÇÃO
  // ============================================

  async create(c: any) {
    const input = TransactionSchema.parse(await c.req.json());
    const db = c.env.DB;
    const user = c.get('user');

    // Profissionais só podem criar transações para si mesmos
    if (user.role === 'professional') {
      if (input.professional_id && input.professional_id !== user.professional_id) {
        throw new HTTPException(403, { message: 'Você só pode criar transações para si mesmo' });
      }
      input.professional_id = user.professional_id;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    await db.prepare(`
      INSERT INTO transactions (id, appointment_id, client_id, professional_id, type, amount_cents, description, category, payment_method, status, occurred_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?, ?)
    `).bind(
      id,
      input.appointment_id || null,
      input.client_id || null,
      input.professional_id || null,
      input.type,
      input.amount_cents,
      input.description,
      input.category,
      input.payment_method || null,
      input.occurred_at,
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

    const transaction = await db.prepare(`
      SELECT t.*, c.name as client_name, p.name as professional_name
      FROM transactions t
      LEFT JOIN clients c ON t.client_id = c.id
      LEFT JOIN professionals p ON t.professional_id = p.id
      WHERE t.id = ?
    `).bind(id).first();

    if (!transaction) {
      throw new HTTPException(404, { message: 'Transação não encontrada' });
    }

    return c.json({ success: true, data: transaction });
  },

  // ============================================
  // ATUALIZAR TRANSAÇÃO
  // ============================================

  async update(c: any) {
    const id = c.req.param('id');
    const input = UpdateTransactionSchema.parse(await c.req.json());
    const db = c.env.DB;

    const existing = await db.prepare('SELECT * FROM transactions WHERE id = ?').bind(id).first();
    if (!existing) {
      throw new HTTPException(404, { message: 'Transação não encontrada' });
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

    params.push(id);
    await db.prepare(`UPDATE transactions SET ${fields.join(', ')} WHERE id = ?`).bind(...params).run();

    return c.json({ success: true, message: 'Transação atualizada' });
  },

  // ============================================
  // DELETAR TRANSAÇÃO
  // ============================================

  async delete(c: any) {
    const id = c.req.param('id');
    const db = c.env.DB;

    const existing = await db.prepare('SELECT * FROM transactions WHERE id = ?').bind(id).first();
    if (!existing) {
      throw new HTTPException(404, { message: 'Transação não encontrada' });
    }

    await db.prepare('DELETE FROM transactions WHERE id = ?').bind(id).run();

    return c.json({ success: true, message: 'Transação excluída' });
  },

  // ============================================
  // RESUMO FINANCEIRO
  // ============================================

  async getSummary(c: any) {
    const query = c.req.query();
    const db = c.env.DB;
    const user = c.get('user');

    const startDate = query.start_date || new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
    const endDate = query.end_date || new Date().toISOString().split('T')[0];

    let profFilter = '';
    const params: any[] = [startDate, endDate];

    if (user.role === 'professional') {
      profFilter = ' AND (professional_id = ? OR type = "commission_payout")';
      params.push(user.professional_id);
    } else if (query.professional_id) {
      profFilter = ' AND professional_id = ?';
      params.push(query.professional_id);
    }

    // Receitas
    const revenue = await db.prepare(`
      SELECT COALESCE(SUM(amount_cents), 0) as total
      FROM transactions
      WHERE type = 'revenue' AND date(occurred_at) BETWEEN ? AND ? ${profFilter}
    `).bind(...params).first<{ total: number }>();

    // Despesas
    const expenses = await db.prepare(`
      SELECT COALESCE(SUM(amount_cents), 0) as total
      FROM transactions
      WHERE type = 'expense' AND date(occurred_at) BETWEEN ? AND ? ${profFilter}
    `).bind(...params).first<{ total: number }>();

    // Comissões pagas
    const commissionsPaid = await db.prepare(`
      SELECT COALESCE(SUM(amount_cents), 0) as total
      FROM transactions
      WHERE type = 'commission_payout' AND date(occurred_at) BETWEEN ? AND ? ${profFilter}
    `).bind(...params).first<{ total: number }>();

    // Comissões pendentes (calculado)
    const pendingCommissions = await calculatePendingCommissions(db, startDate, endDate, profFilter, params.slice(2));

    // Por categoria
    const byCategory = await db.prepare(`
      SELECT category, COALESCE(SUM(amount_cents), 0) as amount_cents, COUNT(*) as count
      FROM transactions
      WHERE type = 'expense' AND date(occurred_at) BETWEEN ? AND ? ${profFilter}
      GROUP BY category
    `).bind(...params).all();

    // Por forma de pagamento (receitas)
    const byPaymentMethod = await db.prepare(`
      SELECT payment_method, COALESCE(SUM(amount_cents), 0) as amount_cents, COUNT(*) as count
      FROM transactions
      WHERE type = 'revenue' AND date(occurred_at) BETWEEN ? AND ? ${profFilter}
      GROUP BY payment_method
    `).bind(...params).all();

    const revenueTotal = revenue?.total || 0;
    const expensesTotal = expenses?.total || 0;
    const profitTotal = revenueTotal - expensesTotal;
    const commissionsPaidTotal = commissionsPaid?.total || 0;

    return c.json({
      success: true,
      data: {
        period: { start: startDate, end: endDate },
        revenue_cents: revenueTotal,
        expenses_cents: expensesTotal,
        profit_cents: profitTotal,
        commissions_paid_cents: commissionsPaidTotal,
        commissions_pending_cents: pendingCommissions,
        by_category: byCategory.results,
        by_payment_method: byPaymentMethod.results,
      },
    });
  },

  // ============================================
  // COMISSÕES (apenas admin)
  // ============================================

  async getCommissions(c: any) {
    const query = c.req.query();
    const db = c.env.DB;

    const startDate = query.start_date || new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
    const endDate = query.end_date || new Date().toISOString().split('T')[0];

    // Buscar todos os profissionais ativos
    const professionals = await db.prepare(`
      SELECT id, name, commission_pct FROM professionals WHERE active = 1 AND role = 'professional'
    `).all();

    const commissions = [];

    for (const prof of professionals.results) {
      // Receita gerada pelo profissional no período
      const revenue = await db.prepare(`
        SELECT COALESCE(SUM(t.amount_cents), 0) as revenue_cents
        FROM transactions t
        JOIN appointments a ON t.appointment_id = a.id
        WHERE t.type = 'revenue'
        AND a.professional_id = ?
        AND date(t.occurred_at) BETWEEN ? AND ?
      `).bind(prof.id, startDate, endDate).first<{ revenue_cents: number }>();

      const revenueCents = revenue?.revenue_cents || 0;
      const commissionCents = Math.round(revenueCents * (prof.commission_pct / 100));

      // Comissões já pagas
      const paid = await db.prepare(`
        SELECT COALESCE(SUM(amount_cents), 0) as paid_cents
        FROM transactions
        WHERE type = 'commission_payout' AND professional_id = ?
        AND date(occurred_at) BETWEEN ? AND ?
      `).bind(prof.id, startDate, endDate).first<{ paid_cents: number }>();

      const paidCents = paid?.paid_cents || 0;

      commissions.push({
        professional_id: prof.id,
        professional_name: prof.name,
        commission_pct: prof.commission_pct,
        revenue_cents: revenueCents,
        commission_cents: commissionCents,
        paid_cents: paidCents,
        pending_cents: commissionCents - paidCents,
      });
    }

    return c.json({ success: true, data: commissions });
  },

  // ============================================
  // MARCAR COMISSÃO COMO PAGA (apenas admin)
  // ============================================

  async markCommissionPaid(c: any) {
    const id = c.req.param('id');
    const db = c.env.DB;

    const transaction = await db.prepare('SELECT * FROM transactions WHERE id = ? AND type = "commission_payout"').bind(id).first();
    if (!transaction) {
      throw new HTTPException(404, { message: 'Pagamento de comissão não encontrado' });
    }

    // Se já está paga, não faz nada
    if (transaction.status === 'completed') {
      return c.json({ success: true, message: 'Comissão já estava paga' });
    }

    await db.prepare('UPDATE transactions SET status = "completed", updated_at = ? WHERE id = ?').bind(new Date().toISOString(), id).run();

    return c.json({ success: true, message: 'Comissão marcada como paga' });
  },
};

// ============================================
// HELPERS
// ============================================

async function calculatePendingCommissions(
  db: D1Database,
  startDate: string,
  endDate: string,
  profFilter: string,
  params: any[]
): Promise<number> {
  const query = `
    SELECT p.id, p.commission_pct,
           COALESCE(SUM(t.amount_cents), 0) as revenue_cents
    FROM professionals p
    LEFT JOIN appointments a ON a.professional_id = p.id
    LEFT JOIN transactions t ON t.appointment_id = a.id AND t.type = 'revenue'
    WHERE p.active = 1 AND p.role = 'professional'
    AND date(t.occurred_at) BETWEEN ? AND ? ${profFilter}
    GROUP BY p.id, p.commission_pct
  `;

  const results = await db.prepare(query).bind(...params).all();

  let total = 0;
  for (const row of results.results) {
    const commission = Math.round((row.revenue_cents || 0) * (row.commission_pct / 100));
    total += commission;
  }

  // Subtrair comissões já pagas
  const paidQuery = `
    SELECT COALESCE(SUM(amount_cents), 0) as paid
    FROM transactions
    WHERE type = 'commission_payout' AND status = 'completed'
    AND date(occurred_at) BETWEEN ? AND ? ${profFilter}
  `;
  const paid = await db.prepare(paidQuery).bind(...params).first<{ paid: number }>();

  return total - (paid?.paid || 0);
}