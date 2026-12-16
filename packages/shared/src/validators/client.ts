/**
 * Validadores Zod para Clientes
 */

import { z } from 'zod';
import type { UserRole } from '../types/database';

// ============================================
// PHONE VALIDATION (E.164 Brazilian)
// ============================================

/**
 * Valida e normaliza telefone brasileiro para E.164
 * Aceita: (11) 99999-9999 | 11999999999 | +5511999999999 | 5511999999999
 * Retorna: +5511999999999
 */
export const phoneSchema = z.string()
  .min(1, 'Telefone é obrigatório')
  .transform((val) => {
    // Remove tudo que não é dígito
    const digits = val.replace(/\D/g, '');

    // Se já tem código do país (55)
    if (digits.startsWith('55')) {
      return `+${digits}`;
    }

    // Se tem DDD + número (10 ou 11 dígitos)
    if (digits.length === 10 || digits.length === 11) {
      return `+55${digits}`;
    }

    // Se já começa com +
    if (val.startsWith('+')) {
      return val;
    }

    throw new Error('Formato de telefone inválido');
  })
  .pipe(
    z.string().regex(
      /^\+55\d{10,11}$/,
      'Telefone deve estar no formato brasileiro válido: +5511999999999'
    )
  );

// ============================================
// EMAIL VALIDATION
// ============================================

export const emailSchema = z.string()
  .email('E-mail inválido')
  .max(254, 'E-mail muito longo')
  .toLowerCase()
  .optional()
  .nullable()
  .transform((val) => val === '' ? null : val);

// ============================================
// DATE VALIDATION
// ============================================

export const birthDateSchema = z.string()
  .date('Data deve ser YYYY-MM-DD')
  .refine(
    (date) => {
      const birth = new Date(date);
      const today = new Date();
      const age = today.getFullYear() - birth.getFullYear();
      const monthDiff = today.getMonth() - birth.getMonth();
      const dayDiff = today.getDate() - birth.getDate();
      const actualAge = monthDiff < 0 || (monthDiff === 0 && dayDiff < 0) ? age - 1 : age;
      return actualAge >= 12 && actualAge <= 120;
    },
    'Idade deve ser entre 12 e 120 anos'
  )
  .optional()
  .nullable()
  .transform((val) => val === '' ? null : val);

// ============================================
// SCHEMAS
// ============================================

export const CreateClientSchema = z.object({
  name: z.string()
    .min(2, 'Nome deve ter pelo menos 2 caracteres')
    .max(100, 'Nome muito longo')
    .transform((val) => val.trim()),
  phone: phoneSchema,
  email: emailSchema,
  birth_date: birthDateSchema,
  notes: z.string().max(1000).optional().nullable(),
  allergies: z.string().max(500).optional().nullable(),
  preferred_professional_id: z.string().uuid('ID do profissional deve ser UUID válido').optional().nullable(),
});

export const UpdateClientSchema = z.object({
  name: z.string().min(2).max(100).transform((val) => val.trim()).optional(),
  phone: phoneSchema.optional(),
  email: emailSchema,
  birth_date: birthDateSchema,
  notes: z.string().max(1000).optional().nullable(),
  allergies: z.string().max(500).optional().nullable(),
  preferred_professional_id: z.string().uuid().optional().nullable(),
  active: z.boolean().optional(),
}).refine(
  (data) => Object.keys(data).length > 0,
  { message: 'Pelo menos um campo deve ser informado para atualização' }
);

export const ClientQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().max(100).optional(),
  status: z.enum(['active', 'inactive', 'birthday', 'inactive_45d']).optional(),
  professional_id: z.string().uuid().optional(),
  sort_by: z.enum(['name', 'created_at', 'last_visit_at', 'total_spent_cents']).default('name'),
  sort_order: z.enum(['asc', 'desc']).default('asc'),
});

// ============================================
// TYPES INFERIDOS
// ============================================

export type CreateClientInput = z.infer<typeof CreateClientSchema>;
export type UpdateClientInput = z.infer<typeof UpdateClientSchema>;
export type ClientQueryInput = z.infer<typeof ClientQuerySchema>;

// ============================================
// HELPERS
// ============================================

/**
 * Formata telefone para exibição: (11) 99999-9999
 */
export function formatPhoneDisplay(phoneE164: string): string {
  // +5511999999999 -> (11) 99999-9999
  const match = phoneE164.match(/^\+55(\d{2})(\d{4,5})(\d{4})$/);
  if (!match) return phoneE164;
  const [, ddd, part1, part2] = match;
  return `(${ddd}) ${part1}-${part2}`;
}

/**
 * Extrai DDD do telefone E.164
 */
export function getPhoneDDD(phoneE164: string): string | null {
  const match = phoneE164.match(/^\+55(\d{2})/);
  return match ? match[1] : null;
}

/**
 * Verifica se é celular (9 dígitos após DDD)
 */
export function isMobilePhone(phoneE164: string): boolean {
  const match = phoneE164.match(/^\+55\d{2}9\d{8}$/);
  return !!match;
}

/**
 * Normaliza telefone para E.164 (função utilitária pura)
 */
export function normalizePhoneToE164(phone: string): string {
  const digits = phone.replace(/\D/g, '');

  if (digits.startsWith('55')) {
    return `+${digits}`;
  }

  if (digits.length === 10 || digits.length === 11) {
    return `+55${digits}`;
  }

  if (phone.startsWith('+')) {
    return phone;
  }

  throw new Error('Formato de telefone inválido');
}