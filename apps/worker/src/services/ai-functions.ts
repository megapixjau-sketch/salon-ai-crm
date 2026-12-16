/**
 * AI Functions - Function Calling para OpenAI
 * Cada function corresponde a uma ação que a IA pode executar no banco
 */

import type { D1Database, KVNamespace } from '@cloudflare/workers-types';
import type { AIContext, AIFunction } from '@salon-crm/shared/types/api';

// Type para o contexto passado para as functions
interface FunctionContext extends AIContext {
  db: D1Database;
  cache: KVNamespace;
  env: any;
}

// ============================================
// HELPERS
// ============================================

function formatDateForDisplay(dateStr: string): string {
  return new Date(dateStr).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDateOnly(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('pt-BR');
}

function formatTimeOnly(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatPrice(cents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(cents / 100);
}

// ============================================
// FUNCTION: CHECK_AVAILABILITY
// ============================================

export const checkAvailabilityFunction = {
  name: 'check_availability',
  description: 'Consulta horários livres para um profissional, serviço e data',
  parameters: {
    type: 'object',
    properties: {
      professional_id: { type: 'string', description: 'ID do profissional (opcional - se não informado, busca qualquer um)' },
      service_id: { type: 'string', description: 'ID do serviço desejado' },
      date: { type: 'string', description: 'Data no formato YYYY-MM-DD' },
      period: { type: 'string', enum: ['morning', 'afternoon', 'any'], description: 'Período preferido' },
    },
    required: ['service_id', 'date'],
  },
  handler: async (args: any, context: FunctionContext) => {
    const { db, cache } = context;
    const { professional_id, service_id, date, period = 'any' } = args;

    // Buscar duração do serviço
    const service = await db.prepare('SELECT duration_min FROM services WHERE id = ?').bind(service_id).first<{ duration_min: number }>();
    if (!service) {
      return { error: 'Serviço não encontrado', slots: [] };
    }
    const durationMin = service.duration_min;

    // Buscar horários de funcionamento
    let openingHours: any = {};
    const cached = await cache.get('settings:opening_hours', { type: 'json' });
    if (cached) {
      openingHours = cached;
    } else {
      const setting = await db.prepare('SELECT value FROM settings WHERE key = ?').bind('opening_hours').first<{ value: string }>();
      if (setting?.value) {
        try { openingHours = JSON.parse(setting.value); } catch { /* fallback */ }
      }
      await cache.put('settings:opening_hours', JSON.stringify(openingHours), { expirationTtl: 300 });
    }

    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const dayName = dayNames[new Date(date).getDay()];
    const dayHours = openingHours[dayName];

    if (dayHours?.closed) {
      return { message: 'Salão fechado neste dia', slots: [] };
    }

    // Buscar profissionais
    let professionals;
    if (professional_id) {
      professionals = await db.prepare('SELECT id, name, color FROM professionals WHERE id = ? AND active = 1 AND role = "professional"').bind(professional_id).all();
    } else {
      professionals = await db.prepare('SELECT id, name, color FROM professionals WHERE active = 1 AND role = "professional"').all();
    }

    // Filtrar profissionais que fazem o serviço
    const serviceDetails = await db.prepare('SELECT professional_ids FROM services WHERE id = ?').bind(service_id).first<{ professional_ids: string }>();
    const allowedProIds = serviceDetails?.professional_ids ? JSON.parse(serviceDetails.professional_ids) : [];

    const availableProfessionals = professionals.results.filter((p: any) =>
      allowedProIds.length === 0 || allowedProIds.includes(p.id)
    );

    if (availableProfessionals.length === 0) {
      return { message: 'Nenhum profissional disponível para este serviço', slots: [] };
    }

    // Gerar slots para cada profissional
    const allSlots = [];

    for (const prof of availableProfessionals) {
      // Slots ocupados
      const startOfDay = `${date}T00:00:00`;
      const endOfDay = `${date}T23:59:59`;

      const booked = await db.prepare(`
        SELECT scheduled_at, ends_at
        FROM appointments
        WHERE professional_id = ?
        AND scheduled_at >= ? AND scheduled_at <= ?
        AND status IN ('pending', 'confirmed')
        ORDER BY scheduled_at ASC
      `).bind(prof.id, startOfDay, endOfDay).all();

      const bookedSlots = booked.results.map((a: any) => ({
        start: new Date(a.scheduled_at).toISOString().slice(11, 16),
        end: new Date(a.ends_at).toISOString().slice(11, 16),
      }));

      // Gerar todos os slots do dia (30 min)
      const [openHour, openMin] = dayHours.open.split(':').map(Number);
      const [closeHour, closeMin] = dayHours.close.split(':').map(Number);
      const slotDuration = 30;

      let currentMinutes = openHour * 60 + openMin;
      const closeMinutes = closeHour * 60 + closeMin;

      const daySlots = [];
      while (currentMinutes + slotDuration <= closeMinutes) {
        const startHour = Math.floor(currentMinutes / 60);
        const startMin = currentMinutes % 60;
        const endMinutes = currentMinutes + slotDuration;
        const endHour = Math.floor(endMinutes / 60);
        const endMin = endMinutes % 60;

        const startStr = `${startHour.toString().padStart(2, '0')}:${startMin.toString().padStart(2, '0')}`;
        const endStr = `${endHour.toString().padStart(2, '0')}:${endMin.toString().padStart(2, '0')}`;

        daySlots.push({ start: startStr, end: endStr });
        currentMinutes += slotDuration;
      }

      // Filtrar por período
      let filteredSlots = daySlots;
      if (period === 'morning') {
        filteredSlots = daySlots.filter(s => parseInt(s.start.split(':')[0]) < 12);
      } else if (period === 'afternoon') {
        filteredSlots = daySlots.filter(s => parseInt(s.start.split(':')[0]) >= 12);
      }

      // Verificar cada slot se cabe o serviço
      for (const slot of filteredSlots) {
        const slotStartTotalMin = parseInt(slot.start.split(':')[0]) * 60 + parseInt(slot.start.split(':')[1]);
        if (slotStartTotalMin + durationMin > closeMinutes) continue;

        const slotEndMinutes = new Date(`${date}T${slot.start}:00`).getTime() + durationMin * 60000;
        const slotEnd = new Date(slotEndMinutes).toISOString().slice(11, 16);

        // Verificar conflito
        let hasConflict = false;
        for (const booked of bookedSlots) {
          if (slot.start < booked.end && slotEnd > booked.start) {
            hasConflict = true;
            break;
          }
        }

        if (!hasConflict) {
          allSlots.push({
            start: `${date}T${slot.start}:00`,
            end: `${date}T${slotEnd}:00`,
            professional_id: prof.id,
            professional_name: prof.name,
            display: `${formatTimeOnly(`${date}T${slot.start}:00`)} com ${prof.name}`,
          });
        }
      }
    }

    // Ordenar e limitar
    allSlots.sort((a, b) => a.start.localeCompare(b.start));
    return { slots: allSlots.slice(0, 20) };
  },
};

// ============================================
// FUNCTION: CREATE_APPOINTMENT
// ============================================

export const createAppointmentFunction = {
  name: 'create_appointment',
  description: 'Cria um novo agendamento no sistema',
  parameters: {
    type: 'object',
    properties: {
      client_id: { type: 'string', description: 'ID do cliente' },
      professional_id: { type: 'string', description: 'ID do profissional' },
      service_id: { type: 'string', description: 'ID do serviço' },
      scheduled_at: { type: 'string', description: 'Data/hora no formato ISO (YYYY-MM-DDTHH:MM:SS)' },
      notes: { type: 'string', description: 'Observações opcionais' },
    },
    required: ['client_id', 'professional_id', 'service_id', 'scheduled_at'],
  },
  handler: async (args: any, context: FunctionContext) => {
    const { db } = context;
    const { client_id, professional_id, service_id, scheduled_at, notes } = args;

    // Verificar se cliente existe
    const client = await db.prepare('SELECT name FROM clients WHERE id = ?').bind(client_id).first();
    if (!client) return { error: 'Cliente não encontrado' };

    // Verificar serviço e duração
    const service = await db.prepare('SELECT duration_min, price_cents FROM services WHERE id = ?').bind(service_id).first();
    if (!service) return { error: 'Serviço não encontrado' };

    const endsAt = new Date(new Date(scheduled_at).getTime() + service.duration_min * 60000).toISOString();

    // Verificar conflitos
    const date = scheduled_at.split('T')[0];
    const existing = await db.prepare(`
      SELECT 1 FROM appointments
      WHERE professional_id = ?
      AND scheduled_at >= ? AND scheduled_at < ?
      AND status IN ('pending', 'confirmed')
    `).bind(professional_id, `${date}T00:00:00`, `${date}T23:59:59`).first();

    if (existing) return { error: 'Horário não disponível para este profissional' };

    // Criar agendamento
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    await db.prepare(`
      INSERT INTO appointments (id, client_id, professional_id, service_id, scheduled_at, ends_at, status, source, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'pending', 'whatsapp', ?, ?, ?)
    `).bind(id, client_id, professional_id, service_id, scheduled_at, endsAt, notes || null, now, now).run();

    return {
      success: true,
      appointment_id: id,
      message: `Agendamento criado para ${client.name} em ${formatDateForDisplay(scheduled_at)}`,
    };
  },
};

// ============================================
// FUNCTION: RESCHEDULE_APPOINTMENT
// ============================================

export const rescheduleAppointmentFunction = {
  name: 'reschedule_appointment',
  description: 'Reagenda um agendamento existente',
  parameters: {
    type: 'object',
    properties: {
      appointment_id: { type: 'string', description: 'ID do agendamento' },
      new_scheduled_at: { type: 'string', description: 'Nova data/hora ISO' },
      reason: { type: 'string', description: 'Motivo do reagendamento' },
    },
    required: ['appointment_id', 'new_scheduled_at'],
  },
  handler: async (args: any, context: FunctionContext) => {
    const { db } = context;
    const { appointment_id, new_scheduled_at, reason } = args;

    const existing = await db.prepare('SELECT * FROM appointments WHERE id = ?').bind(appointment_id).first();
    if (!existing) return { error: 'Agendamento não encontrado' };

    if (existing.status === 'completed' || existing.status === 'cancelled') {
      return { error: 'Não é possível reagendar agendamento concluído ou cancelado' };
    }

    const service = await db.prepare('SELECT duration_min FROM services WHERE id = ?').bind(existing.service_id).first();
    if (!service) return { error: 'Serviço não encontrado' };

    const newEndsAt = new Date(new Date(new_scheduled_at).getTime() + service.duration_min * 60000).toISOString();
    const date = new_scheduled_at.split('T')[0];

    // Verificar conflitos
    const conflict = await db.prepare(`
      SELECT 1 FROM appointments
      WHERE professional_id = ?
      AND id != ?
      AND scheduled_at >= ? AND scheduled_at < ?
      AND status IN ('pending', 'confirmed')
    `).bind(existing.professional_id, appointment_id, `${date}T00:00:00`, `${date}T23:59:59`).first();

    if (conflict) return { error: 'Novo horário não disponível' };

    const now = new Date().toISOString();
    await db.prepare(`
      UPDATE appointments
      SET scheduled_at = ?, ends_at = ?, status = 'pending', updated_at = ?, notes = COALESCE(notes, '') || '\n[Reagendado: ' || ? || '] ' || ?
      WHERE id = ?
    `).bind(new_scheduled_at, newEndsAt, now, reason || 'Sem motivo', reason || 'Sem motivo', appointment_id).run();

    return { success: true, message: `Agendamento reagendado para ${formatDateForDisplay(new_scheduled_at)}` };
  },
};

// ============================================
// FUNCTION: CANCEL_APPOINTMENT
// ============================================

export const cancelAppointmentFunction = {
  name: 'cancel_appointment',
  description: 'Cancela um agendamento',
  parameters: {
    type: 'object',
    properties: {
      appointment_id: { type: 'string', description: 'ID do agendamento' },
      reason: { type: 'string', description: 'Motivo do cancelamento' },
      cancelled_by: { type: 'string', enum: ['client', 'professional', 'admin'] },
    },
    required: ['appointment_id', 'reason'],
  },
  handler: async (args: any, context: FunctionContext) => {
    const { db } = context;
    const { appointment_id, reason, cancelled_by = 'client' } = args;

    const existing = await db.prepare('SELECT * FROM appointments WHERE id = ?').bind(appointment_id).first();
    if (!existing) return { error: 'Agendamento não encontrado' };

    if (existing.status === 'completed') return { error: 'Não é possível cancelar agendamento concluído' };
    if (existing.status === 'cancelled') return { error: 'Agendamento já cancelado' };

    const now = new Date().toISOString();
    await db.prepare(`
      UPDATE appointments
      SET status = 'cancelled', updated_at = ?, notes = COALESCE(notes, '') || '\n[Cancelado por ' || ? || ': ' || ? || ']'
      WHERE id = ?
    `).bind(now, cancelled_by, reason, appointment_id).run();

    return { success: true, message: 'Agendamento cancelado com sucesso' };
  },
};

// ============================================
// FUNCTION: GET_CLIENT_INFO
// ============================================

export const getClientInfoFunction = {
  name: 'get_client_info',
  description: 'Busca informações completas de um cliente pelo telefone',
  parameters: {
    type: 'object',
    properties: {
      phone: { type: 'string', description: 'Telefone no formato E.164 (+5511999999999)' },
    },
    required: ['phone'],
  },
  handler: async (args: any, context: FunctionContext) => {
    const { db } = context;
    const { phone } = args;

    // Normalizar telefone
    const normalizedPhone = phone.startsWith('+') ? phone : `+55${phone.replace(/\D/g, '')}`;

    const client = await db.prepare('SELECT * FROM clients WHERE phone = ?').bind(normalizedPhone).first();
    if (!client) return { found: false, message: 'Cliente não encontrado' };

    // Próximos agendamentos
    const appointments = await db.prepare(`
      SELECT a.*, s.name as service_name, p.name as professional_name
      FROM appointments a
      JOIN services s ON a.service_id = s.id
      JOIN professionals p ON a.professional_id = p.id
      WHERE a.client_id = ?
      AND a.status IN ('pending', 'confirmed')
      AND date(a.scheduled_at) >= date('now')
      ORDER BY a.scheduled_at ASC
      LIMIT 5
    `).bind(client.id).all();

    return {
      found: true,
      client: {
        id: client.id,
        name: client.name,
        phone: client.phone,
        email: client.email,
        total_visits: client.total_visits,
        total_spent: formatPrice(client.total_spent_cents),
        last_visit: client.last_visit_at ? formatDateOnly(client.last_visit_at) : 'Nunca',
        preferred_professional_id: client.preferred_professional_id,
        notes: client.notes,
        allergies: client.allergies,
      },
      upcoming_appointments: appointments.results,
    };
  },
};

// ============================================
// FUNCTION: GET_UPCOMING_APPOINTMENTS
// ============================================

export const getUpcomingAppointmentsFunction = {
  name: 'get_upcoming_appointments',
  description: 'Lista próximos agendamentos de um cliente',
  parameters: {
    type: 'object',
    properties: {
      client_id: { type: 'string', description: 'ID do cliente' },
      limit: { type: 'number', default: 5 },
    },
    required: ['client_id'],
  },
  handler: async (args: any, context: FunctionContext) => {
    const { db } = context;
    const { client_id, limit = 5 } = args;

    const appointments = await db.prepare(`
      SELECT a.*, s.name as service_name, p.name as professional_name
      FROM appointments a
      JOIN services s ON a.service_id = s.id
      JOIN professionals p ON a.professional_id = p.id
      WHERE a.client_id = ?
      AND a.status IN ('pending', 'confirmed')
      AND date(a.scheduled_at) >= date('now')
      ORDER BY a.scheduled_at ASC
      LIMIT ?
    `).bind(client_id, limit).all();

    return { appointments: appointments.results };
  },
};

// ============================================
// FUNCTION: GET_SERVICE_CATALOG
// ============================================

export const getServiceCatalogFunction = {
  name: 'get_service_catalog',
  description: 'Retorna catálogo de serviços ativos com preços e durações',
  parameters: {
    type: 'object',
    properties: {
      category: { type: 'string', description: 'Filtrar por categoria (opcional)' },
    },
    required: [],
  },
  handler: async (args: any, context: FunctionContext) => {
    const { db } = context;
    const { category } = args;

    let query = 'SELECT * FROM services WHERE active = 1';
    const params: any[] = [];

    if (category) {
      query += ' AND category = ?';
      params.push(category);
    }

    query += ' ORDER BY category, name';
    const services = await db.prepare(query).bind(...params).all();

    return { services: services.results.map((s: any) => ({
      id: s.id,
      name: s.name,
      description: s.description,
      duration_min: s.duration_min,
      price: formatPrice(s.price_cents),
      price_cents: s.price_cents,
      category: s.category,
    })) };
  },
};

// ============================================
// FUNCTION: REGISTER_PAYMENT
// ============================================

export const registerPaymentFunction = {
  name: 'register_payment',
  description: 'Registra recebimento de pagamento',
  parameters: {
    type: 'object',
    properties: {
      appointment_id: { type: 'string', description: 'ID do agendamento' },
      amount_cents: { type: 'number', description: 'Valor em centavos' },
      payment_method: { type: 'string', enum: ['pix', 'cash', 'card', 'transfer'] },
      notes: { type: 'string', description: 'Observações opcionais' },
    },
    required: ['appointment_id', 'amount_cents', 'payment_method'],
  },
  handler: async (args: any, context: FunctionContext) => {
    const { db } = context;
    const { appointment_id, amount_cents, payment_method, notes } = args;

    const appointment = await db.prepare('SELECT * FROM appointments WHERE id = ?').bind(appointment_id).first();
    if (!appointment) return { error: 'Agendamento não encontrado' };

    const now = new Date().toISOString();
    const id = crypto.randomUUID();

    await db.batch([
      db.prepare(`
        INSERT INTO transactions (id, appointment_id, client_id, professional_id, type, amount_cents, description, category, payment_method, status, occurred_at, created_at)
        VALUES (?, ?, ?, ?, 'revenue', ?, ?, 'service', ?, 'completed', ?, ?)
      `).bind(id, appointment_id, appointment.client_id, appointment.professional_id, amount_cents, notes || `Pagamento: ${appointment.service_id}`, payment_method, now, now),

      db.prepare(`
        UPDATE clients SET total_spent_cents = total_spent_cents + ? WHERE id = ?
      `).bind(amount_cents, appointment.client_id),
    ]);

    return { success: true, message: `Pagamento de ${formatPrice(amount_cents)} registrado` };
  },
};

// ============================================
// EXPORT ALL FUNCTIONS
// ============================================

export const AI_FUNCTIONS = [
  checkAvailabilityFunction,
  createAppointmentFunction,
  rescheduleAppointmentFunction,
  cancelAppointmentFunction,
  getClientInfoFunction,
  getUpcomingAppointmentsFunction,
  getServiceCatalogFunction,
  registerPaymentFunction,
] as const;

// Mapeamento nome -> function para lookup rápido
export const AI_FUNCTIONS_MAP: Record<string, typeof AI_FUNCTIONS[number]> = {
  check_availability: checkAvailabilityFunction,
  create_appointment: createAppointmentFunction,
  reschedule_appointment: rescheduleAppointmentFunction,
  cancel_appointment: cancelAppointmentFunction,
  get_client_info: getClientInfoFunction,
  get_upcoming_appointments: getUpcomingAppointmentsFunction,
  get_service_catalog: getServiceCatalogFunction,
  register_payment: registerPaymentFunction,
};