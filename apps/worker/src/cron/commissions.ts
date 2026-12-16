/**
 * Cron Job - Cálculo de Comissões Mensais
 * Roda mensalmente (Dia 1, 00:00)
 * Calcula comissões do mês anterior e registra transações
 */

import type { D1Database } from '@cloudflare/workers-types';
import { sendTextMessage } from '../services/whatsapp';

interface Env {
  DB: D1Database;
  ADMIN_PHONE: string;
  EVOLUTION_API_URL: string;
  EVOLUTION_API_KEY: string;
  EVOLUTION_INSTANCE: string;
}

/**
 * Calcular comissões do mês anterior
 */
export async function calculateCommissions(env: Env): Promise<{ calculated: number; paid: number; errors: string[] }> {
  const { DB, ADMIN_PHONE } = env;

  // Mês anterior
  const now = new Date();
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const startDate = lastMonth.toISOString().split('T')[0];
  const endDate = new Date(now.getFullYear(), now.getMonth(), 0).toISOString().split('T')[0]; // último dia do mês anterior

  const errors: string[] = [];
  let calculated = 0;
  let paid = 0;

  try {
    // Buscar todos os profissionais ativos
    const professionals = await DB.prepare(`
      SELECT id, name, commission_pct, phone
      FROM professionals
      WHERE active = 1 AND role = 'professional'
    `).all();

    for (const prof of professionals.results) {
      try {
        // Receita gerada pelo profissional no mês
        const revenue = await DB.prepare(`
          SELECT COALESCE(SUM(t.amount_cents), 0) as revenue_cents
          FROM transactions t
          JOIN appointments a ON t.appointment_id = a.id
          WHERE t.type = 'revenue'
          AND a.professional_id = ?
          AND date(t.occurred_at) BETWEEN ? AND ?
        `).bind(prof.id, startDate, endDate).first<{ revenue_cents: number }>();

        const revenueCents = revenue?.revenue_cents || 0;
        const commissionCents = Math.round(revenueCents * (prof.commission_pct / 100));

        if (commissionCents === 0) continue;

        // Comissões já pagas no mês
        const paidResult = await DB.prepare(`
          SELECT COALESCE(SUM(amount_cents), 0) as paid_cents
          FROM transactions
          WHERE type = 'commission_payout'
          AND professional_id = ?
          AND date(occurred_at) BETWEEN ? AND ?
        `).bind(prof.id, startDate, endDate).first<{ paid_cents: number }>();

        const paidCents = paidResult?.paid_cents || 0;
        const pendingCents = commissionCents - paidCents;

        if (pendingCents > 0) {
          // Registrar transação de comissão pendente
          const commissionId = crypto.randomUUID();
          const now = new Date().toISOString();

          await DB.prepare(`
            INSERT INTO transactions (id, professional_id, type, amount_cents, description, category, status, occurred_at, created_at)
            VALUES (?, ?, 'commission_payout', ?, ?, 'commission', 'pending', ?, ?)
          `).bind(
            commissionId,
            prof.id,
            pendingCents,
            `Comissão ${lastMonth.toLocaleString('pt-BR', { month: 'long', year: 'numeric' })} - ${prof.name}`,
            startDate, // occurred_at = primeiro dia do mês
            now
          ).run();

          calculated++;
        }

        // Notificar profissional se tiver telefone
        if (prof.phone && commissionCents > 0) {
          try {
            const message = `💰 *Comissão do Mês*\n${prof.name}, sua comissão de ${new Date(lastMonth).toLocaleString('pt-BR', { month: 'long', year: 'numeric' })}: R$ ${(commissionCents / 100).toFixed(2)}.\nPago: R$ ${(paidResult?.paid_cents || 0) / 100}.\nPendente: R$ ${(commissionCents - (paidResult?.paid_cents || 0)) / 100}.`;
            await sendTextMessage({ ...env }, prof.phone, message);
          } catch (notifyError) {
            console.error('[Commission Notify] Error:', notifyError);
          }
        }
      } catch (profError) {
        errors.push(`${prof.name}: ${profError instanceof Error ? profError.message : 'Erro'}`);
      }
    }

    // Resumo para admin
    if (ADMIN_PHONE) {
      try {
        const totalCommissions = await DB.prepare(`
          SELECT COALESCE(SUM(amount_cents), 0) as total
          FROM transactions
          WHERE type = 'commission_payout'
          AND date(occurred_at) BETWEEN ? AND ?
        `).bind(startDate, endDate).first<{ total: number }>();

        const message = `📊 *Resumo de Comissões - ${lastMonth.toLocaleString('pt-BR', { month: 'long', year: 'numeric' })}\nTotal: R$ ${(totalCommissions?.total || 0) / 100}.\nVer detalhes no dashboard.`;
        await sendTextMessage({ ...env, ADMIN_PHONE: '' }, ADMIN_PHONE, message);
      } catch (adminError) {
        console.error('[Commission Admin Notify] Error:', adminError);
      }
    }

    return { calculated, paid, errors: [] };
  } catch (error) {
    console.error('[Calculate Commissions] Error:', error);
    return { calculated: 0, paid: 0, errors: [error instanceof Error ? error.message : 'Erro desconhecido'] };
  }
}