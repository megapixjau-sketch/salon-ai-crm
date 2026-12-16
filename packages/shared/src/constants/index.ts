/**
 * Constantes compartilhadas da aplicação
 */

// ============================================
// CONFIGURAÇÕES DO SALÃO (Padrões)
// ============================================

export const DEFAULT_SALON_SETTINGS = {
  salon_name: 'Salon Beauty',
  salon_address: '',
  salon_phone: '',
  salon_email: '',
  timezone: 'America/Sao_Paulo',
  opening_hours: {
    monday:    { open: '09:00', close: '19:00', closed: false },
    tuesday:   { open: '09:00', close: '19:00', closed: false },
    wednesday: { open: '09:00', close: '19:00', closed: false },
    thursday:  { open: '09:00', close: '19:00', closed: false },
    friday:    { open: '09:00', close: '19:00', closed: false },
    saturday:  { open: '09:00', close: '16:00', closed: false },
    sunday:    { open: '09:00', close: '16:00', closed: true },
  },
  logo_url: '',
  pix_key: '',
  reminder_24h_enabled: true,
  reminder_2h_enabled: true,
  reminder_manutencao_enabled: true,
  reminder_aniversario_enabled: true,
  reminder_reativacao_enabled: true,
  reminder_24h_template: `Oi {{nome}}! Lembrando do seu agendamento de {{servico}} amanhã às {{hora}} com {{profissional}}. Responda 1 para confirmar ou 2 para reagendar. 💅`,
  reminder_2h_template: `Oi {{nome}}! Seu horário de {{servico}} é daqui a 2h ({{hora}}) com {{profissional}}. Te esperamos! ✨`,
  reminder_manutencao_template: `Oi {{nome}}! Já faz {{dias}} dias desde seu {{servico_anterior}}. Que tal agendar a manutenção? Responda aqui ou acesse nosso link! 😊`,
  reminder_aniversario_template: `Parabéns {{nome}}! 🎉 Feliz aniversário! Seu presente: 20% OFF no próximo atendimento. Agende este mês e use o cupom ANIVERSARIO20. 🎁`,
  reminder_reativacao_template: `Oi {{nome}}! Sentimos sua falta! Faz {{dias_sem_vir}} dias que não nos visita. Volta pra gente? Temos horários livres esta semana! 💕`,
};

// ============================================
// CORES PADRÃO PARA CALENDÁRIO
// ============================================

export const PROFESSIONAL_COLORS = [
  '#8B5CF6', // Roxo
  '#EC4899', // Rosa
  '#10B981', // Verde
  '#F59E0B', // Âmbar
  '#3B82F6', // Azul
  '#EF4444', // Vermelho
  '#8B5CF6', // Roxo (repetição para 6+ profissionais)
  '#EC4899', // Rosa
];

export const SERVICE_CATEGORY_COLORS: Record<string, string> = {
  manicure: '#8B5CF6',
  pedicure: '#EC4899',
  alongamento: '#F59E0B',
  design: '#10B981',
  outro: '#6B7280',
};

// ============================================
// STATUS CONFIG
// ============================================

export const APPOINTMENT_STATUS_CONFIG = {
  pending:     { label: 'Pendente',    color: '#F59E0B', bg: '#FEF3C7', icon: '⏳' },
  confirmed:   { label: 'Confirmado',  color: '#10B981', bg: '#D1FAE5', icon: '✅' },
  cancelled:   { label: 'Cancelado',   color: '#EF4444', bg: '#FEE2E2', icon: '❌' },
  completed:   { label: 'Concluído',   color: '#6B7280', bg: '#F3F4F6', icon: '✨' },
  no_show:     { label: 'Não compareceu', color: '#DC2626', bg: '#FEF2F2', icon: '🚫' },
} as const;

export const APPOINTMENT_STATUS_ORDER: Array<keyof typeof APPOINTMENT_STATUS_CONFIG> = [
  'pending', 'confirmed', 'completed', 'cancelled', 'no_show'
];

// ============================================
// TEMPLATES WHATSAPP (para aprovação no Meta)
// ============================================

export const WHATSAPP_TEMPLATES = {
  REMINDER_24H: {
    name: 'lembrete_24h',
    language: 'pt_BR',
    category: 'UTILITY',
    components: [
      { type: 'HEADER', format: 'TEXT', text: '⏰ Lembrete de Agendamento' },
      { type: 'BODY', text: 'Oi {{1}}! Lembrando do seu agendamento de {{2}} amanhã às {{3}} com {{4}}. Responda 1 para confirmar ou 2 para reagendar.' },
      { type: 'FOOTER', text: 'Salon Beauty • Responda STOP para não receber mais lembretes' },
    ],
  },
  REMINDER_2H: {
    name: 'lembrete_2h',
    language: 'pt_BR',
    category: 'UTILITY',
    components: [
      { type: 'HEADER', format: 'TEXT', text: '⏰ Seu horário se aproxima' },
      { type: 'BODY', text: 'Oi {{1}}! Seu horário de {{2}} é daqui a 2h ({{3}}) com {{4}}. Te esperamos!' },
      { type: 'FOOTER', text: 'Salon Beauty' },
    ],
  },
  CONFIRMATION: {
    name: 'confirmacao_agendamento',
    language: 'pt_BR',
    category: 'UTILITY',
    components: [
      { type: 'HEADER', format: 'TEXT', text: '✅ Agendamento Confirmado' },
      { type: 'BODY', text: 'Oi {{1}}! Seu agendamento de {{2}} foi confirmado para {{3}} às {{4}} com {{5}}. Qualquer coisa, é só chamar!' },
      { type: 'FOOTER', text: 'Salon Beauty' },
    ],
  },
  CANCELLATION: {
    name: 'cancelamento_agendamento',
    language: 'pt_BR',
    category: 'UTILITY',
    components: [
      { type: 'HEADER', format: 'TEXT', text: '❌ Agendamento Cancelado' },
      { type: 'BODY', text: 'Oi {{1}}! Seu agendamento de {{2}} para {{3}} foi cancelado. Para remarcar, é só responder esta mensagem.' },
      { type: 'FOOTER', text: 'Salon Beauty' },
    ],
  },
  MANUTENCAO: {
    name: 'alerta_manutencao',
    language: 'pt_BR',
    category: 'MARKETING',
    components: [
      { type: 'HEADER', format: 'TEXT', text: '💅 Hora da Manutenção' },
      { type: 'BODY', text: 'Oi {{1}}! Já faz {{2}} dias desde seu {{3}}. Que tal agendar a manutenção? Responda aqui ou acesse nosso link!' },
      { type: 'FOOTER', text: 'Salon Beauty • Responda STOP para sair' },
    ],
  },
  ANIVERSARIO: {
    name: 'parabens_aniversario',
    language: 'pt_BR',
    category: 'MARKETING',
    components: [
      { type: 'HEADER', format: 'TEXT', text: '🎉 Feliz Aniversário!' },
      { type: 'BODY', text: 'Parabéns {{1}}! 🎂 Seu presente: 20% OFF no próximo atendimento. Agende este mês e use o cupom ANIVERSARIO20.' },
      { type: 'FOOTER', text: 'Salon Beauty • Válido até fim do mês' },
    ],
  },
  REATIVACAO: {
    name: 'reativacao_cliente',
    language: 'pt_BR',
    category: 'MARKETING',
    components: [
      { type: 'HEADER', format: 'TEXT', text: '💕 Sentimos sua falta' },
      { type: 'BODY', text: 'Oi {{1}}! Faz {{2}} dias que não nos visita. Volta pra gente? Temos horários livres esta semana!' },
      { type: 'FOOTER', text: 'Salon Beauty • Responda STOP para sair' },
    ],
  },
};

// ============================================
// IA CONFIG
// ============================================

export const AI_CONFIG = {
  model: 'gpt-4o-mini',
  temperature: 0.3,
  max_tokens: 500,
  system_prompt_version: '1.0',
};

// ============================================
// PAGINAÇÃO
// ============================================

export const PAGINATION_DEFAULTS = {
  default_limit: 20,
  max_limit: 100,
};

// ============================================
// CACHE TTL (segundos)
// ============================================

export const CACHE_TTL = {
  settings: 300,           // 5 min
  services: 600,           // 10 min
  professionals: 600,      // 10 min
  availability: 60,        // 1 min (muda rápido)
  dashboard_stats: 60,     // 1 min
  client_stats: 300,       // 5 min
};

// ============================================
// REGEX PATTERNS
// ============================================

export const REGEX_PATTERNS = {
  uuid: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  e164_br: /^\+55\d{10,11}$/,
  hex_color: /^#[0-9A-Fa-f]{6}$/,
  iso_datetime: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?([+-]\d{2}:?\d{2}|Z)$/,
  iso_date: /^\d{4}-\d{2}-\d{2}$/,
  time_24h: /^([01]\d|2[0-3]):([0-5]\d)$/,
};

// ============================================
// ERROR CODES
// ============================================

export const ERROR_CODES = {
  // Auth
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  TOKEN_INVALID: 'TOKEN_INVALID',

  // Validation
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  INVALID_INPUT: 'INVALID_INPUT',
  MISSING_REQUIRED_FIELD: 'MISSING_REQUIRED_FIELD',

  // Resources
  NOT_FOUND: 'NOT_FOUND',
  ALREADY_EXISTS: 'ALREADY_EXISTS',
  CONFLICT: 'CONFLICT',

  // Business Logic
  OUTSIDE_BUSINESS_HOURS: 'OUTSIDE_BUSINESS_HOURS',
  SLOT_UNAVAILABLE: 'SLOT_UNAVAILABLE',
  PAST_DATE: 'PAST_DATE',
  MAX_APPOINTMENTS_REACHED: 'MAX_APPOINTMENTS_REACHED',

  // External
  WHATSAPP_API_ERROR: 'WHATSAPP_API_ERROR',
  AI_API_ERROR: 'AI_API_ERROR',
  DATABASE_ERROR: 'DATABASE_ERROR',

  // Generic
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
} as const;

// ============================================
// HTTP STATUS MAP
// ============================================

export const ERROR_STATUS_MAP: Record<string, number> = {
  [ERROR_CODES.UNAUTHORIZED]: 401,
  [ERROR_CODES.FORBIDDEN]: 403,
  [ERROR_CODES.TOKEN_EXPIRED]: 401,
  [ERROR_CODES.TOKEN_INVALID]: 401,
  [ERROR_CODES.VALIDATION_ERROR]: 400,
  [ERROR_CODES.INVALID_INPUT]: 400,
  [ERROR_CODES.MISSING_REQUIRED_FIELD]: 400,
  [ERROR_CODES.NOT_FOUND]: 404,
  [ERROR_CODES.ALREADY_EXISTS]: 409,
  [ERROR_CODES.CONFLICT]: 409,
  [ERROR_CODES.OUTSIDE_BUSINESS_HOURS]: 400,
  [ERROR_CODES.SLOT_UNAVAILABLE]: 409,
  [ERROR_CODES.PAST_DATE]: 400,
  [ERROR_CODES.MAX_APPOINTMENTS_REACHED]: 400,
  [ERROR_CODES.WHATSAPP_API_ERROR]: 502,
  [ERROR_CODES.AI_API_ERROR]: 502,
  [ERROR_CODES.DATABASE_ERROR]: 500,
  [ERROR_CODES.INTERNAL_ERROR]: 500,
  [ERROR_CODES.SERVICE_UNAVAILABLE]: 503,
};