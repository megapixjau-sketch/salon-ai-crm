/**
 * Validadores Zod para Agendamentos
 * Compartilhados entre Worker (API) e Dashboard (Forms)
 */

import { z } from 'zod';
import type { AppointmentStatus, AppointmentSource, PaymentMethod } from '../types/database';

// ============================================
// ENUMS & CONSTANTS
// ============================================

export const AppointmentStatusEnum = z.enum([
  'pending',
  'confirmed',
  'cancelled',
  'completed',
  'no_show'
]);

export const AppointmentSourceEnum = z.enum([
  'whatsapp',
  'manual',
  'web'
]);

export const PaymentMethodEnum = z.enum([
  'pix',
  'cash',
  'card',
  'transfer'
]);

// ============================================
// SCHEMAS
// ============================================

// Schema base para criação (usado pela IA e API manual)
export const CreateAppointmentSchema = z.object({
  client_id: z.string().uuid('ID do cliente deve ser um UUID válido'),
  professional_id: z.string().uuid('ID do profissional deve ser um UUID válido'),
  service_id: z.string().uuid('ID do serviço deve ser um UUID válido'),
  scheduled_at: z.string().datetime({ offset: true }, 'Data/hora deve ser ISO 8601 com timezone'),
  notes: z.string().max(500, 'Observações muito longas (máx 500 chars)').optional(),
  source: AppointmentSourceEnum.default('manual'),
});

// Schema para atualização (parcial)
export const UpdateAppointmentSchema = z.object({
  professional_id: z.string().uuid().optional(),
  service_id: z.string().uuid().optional(),
  scheduled_at: z.string().datetime({ offset: true }).optional(),
  status: AppointmentStatusEnum.optional(),
  notes: z.string().max(500).optional().nullable(),
}).refine(
  (data) => Object.keys(data).length > 0,
  { message: 'Pelo menos um campo deve ser informado para atualização' }
);

// Schema para reagendamento
export const RescheduleAppointmentSchema = z.object({
  new_scheduled_at: z.string().datetime({ offset: true }, 'Nova data/hora deve ser ISO 8601 com timezone'),
  reason: z.string().max(200, 'Motivo muito longo (máx 200 chars)').optional(),
});

// Schema para cancelamento
export const CancelAppointmentSchema = z.object({
  reason: z.string().min(1, 'Motivo é obrigatório').max(200, 'Motivo muito longo (máx 200 chars)'),
  cancelled_by: z.enum(['client', 'professional', 'admin']),
});

// Schema para query params de listagem
export const AppointmentQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  professional_id: z.string().uuid().optional(),
  status: AppointmentStatusEnum.optional(),
  service_id: z.string().uuid().optional(),
  client_id: z.string().uuid().optional(),
  start_date: z.string().date('Data inicial deve ser YYYY-MM-DD').optional(),
  end_date: z.string().date('Data final deve ser YYYY-MM-DD').optional(),
  sort_by: z.enum(['scheduled_at', 'created_at', 'status']).default('scheduled_at'),
  sort_order: z.enum(['asc', 'desc']).default('asc'),
});

// Schema para disponibilidade
export const AvailabilityQuerySchema = z.object({
  professional_id: z.string().uuid().optional(),
  service_id: z.string().uuid(),
  date: z.string().date('Data deve ser YYYY-MM-DD'),
  period: z.enum(['morning', 'afternoon', 'any']).default('any'),
});

// ============================================
// TYPES INFERIDOS
// ============================================

export type CreateAppointmentInput = z.infer<typeof CreateAppointmentSchema>;
export type UpdateAppointmentInput = z.infer<typeof UpdateAppointmentSchema>;
export type RescheduleAppointmentInput = z.infer<typeof RescheduleAppointmentSchema>;
export type CancelAppointmentInput = z.infer<typeof CancelAppointmentSchema>;
export type AppointmentQueryInput = z.infer<typeof AppointmentQuerySchema>;
export type AvailabilityQueryInput = z.infer<typeof AvailabilityQuerySchema>;

// ============================================
// VALIDAÇÕES DE NEGÓCIO (Business Logic Validators)
// ============================================

/**
 * Valida se o horário está dentro do horário de funcionamento
 * Seg-Sex: 09:00-19:00 | Sáb: 09:00-16:00 | Dom: Fechado
 */
export function validateBusinessHours(
  scheduledAt: string,
  durationMin: number,
  openingHours: Record<string, { open: string; close: string; closed: boolean }>
): { valid: boolean; error?: string } {
  const date = new Date(scheduledAt);
  const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const dayName = dayNames[date.getDay()];

  const hours = openingHours[dayName];
  if (!hours || hours.closed) {
    return { valid: false, error: `Salão fechado aos ${getDayNamePt(dayName)}` };
  }

  const [openHour, openMin] = hours.open.split(':').map(Number);
  const [closeHour, closeMin] = hours.close.split(':').map(Number);

  const appointmentStart = date.getHours() * 60 + date.getMinutes();
  const appointmentEnd = appointmentStart + durationMin;
  const businessOpen = openHour * 60 + openMin;
  const businessClose = closeHour * 60 + closeMin;

  if (appointmentStart < businessOpen || appointmentEnd > businessClose) {
    return {
      valid: false,
      error: `Horário fora do expediente (${hours.open} - ${hours.close})`
    };
  }

  return { valid: true };
}

/**
 * Valida conflitos de agendamento para um profissional
 */
export function validateNoConflict(
  professionalId: string,
  scheduledAt: string,
  endsAt: string,
  existingAppointments: Array<{ scheduled_at: string; ends_at: string }>,
  excludeId?: string
): { valid: boolean; error?: string; conflictingAppointment?: any } {
  const newStart = new Date(scheduledAt).getTime();
  const newEnd = new Date(endsAt).getTime();

  for (const apt of existingAppointments) {
    if (excludeId && apt.id === excludeId) continue;

    const existingStart = new Date(apt.scheduled_at).getTime();
    const existingEnd = new Date(apt.ends_at).getTime();

    // Verifica sobreposição: newStart < existingEnd AND newEnd > existingStart
    if (newStart < existingEnd && newEnd > existingStart) {
      return {
        valid: false,
        error: 'Conflito de horário com outro agendamento',
        conflictingAppointment: apt
      };
    }
  }

  return { valid: true };
}

/**
 * Valida se a data não é no passado
 */
export function validateFutureDate(scheduledAt: string, bufferMinutes = 0): { valid: boolean; error?: string } {
  const now = new Date();
  now.setMinutes(now.getMinutes() + bufferMinutes);
  const appointmentTime = new Date(scheduledAt).getTime();

  if (appointmentTime < now.getTime()) {
    return { valid: false, error: 'Não é possível agendar para data/hora passada' };
  }

  return { valid: true };
}

// ============================================
// HELPERS
// ============================================

function getDayNamePt(day: string): string {
  const names: Record<string, string> = {
    sunday: 'domingos',
    monday: 'segundas-feiras',
    tuesday: 'terças-feiras',
    wednesday: 'quartas-feiras',
    thursday: 'quintas-feiras',
    friday: 'sextas-feiras',
    saturday: 'sábados',
  };
  return names[day] || day;
}

// ============================================
// COMPOSITE VALIDATOR (para uso no Worker)
// ============================================

export const AppointmentBusinessValidator = {
  validateCreate: (
    input: CreateAppointmentInput,
    context: {
      serviceDuration: number;
      openingHours: Record<string, { open: string; close: string; closed: boolean }>;
      existingAppointments: Array<{ id?: string; scheduled_at: string; ends_at: string }>;
    }
  ): { valid: boolean; errors: string[] } => {
    const errors: string[] = [];

    // Valida horário comercial
    const businessHours = validateBusinessHours(
      input.scheduled_at,
      context.serviceDuration,
      context.openingHours
    );
    if (!businessHours.valid) errors.push(businessHours.error!);

    // Valida futuro
    const future = validateFutureDate(input.scheduled_at, 15); // 15 min buffer
    if (!future.valid) errors.push(future.error!);

    // Valida conflitos
    const endTime = new Date(new Date(input.scheduled_at).getTime() + context.serviceDuration * 60000).toISOString();
    const conflict = validateNoConflict(
      input.professional_id,
      input.scheduled_at,
      endTime,
      context.existingAppointments
    );
    if (!conflict.valid) errors.push(conflict.error!);

    return { valid: errors.length === 0, errors };
  },

  validateReschedule: (
    input: RescheduleAppointmentInput,
    context: {
      serviceDuration: number;
      openingHours: Record<string, { open: string; close: string; closed: boolean }>;
      existingAppointments: Array<{ id?: string; scheduled_at: string; ends_at: string }>;
      currentAppointmentId: string;
    }
  ): { valid: boolean; errors: string[] } => {
    const errors: string[] = [];

    const businessHours = validateBusinessHours(
      input.new_scheduled_at,
      context.serviceDuration,
      context.openingHours
    );
    if (!businessHours.valid) errors.push(businessHours.error!);

    const future = validateFutureDate(input.new_scheduled_at, 15);
    if (!future.valid) errors.push(future.error!);

    const endTime = new Date(new Date(input.new_scheduled_at).getTime() + context.serviceDuration * 60000).toISOString();
    const conflict = validateNoConflict(
      '', // professional_id será passado no contexto real
      input.new_scheduled_at,
      endTime,
      context.existingAppointments,
      context.currentAppointmentId
    );
    if (!conflict.valid) errors.push(conflict.error!);

    return { valid: errors.length === 0, errors };
  },
};