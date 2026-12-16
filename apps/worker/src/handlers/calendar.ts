/**
 * Handlers para Calendário
 * Disponibilidade, visualização semana/dia, slots
 */

import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import type { Bindings, Variables } from '../index';
import { AvailabilityQuerySchema } from '@salon-crm/shared/validators/appointment';

const calendar = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// ============================================
// HELPERS
// ============================================

async function getOpeningHours(db: D1Database): Promise<Record<string, { open: string; close: string; closed: boolean }>> {
  const setting = await db.prepare('SELECT value FROM settings WHERE key = ?').bind('opening_hours').first<{ value: string }>();
  if (setting?.value) {
    try { return JSON.parse(setting.value); } catch { /* fallback */ }
  }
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

async function getProfessionals(db: D1Database, professionalIds?: string[]) {
  let query = 'SELECT id, name, color, commission_pct FROM professionals WHERE active = 1 AND role = "professional"';
  const params: any[] = [];

  if (professionalIds && professionalIds.length > 0) {
    query += ` AND id IN (${professionalIds.map(() => '?').join(',')})`;
    params.push(...professionalIds);
  }

  query += ' ORDER BY name ASC';
  return db.prepare(query).bind(...params).all();
}

function generateTimeSlots(
  openTime: string,
  closeTime: string,
  slotDuration: number = 30
): Array<{ start: string; end: string }> {
  const [openHour, openMin] = openTime.split(':').map(Number);
  const [closeHour, closeMin] = closeTime.split(':').map(Number);

  const slots = [];
  let currentMinutes = openHour * 60 + openMin;
  const closeMinutes = closeHour * 60 + closeMin;

  while (currentMinutes + slotDuration <= closeMinutes) {
    const startHour = Math.floor(currentMinutes / 60);
    const startMin = currentMinutes % 60;
    const endMinutes = currentMinutes + slotDuration;
    const endHour = Math.floor(endMinutes / 60);
    const endMin = endMinutes % 60;

    const startStr = `${startHour.toString().padStart(2, '0')}:${startMin.toString().padStart(2, '0')}`;
    const endStr = `${endHour.toString().padStart(2, '0')}:${endMin.toString().padStart(2, '0')}`;

    slots.push({ start: startStr, end: endStr });
    currentMinutes += slotDuration;
  }

  return slots;
}

async function getBookedSlots(
  db: D1Database,
  professionalId: string,
  date: string
): Promise<Array<{ start: string; end: string }>> {
  const startOfDay = `${date}T00:00:00`;
  const endOfDay = `${date}T23:59:59`;

  const appointments = await db.prepare(`
    SELECT scheduled_at, ends_at
    FROM appointments
    WHERE professional_id = ?
    AND scheduled_at >= ? AND scheduled_at <= ?
    AND status IN ('pending', 'confirmed')
    ORDER BY scheduled_at ASC
  `).bind(professionalId, startOfDay, endOfDay).all();

  return appointments.results.map((a: any) => ({
    start: new Date(a.scheduled_at).toISOString().slice(11, 16), // HH:MM
    end: new Date(a.ends_at).toISOString().slice(11, 16),
  }));
}

export const calendarHandlers = {
  // ============================================
  // DISPONIBILIDADE (para agendamento)
  // ============================================

  async getAvailability(c: any) {
    const query = AvailabilityQuerySchema.parse(c.req.query());
    const db = c.env.DB;

    const { professional_id, service_id, date, period } = query;

    // Buscar duração do serviço
    const service = await db.prepare('SELECT duration_min FROM services WHERE id = ?').bind(service_id).first<{ duration_min: number }>();
    if (!service) {
      throw new HTTPException(404, { message: 'Serviço não encontrado' });
    }

    const durationMin = service.duration_min;
    const openingHours = await getOpeningHours(db);

    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const dayName = dayNames[new Date(date).getDay()];
    const dayHours = openingHours[dayName];

    if (dayHours.closed) {
      return c.json({ success: true, data: { slots: [], message: 'Salão fechado neste dia' } });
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
      return c.json({ success: true, data: { slots: [], message: 'Nenhum profissional disponível para este serviço' } });
    }

    // Gerar slots para cada profissional
    const allSlots = [];

    for (const prof of availableProfessionals.results) {
      // Slots ocupados
      const booked = await getBookedSlots(db, prof.id, date);

      // Gerar todos os slots do dia
      const allDaySlots = generateTimeSlots(dayHours.open, dayHours.close, 30);

      // Filtrar por período se solicitado
      let filteredSlots = allDaySlots;
      if (period === 'morning') {
        filteredSlots = allDaySlots.filter(s => {
          const hour = parseInt(s.start.split(':')[0]);
          return hour < 12;
        });
      } else if (period === 'afternoon') {
        filteredSlots = allDaySlots.filter(s => {
          const hour = parseInt(s.start.split(':')[0]);
          return hour >= 12;
        });
      }

      // Verificar cada slot se cabe o serviço
      for (const slot of filteredSlots) {
        const slotStart = `${date}T${slot.start}:00`;
        const slotEndMinutes = new Date(`${date}T${slot.start}:00`).getTime() + durationMin * 60000;
        const slotEnd = new Date(slotEndMinutes).toISOString().slice(11, 16);

        // Verificar se slot cabe antes do fechamento
        const [closeHour, closeMin] = dayHours.close.split(':').map(Number);
        const closeTotalMin = closeHour * 60 + closeMin;
        const slotStartTotalMin = parseInt(slot.start.split(':')[0]) * 60 + parseInt(slot.start.split(':')[1]);

        if (slotStartTotalMin + durationMin > closeTotalMin) continue;

        // Verificar conflito com agendamentos existentes
        let hasConflict = false;
        for (const booked of booked) {
          const bookedStart = booked.start;
          const bookedEnd = booked.end;

          // slotStart < bookedEnd AND slotEnd > bookedStart
          if (slot.start < bookedEnd && slotEnd > bookedStart) {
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
          });
        }
      }
    }

    // Ordenar por horário
    allSlots.sort((a, b) => a.start.localeCompare(b.start));

    return c.json({ success: true, data: { slots: allSlots } });
  },

  // ============================================
  // VISÃO SEMANAL
  // ============================================

  async getWeekView(c: any) {
    const query = z.object({
      week_start: z.string().date(), // Monday
      professional_ids: z.string().optional(), // comma-separated UUIDs
    }).parse(c.req.query());

    const db = c.env.DB;
    const { week_start, professional_ids } = query;

    const weekStart = new Date(week_start);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    const weekEndStr = weekEnd.toISOString().split('T')[0];

    const profIds = professional_ids ? professional_ids.split(',') : undefined;
    const professionals = await getProfessionals(db, profIds);

    const openingHours = await getOpeningHours(db);

    // Buscar todos os agendamentos da semana
    const appointments = await db.prepare(`
      SELECT a.*, c.name as client_name, s.name as service_name, s.duration_min,
             p.name as professional_name, p.color as professional_color
      FROM appointments a
      JOIN clients c ON a.client_id = c.id
      JOIN services s ON a.service_id = s.id
      JOIN professionals p ON a.professional_id = p.id
      WHERE a.scheduled_at >= ? AND a.scheduled_at <= ?
      AND a.status IN ('pending', 'confirmed')
      ${profIds ? `AND a.professional_id IN (${profIds.map(() => '?').join(',')})` : ''}
      ORDER BY a.scheduled_at ASC
    `).bind(
      `${week_start}T00:00:00`,
      `${weekEndStr}T23:59:59`,
      ...(profIds || [])
    ).all();

    // Organizar por dia
    const days = [];
    for (let i = 0; i < 7; i++) {
      const currentDate = new Date(weekStart);
      currentDate.setDate(weekStart.getDate() + i);
      const dateStr = currentDate.toISOString().split('T')[0];
      const dayName = dayNames[currentDate.getDay()];

      const dayAppointments = appointments.results.filter((a: any) =>
        a.scheduled_at.startsWith(dateStr)
      );

      days.push({
        date: dateStr,
        day_name: dayName,
        is_today: dateStr === new Date().toISOString().split('T')[0],
        is_closed: openingHours[dayName]?.closed || false,
        appointments: dayAppointments,
      });
    }

    return c.json({
      success: true,
      data: {
        week_start,
        week_end: weekEndStr,
        professionals: professionals.results,
        days,
      },
    });
  },

  // ============================================
  // VISÃO DIÁRIA
  // ============================================

  async getDayView(c: any) {
    const query = z.object({
      date: z.string().date(),
      professional_ids: z.string().optional(),
    }).parse(c.req.query());

    const db = c.env.DB;
    const { date, professional_ids } = query;

    const profIds = professional_ids ? professional_ids.split(',') : undefined;
    const professionals = await getProfessionals(db, profIds);

    const dayName = dayNames[new Date(date).getDay()];
    const openingHours = await getOpeningHours(db);
    const dayHours = openingHours[dayName];

    // Agendamentos do dia
    const appointments = await db.prepare(`
      SELECT a.*, c.name as client_name, c.phone as client_phone,
             s.name as service_name, s.duration_min, s.color as service_color,
             p.name as professional_name, p.color as professional_color
      FROM appointments a
      JOIN clients c ON a.client_id = c.id
      JOIN services s ON a.service_id = s.id
      JOIN professionals p ON a.professional_id = p.id
      WHERE date(a.scheduled_at) = ?
      AND a.status IN ('pending', 'confirmed')
      ${profIds ? `AND a.professional_id IN (${profIds.map(() => '?').join(',')})` : ''}
      ORDER BY a.scheduled_at ASC
    `).bind(date, ...(profIds || [])).all();

    // Gerar grid de horários
    const timeSlots = generateTimeSlots(dayHours.open, dayHours.close, 30);

    return c.json({
      success: true,
      data: {
        date,
        day_name: dayName,
        is_today: date === new Date().toISOString().split('T')[0],
        is_closed: dayHours.closed,
        opening_hours: dayHours,
        professionals: professionals.results,
        time_slots: timeSlots,
        appointments: appointments.results,
      },
    });
  },

  // ============================================
  // SLOTS LIVRES (para drag & drop)
  // ============================================

  async getSlots(c: any) {
    const query = z.object({
      professional_id: z.string().uuid(),
      date: z.string().date(),
      duration_min: z.number().int().positive().default(30),
    }).parse(c.req.query());

    const db = c.env.DB;
    const { professional_id, date, duration_min } = query;

    const openingHours = await getOpeningHours(db);
    const dayName = dayNames[new Date(date).getDay()];
    const dayHours = openingHours[dayName];

    if (dayHours.closed) {
      return c.json({ success: true, data: { slots: [], message: 'Salão fechado' } });
    }

    const booked = await getBookedSlots(db, professional_id, date);
    const allSlots = generateTimeSlots(dayHours.open, dayHours.close, 30);

    const availableSlots = [];

    for (const slot of allSlots) {
      const slotStartTotalMin = parseInt(slot.start.split(':')[0]) * 60 + parseInt(slot.start.split(':')[1]);
      const [closeHour, closeMin] = dayHours.close.split(':').map(Number);
      const closeTotalMin = closeHour * 60 + closeMin;

      if (slotStartTotalMin + duration_min > closeTotalMin) continue;

      const slotEndMinutes = new Date(`${date}T${slot.start}:00`).getTime() + duration_min * 60000;
      const slotEnd = new Date(slotEndMinutes).toISOString().slice(11, 16);

      let hasConflict = false;
      for (const bookedSlot of booked) {
        if (slot.start < bookedSlot.end && slotEnd > bookedSlot.start) {
          hasConflict = true;
          break;
        }
      }

      availableSlots.push({
        start: `${date}T${slot.start}:00`,
        end: `${date}T${slotEnd}:00`,
        available: !hasConflict,
      });
    }

    return c.json({ success: true, data: { slots: availableSlots } });
  },
};

// ============================================
// CONSTANTS
// ============================================

const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

async function getProfessionals(db: D1Database, professionalIds?: string[]) {
  let query = 'SELECT id, name, color, commission_pct FROM professionals WHERE active = 1 AND role = "professional"';
  const params: any[] = [];

  if (professionalIds && professionalIds.length > 0) {
    query += ` AND id IN (${professionalIds.map(() => '?').join(',')})`;
    params.push(...professionalIds);
  }

  query += ' ORDER BY name ASC';
  return db.prepare(query).bind(...params).all();
}

function generateTimeSlots(
  openTime: string,
  closeTime: string,
  slotDuration: number = 30
): Array<{ start: string; end: string }> {
  const [openHour, openMin] = openTime.split(':').map(Number);
  const [closeHour, closeMin] = closeTime.split(':').map(Number);

  const slots = [];
  let currentMinutes = openHour * 60 + openMin;
  const closeMinutes = closeHour * 60 + closeMin;

  while (currentMinutes + slotDuration <= closeMinutes) {
    const startHour = Math.floor(currentMinutes / 60);
    const startMin = currentMinutes % 60;
    const endMinutes = currentMinutes + slotDuration;
    const endHour = Math.floor(endMinutes / 60);
    const endMin = endMinutes % 60;

    const startStr = `${startHour.toString().padStart(2, '0')}:${startMin.toString().padStart(2, '0')}`;
    const endStr = `${endHour.toString().padStart(2, '0')}:${endMin.toString().padStart(2, '0')}`;

    slots.push({ start: startStr, end: endStr });
    currentMinutes += slotDuration;
  }

  return slots;
}

async function getBookedSlots(
  db: D1Database,
  professionalId: string,
  date: string
): Promise<Array<{ start: string; end: string }>> {
  const startOfDay = `${date}T00:00:00`;
  const endOfDay = `${date}T23:59:59`;

  const appointments = await db.prepare(`
    SELECT scheduled_at, ends_at
    FROM appointments
    WHERE professional_id = ?
    AND scheduled_at >= ? AND scheduled_at <= ?
    AND status IN ('pending', 'confirmed')
    ORDER BY scheduled_at ASC
  `).bind(professionalId, startOfDay, endOfDay).all();

  return appointments.results.map((a: any) => ({
    start: new Date(a.scheduled_at).toISOString().slice(11, 16),
    end: new Date(a.ends_at).toISOString().slice(11, 16),
  }));
}