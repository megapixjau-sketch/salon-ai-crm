/**
 * Validadores Zod para Serviços
 */

import { z } from 'zod';

// ============================================
// SCHEMAS
// ============================================

export const ServiceCategoryEnum = z.enum([
  'manicure',
  'pedicure',
  'alongamento',
  'design',
  'outro'
]);

export const CreateServiceSchema = z.object({
  name: z.string()
    .min(2, 'Nome deve ter pelo menos 2 caracteres')
    .max(100, 'Nome muito longo')
    .transform((val) => val.trim()),
  description: z.string().max(500).optional().nullable(),
  duration_min: z.number()
    .int('Duração deve ser número inteiro')
    .positive('Duração deve ser positiva')
    .max(480, 'Duração máxima 8 horas (480 min)'),
  price_cents: z.number()
    .int('Preço deve ser em centavos (inteiro)')
    .positive('Preço deve ser positivo')
    .max(500000, 'Preço máximo R$ 5.000,00'),
  category: ServiceCategoryEnum.default('outro'),
  professional_ids: z.array(z.string().uuid('ID do profissional deve ser UUID válido')).default([]),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Cor deve ser hexadecimal (ex: #8B5CF6)').optional(),
});

export const UpdateServiceSchema = z.object({
  name: z.string().min(2).max(100).transform((val) => val.trim()).optional(),
  description: z.string().max(500).optional().nullable(),
  duration_min: z.number().int().positive().max(480).optional(),
  price_cents: z.number().int().positive().max(500000).optional(),
  category: ServiceCategoryEnum.optional(),
  professional_ids: z.array(z.string().uuid()).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  active: z.boolean().optional(),
}).refine(
  (data) => Object.keys(data).length > 0,
  { message: 'Pelo menos um campo deve ser informado para atualização' }
);

export const ServiceQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(50),
  category: ServiceCategoryEnum.optional(),
  active: z.coerce.boolean().optional(),
  professional_id: z.string().uuid().optional(),
  sort_by: z.enum(['name', 'price_cents', 'duration_min', 'created_at']).default('name'),
  sort_order: z.enum(['asc', 'desc']).default('asc'),
});

// ============================================
// TYPES INFERIDOS
// ============================================

export type CreateServiceInput = z.infer<typeof CreateServiceSchema>;
export type UpdateServiceInput = z.infer<typeof UpdateServiceSchema>;
export type ServiceQueryInput = z.infer<typeof ServiceQuerySchema>;

// ============================================
// HELPERS
// ============================================

/**
 * Formata preço de centavos para exibição: 8000 -> "R$ 80,00"
 */
export function formatPriceCents(cents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(cents / 100);
}

/**
 * Converte preço string para centavos: "80,00" -> 8000
 */
export function parsePriceToCents(priceStr: string): number {
  const cleaned = priceStr.replace(/[^\d,.-]/g, '').replace(',', '.');
  const value = parseFloat(cleaned);
  if (isNaN(value)) throw new Error('Preço inválido');
  return Math.round(value * 100);
}

/**
 * Formata duração para exibição: 120 -> "2h" | 90 -> "1h30" | 60 -> "1h" | 30 -> "30min"
 */
export function formatDuration(minutes: number): string {
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hours}h${mins.toString().padStart(2, '0')}` : `${hours}h`;
  }
  return `${minutes}min`;
}

/**
 * Gera cor padrão baseada na categoria
 */
export function getDefaultColorForCategory(category: string): string {
  const colors: Record<string, string> = {
    manicure: '#8B5CF6',      // Roxo
    pedicure: '#EC4899',      // Rosa
    alongamento: '#F59E0B',   // Âmbar
    design: '#10B981',        // Verde
    outro: '#6B7280',         // Cinza
  };
  return colors[category] || colors.outro;
}

/**
 * Valida se profissional pode realizar o serviço
 */
export function professionalCanPerformService(
  professionalIds: string[],
  professionalId: string
): boolean {
  return professionalIds.length === 0 || professionalIds.includes(professionalId);
}