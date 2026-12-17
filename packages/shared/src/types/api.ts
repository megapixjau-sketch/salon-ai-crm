/**
 * Tipos de API - Request/Response contracts
 * Compartilhados entre Worker e Dashboard
 */

import type {
  Appointment,
  AppointmentStatus,
  AppointmentWithDetails,
  Client,
  ClientWithStats,
  Professional,
  ProfessionalWithStats,
  Service,
  Transaction,
  DashboardStats,
  PaginationParams,
  PaginatedResponse,
  DateRangeParams,
  AppointmentFilters,
  ClientFilters,
  FinanceFilters,
  RevenueReport,
  OccupancyReport,
  ClientReport,
  CommissionReport,
  CalendarSlot,
  WeekViewData,
  DayViewData,
} from './database';

export type {
  Appointment,
  AppointmentStatus,
  AppointmentWithDetails,
  Client,
  ClientWithStats,
  Professional,
  ProfessionalWithStats,
  Service,
  Transaction,
  DashboardStats,
  PaginationParams,
  PaginatedResponse,
  DateRangeParams,
  AppointmentFilters,
  ClientFilters,
  FinanceFilters,
  RevenueReport,
  OccupancyReport,
  ClientReport,
  CommissionReport,
  WeekViewData,
  DayViewData,
  CalendarSlot,
} from './database';

// ============================================
// API RESPONSE WRAPPERS
// ============================================

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: ApiError;
  meta?: ResponseMeta;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, any>;
  status_code: number;
}

export interface ResponseMeta {
  timestamp: string;
  request_id: string;
  version: string;
}

// ============================================
// AUTH TYPES
// ============================================

export interface AuthUser {
  id: string;
  role: 'admin' | 'professional';
  professional_id: string;
  name: string;
  email?: string;
}

export interface LoginRequest {
  email: string;
  // Para magic link, só email. Para password (se implementar):
  // password?: string;
}

export interface MagicLinkRequest {
  email: string;
  redirect_url?: string;
}

export interface TokenPayload {
  sub: string; // user id
  role: 'admin' | 'professional';
  professional_id: string;
  iat: number;
  exp: number;
}

// ============================================
// APPOINTMENT API
// ============================================

export interface CreateAppointmentRequest {
  client_id: string;
  professional_id: string;
  service_id: string;
  scheduled_at: string; // ISO datetime
  notes?: string;
  source?: 'manual' | 'web'; // 'whatsapp' é setado pelo sistema
}

export interface UpdateAppointmentRequest {
  professional_id?: string;
  service_id?: string;
  scheduled_at?: string;
  status?: AppointmentStatus;
  notes?: string;
}

export interface RescheduleAppointmentRequest {
  new_scheduled_at: string;
  reason?: string;
}

export interface CancelAppointmentRequest {
  reason: string;
  cancelled_by: 'client' | 'professional' | 'admin';
}

export interface AppointmentResponse {
  appointment: AppointmentWithDetails;
}

export interface AppointmentsListResponse extends PaginatedResponse<AppointmentWithDetails> {}

// Query params para listagem
export interface AppointmentsQueryParams extends PaginationParams {
  professional_id?: string;
  status?: AppointmentStatus;
  service_id?: string;
  client_id?: string;
  start_date?: string;
  end_date?: string;
}

// ============================================
// CLIENT API
// ============================================

export interface CreateClientRequest {
  name: string;
  phone: string; // E.164
  email?: string;
  birth_date?: string; // YYYY-MM-DD
  notes?: string;
  allergies?: string;
  preferred_professional_id?: string;
}

export interface UpdateClientRequest {
  name?: string;
  phone?: string;
  email?: string;
  birth_date?: string;
  notes?: string;
  allergies?: string;
  preferred_professional_id?: string;
  active?: boolean;
}

export interface ClientResponse {
  client: ClientWithStats;
}

export interface ClientsListResponse extends PaginatedResponse<ClientWithStats> {}

export interface ClientsQueryParams extends PaginationParams {
  search?: string;
  status?: 'active' | 'inactive' | 'birthday' | 'inactive_45d';
  professional_id?: string;
}

// ============================================
// SERVICE API
// ============================================

export interface CreateServiceRequest {
  name: string;
  description?: string;
  duration_min: number;
  price_cents: number;
  category: 'manicure' | 'pedicure' | 'alongamento' | 'design' | 'outro';
  professional_ids: string[]; // Array de IDs
  color?: string;
}

export interface UpdateServiceRequest {
  name?: string;
  description?: string;
  duration_min?: number;
  price_cents?: number;
  category?: 'manicure' | 'pedicure' | 'alongamento' | 'design' | 'outro';
  professional_ids?: string[];
  color?: string;
  active?: boolean;
}

export interface ServiceResponse {
  service: Service;
}

export interface ServicesListResponse {
  data: Service[];
}

// ============================================
// PROFESSIONAL API
// ============================================

export interface CreateProfessionalRequest {
  name: string;
  role: 'admin' | 'professional';
  commission_pct: number;
  color: string;
  email?: string;
  avatar_url?: string;
}

export interface UpdateProfessionalRequest {
  name?: string;
  role?: 'admin' | 'professional';
  commission_pct?: number;
  color?: string;
  email?: string;
  avatar_url?: string;
  active?: boolean;
}

export interface ProfessionalResponse {
  professional: ProfessionalWithStats;
}

export interface ProfessionalsListResponse {
  data: ProfessionalWithStats[];
}

// ============================================
// FINANCE API
// ============================================

export interface CreateTransactionRequest {
  appointment_id?: string;
  client_id?: string;
  professional_id?: string;
  type: 'revenue' | 'expense' | 'commission_payout';
  amount_cents: number;
  description: string;
  category: 'service' | 'product' | 'rent' | 'supplies' | 'commission';
  payment_method?: 'pix' | 'cash' | 'card' | 'transfer';
  occurred_at: string; // ISO datetime
}

export interface UpdateTransactionRequest {
  amount_cents?: number;
  description?: string;
  category?: 'service' | 'product' | 'rent' | 'supplies' | 'commission';
  payment_method?: 'pix' | 'cash' | 'card' | 'transfer';
  status?: 'pending' | 'completed' | 'cancelled';
  occurred_at?: string;
}

export interface TransactionResponse {
  transaction: Transaction;
}

export interface TransactionsListResponse extends PaginatedResponse<Transaction> {}

export interface FinanceSummaryResponse {
  period: { start: string; end: string };
  revenue_cents: number;
  expenses_cents: number;
  profit_cents: number;
  commissions_pending_cents: number;
  commissions_paid_cents: number;
  by_category: Array<{ category: string; amount_cents: number; count: number }>;
  by_payment_method: Array<{ method: string; amount_cents: number; count: number }>;
}

// ============================================
// REPORTS API
// ============================================

export interface RevenueReportRequest extends DateRangeParams {
  professional_id?: string;
  service_id?: string;
}

export interface RevenueReportResponse {
  report: RevenueReport;
}

export interface OccupancyReportRequest extends DateRangeParams {
  professional_id?: string;
}

export interface OccupancyReportResponse {
  report: OccupancyReport;
}

export interface ClientReportRequest extends DateRangeParams {}

export interface ClientReportResponse {
  report: ClientReport;
}

export interface CommissionReportRequest extends DateRangeParams {
  professional_id: string;
}

export interface CommissionReportResponse {
  report: CommissionReport;
}

// ============================================
// CALENDAR API
// ============================================

export interface AvailabilityRequest {
  professional_id?: string;
  service_id: string;
  date: string; // YYYY-MM-DD
  period?: 'morning' | 'afternoon' | 'any';
}

export interface AvailabilityResponse {
  slots: Array<{
    start: string; // ISO datetime
    end: string;
    professional_id: string;
    professional_name: string;
  }>;
}

export interface WeekViewRequest {
  week_start: string; // Monday YYYY-MM-DD
  professional_ids?: string[];
}

export interface WeekViewResponse {
  data: WeekViewData;
}

export interface DayViewRequest {
  date: string; // YYYY-MM-DD
  professional_ids?: string[];
}

export interface DayViewResponse {
  data: DayViewData;
}

// ============================================
// AI / CHAT API
// ============================================

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system' | 'function';
  content: string;
  function_call?: {
    name: string;
    arguments: string;
  };
  function_result?: {
    name: string;
    result: string;
  };
}

export interface ChatRequest {
  messages: ChatMessage[];
  client_phone?: string; // Para contexto automático
  stream?: boolean;
}

export interface ChatResponse {
  message: string;
  function_calls?: Array<{
    name: string;
    arguments: Record<string, any>;
    result: any;
  }>;
  intent?: string;
  escalated?: boolean;
}

export interface AIConversationLog {
  id: string;
  client_name?: string;
  client_phone: string;
  last_message_at: string;
  message_count: number;
  status: 'active' | 'resolved' | 'escalated';
  last_intent?: string;
}

export interface AIConversationsListResponse extends PaginatedResponse<AIConversationLog> {}

export interface AIConversationDetailResponse {
  conversation: {
    client: Client;
    messages: Array<{
      id: string;
      direction: 'inbound' | 'outbound';
      content: string;
      ai_intent?: string;
      function_calls?: string;
      created_at: string;
    }>;
  };
}

// ============================================
// SETTINGS API
// ============================================

export interface SalonSettings {
  salon_name: string;
  salon_address: string;
  salon_phone: string;
  salon_email: string;
  timezone: string;
  opening_hours: Record<string, { open: string; close: string; closed: boolean }>;
  logo_url?: string;
  pix_key?: string;
  reminder_24h_enabled: boolean;
  reminder_2h_enabled: boolean;
  reminder_manutencao_enabled: boolean;
  reminder_aniversario_enabled: boolean;
  reminder_reativacao_enabled: boolean;
  reminder_24h_template: string;
  reminder_2h_template: string;
  reminder_manutencao_template: string;
  reminder_aniversario_template: string;
  reminder_reativacao_template: string;
}

export interface SettingsResponse {
  settings: SalonSettings;
}

export interface UpdateSettingsRequest {
  salon_name?: string;
  salon_address?: string;
  salon_phone?: string;
  salon_email?: string;
  timezone?: string;
  opening_hours?: Record<string, { open: string; close: string; closed: boolean }>;
  logo_url?: string;
  pix_key?: string;
  reminder_24h_enabled?: boolean;
  reminder_2h_enabled?: boolean;
  reminder_manutencao_enabled?: boolean;
  reminder_aniversario_enabled?: boolean;
  reminder_reativacao_enabled?: boolean;
  reminder_24h_template?: string;
  reminder_2h_template?: string;
  reminder_manutencao_template?: string;
  reminder_aniversario_template?: string;
  reminder_reativacao_template?: string;
}

// ============================================
// WHATSAPP API
// ============================================

export interface WhatsAppStatusResponse {
  connected: boolean;
  instance_name: string;
  phone_number?: string;
  qr_code?: string;
  last_connected_at?: string;
}

export interface SendWhatsAppRequest {
  number: string;
  text?: string;
  template_name?: string;
  template_params?: Record<string, string>;
}

export interface SendWhatsAppResponse {
  success: boolean;
  message_id?: string;
  error?: string;
}

// ============================================
// DASHBOARD API
// ============================================

export interface DashboardStatsResponse {
  stats: DashboardStats;
  upcoming_appointments: AppointmentWithDetails[];
  alerts: Array<{
    type: 'warning' | 'info' | 'success';
    message: string;
    action_url?: string;
    action_label?: string;
  }>;
  birthdays_today: ClientWithStats[];
}

// ============================================
// UTILITY TYPES
// ============================================

export type ApiEndpoint =
  | '/api/auth/login'
  | '/api/auth/magic-link'
  | '/api/auth/verify'
  | '/api/appointments'
  | '/api/appointments/:id'
  | '/api/appointments/:id/reschedule'
  | '/api/appointments/:id/cancel'
  | '/api/clients'
  | '/api/clients/:id'
  | '/api/services'
  | '/api/services/:id'
  | '/api/professionals'
  | '/api/professionals/:id'
  | '/api/transactions'
  | '/api/transactions/:id'
  | '/api/reports/revenue'
  | '/api/reports/occupancy'
  | '/api/reports/clients'
  | '/api/reports/commissions'
  | '/api/calendar/availability'
  | '/api/calendar/week'
  | '/api/calendar/day'
  | '/api/ai/chat'
  | '/api/ai/conversations'
  | '/api/ai/conversations/:id'
  | '/api/settings'
  | '/api/whatsapp/status'
  | '/api/whatsapp/send'
  | '/api/dashboard/stats';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

// Helper para extrair parâmetros de rota
export type RouteParams<T extends string> = T extends `${string}:${infer Param}/${infer Rest}`
  ? { [K in Param]: string } & RouteParams<Rest>
  : T extends `${string}:${infer Param}`
  ? { [K in Param]: string }
  : {};