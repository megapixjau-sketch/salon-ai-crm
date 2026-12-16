/**
 * Tipos de banco de dados - Schema types para D1/SQLite
 * Correspondem exatamente às tabelas definidas na especificação
 */

// ============================================
// ENUMS & CONSTANTS
// ============================================

export type UserRole = 'admin' | 'professional';
export type AppointmentStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'no_show';
export type AppointmentSource = 'whatsapp' | 'manual' | 'web';
export type PaymentMethod = 'pix' | 'cash' | 'card' | 'transfer';
export type TransactionType = 'revenue' | 'expense' | 'commission_payout';
export type TransactionCategory = 'service' | 'product' | 'rent' | 'supplies' | 'commission';
export type MessageDirection = 'inbound' | 'outbound';
export type MessageType = 'text' | 'audio' | 'image' | 'template';
export type ServiceCategory = 'manicure' | 'pedicure' | 'alongamento' | 'design' | 'outro';
export type ReminderType = '24h' | '2h' | 'manutencao' | 'aniversario' | 'reativacao';

// ============================================
// CORE ENTITY TYPES
// ============================================

export interface Professional {
  id: string;
  name: string;
  role: UserRole;
  commission_pct: number;
  active: 0 | 1;
  color: string; // Hex color para calendário
  avatar_url?: string;
  created_at: string;
  updated_at: string;
}

export interface Client {
  id: string;
  name: string;
  phone: string; // E.164 format: +5511999999999
  email?: string;
  birth_date?: string; // ISO date YYYY-MM-DD
  notes?: string;
  allergies?: string;
  preferred_professional_id?: string;
  total_visits: number;
  total_spent_cents: number;
  last_visit_at?: string;
  created_at: string;
  updated_at: string;
}

export interface Service {
  id: string;
  name: string;
  description?: string;
  duration_min: number;
  price_cents: number;
  category: ServiceCategory;
  active: 0 | 1;
  professional_ids: string; // JSON array de IDs
  color: string; // Hex color para calendário
  created_at: string;
  updated_at: string;
}

export interface Appointment {
  id: string;
  client_id: string;
  professional_id: string;
  service_id: string;
  scheduled_at: string; // ISO datetime
  ends_at: string; // ISO datetime
  status: AppointmentStatus;
  source: AppointmentSource;
  notes?: string;
  reminder_sent: 0 | 1; // Flag para lembrete 24h
  reminder_2h_sent: 0 | 1; // Flag para lembrete 2h
  created_at: string;
  updated_at: string;
}

export interface ServiceHistory {
  id: string;
  appointment_id?: string;
  client_id: string;
  professional_id: string;
  service_id: string;
  performed_at: string;
  price_charged_cents: number;
  payment_method: PaymentMethod;
  notes?: string;
  photos: string; // JSON array de URLs
  created_at: string;
}

export interface Transaction {
  id: string;
  appointment_id?: string;
  client_id?: string;
  professional_id?: string;
  type: TransactionType;
  amount_cents: number;
  description: string;
  category: TransactionCategory;
  payment_method?: PaymentMethod;
  status: 'pending' | 'completed' | 'cancelled';
  occurred_at: string;
  created_at: string;
}

export interface Setting {
  key: string;
  value: string;
  description?: string;
  updated_at: string;
}

export interface ConversationLog {
  id: string;
  client_id?: string;
  direction: MessageDirection;
  message_type: MessageType;
  content?: string;
  ai_intent?: string;
  ai_response?: string;
  function_calls?: string; // JSON
  created_at: string;
}

// ============================================
// JOIN / EXTENDED TYPES (para queries com relacionamentos)
// ============================================

export interface AppointmentWithDetails extends Appointment {
  client_name: string;
  client_phone: string;
  professional_name: string;
  professional_color: string;
  service_name: string;
  service_duration_min: number;
  service_price_cents: number;
  service_color: string;
}

export interface ClientWithStats extends Client {
  upcoming_appointments: number;
  past_appointments: number;
  favorite_service?: string;
  preferred_professional_name?: string;
}

export interface ProfessionalWithStats extends Professional {
  appointments_today: number;
  appointments_this_week: number;
  revenue_this_month_cents: number;
  commission_pending_cents: number;
}

export interface DashboardStats {
  appointments_today: number;
  confirmed_today: number;
  pending_today: number;
  revenue_today_cents: number;
  clients_total: number;
  birthdays_today: number;
  unconfirmed_reminders: number;
}

// ============================================
// API REQUEST/RESPONSE TYPES
// ============================================

export interface PaginationParams {
  page: number;
  limit: number;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
  };
}

export interface DateRangeParams {
  start_date: string; // ISO date
  end_date: string;   // ISO date
}

export interface AppointmentFilters extends PaginationParams, DateRangeParams {
  professional_id?: string;
  status?: AppointmentStatus;
  service_id?: string;
  client_id?: string;
}

export interface ClientFilters extends PaginationParams {
  search?: string;
  status?: 'active' | 'inactive' | 'birthday' | 'inactive_45d';
  professional_id?: string;
}

export interface FinanceFilters extends PaginationParams, DateRangeParams {
  type?: TransactionType;
  category?: TransactionCategory;
  professional_id?: string;
  payment_method?: PaymentMethod;
}

// ============================================
// WHATSAPP / EVOLUTION API TYPES
// ============================================

export interface WhatsAppMessage {
  from: string;
  to: string;
  body?: string;
  caption?: string;
  mediaUrl?: string;
  mimeType?: string;
  messageId: string;
  timestamp: number;
  type: 'text' | 'image' | 'audio' | 'video' | 'document' | 'sticker';
}

export interface EvolutionWebhookPayload {
  event: 'messages.upsert' | 'messages.update' | 'connection.update' | 'qr.updated';
  instance: string;
  data: any;
  destination?: string;
  date_time: string;
  sender?: string;
  server_url?: string;
  apikey?: string;
}

export interface SendMessageRequest {
  number: string;
  text?: string;
  mediaMessage?: {
    mediatype: 'image' | 'video' | 'document' | 'audio';
    media: string; // base64 ou URL
    caption?: string;
    fileName?: string;
  };
  templateMessage?: {
    name: string;
    languageCode: string;
    components: Array<{
      type: 'header' | 'body' | 'button';
      parameters: Array<{ type: 'text' | 'currency' | 'date_time'; text?: string }>;
    }>;
  };
}

// ============================================
// AI AGENT TYPES
// ============================================

export interface AIFunctionCall {
  name: string;
  arguments: Record<string, any>;
  call_id: string;
}

export interface AIFunctionResult {
  call_id: string;
  name: string;
  result: any;
  error?: string;
}

export interface AIContext {
  client?: Client;
  upcoming_appointments?: AppointmentWithDetails[];
  current_time: string; // ISO datetime no timezone do salão
  salon_settings: Record<string, string>;
}

export interface AIFunction {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, any>;
    required: string[];
  };
  handler: (args: any, context: AIContext) => Promise<any>;
}

// ============================================
// CALENDAR TYPES
// ============================================

export interface CalendarSlot {
  start: string; // ISO datetime
  end: string;   // ISO datetime
  professional_id: string;
  available: boolean;
  appointment_id?: string;
}

export interface WeekViewData {
  week_start: string; // Monday ISO date
  week_end: string;   // Sunday ISO date
  professionals: Professional[];
  appointments: AppointmentWithDetails[];
  slots: CalendarSlot[][];
}

export interface DayViewData {
  date: string; // ISO date
  professionals: Professional[];
  appointments: AppointmentWithDetails[];
  slots: CalendarSlot[];
}

// ============================================
// REPORT TYPES
// ============================================

export interface RevenueReport {
  period: { start: string; end: string };
  total_revenue_cents: number;
  total_appointments: number;
  average_ticket_cents: number;
  by_service: Array<{ service_id: string; service_name: string; count: number; revenue_cents: number }>;
  by_professional: Array<{ professional_id: string; professional_name: string; count: number; revenue_cents: number }>;
  by_payment_method: Array<{ method: PaymentMethod; count: number; revenue_cents: number }>;
  daily: Array<{ date: string; revenue_cents: number; appointments: number }>;
}

export interface OccupancyReport {
  period: { start: string; end: string };
  total_slots: number;
  filled_slots: number;
  occupancy_rate: number;
  by_professional: Array<{ professional_id: string; professional_name: string; total_slots: number; filled_slots: number; rate: number }>;
  by_day_of_week: Array<{ day: number; day_name: string; rate: number }>;
  by_hour: Array<{ hour: number; rate: number }>;
}

export interface ClientReport {
  period: { start: string; end: string };
  new_clients: number;
  active_clients: number;
  inactive_clients: number;
  reactivated_clients: number;
  ltv_average_cents: number;
  ticket_average_cents: number;
  top_clients: Array<{ client_id: string; name: string; visits: number; spent_cents: number }>;
  by_acquisition_channel: Array<{ channel: string; count: number }>;
}

export interface CommissionReport {
  period: { start: string; end: string };
  professional_id: string;
  professional_name: string;
  total_revenue_cents: number;
  commission_pct: number;
  commission_cents: number;
  paid_cents: number;
  pending_cents: number;
  details: Array<{
    appointment_id: string;
    date: string;
    service_name: string;
    revenue_cents: number;
    commission_cents: number;
    status: 'paid' | 'pending';
  }>;
}