/**
 * API Client para comunicação com o Worker
 * Tipado com os schemas da API
 */

import type {
  ApiResponse,
  AppointmentWithDetails,
  ClientWithStats,
  Service,
  ProfessionalWithStats,
  Transaction,
  DashboardStats,
  RevenueReport,
  OccupancyReport,
  ClientReport,
  CommissionReport,
  WeekViewData,
  DayViewData,
  AvailabilityResponse,
  AIConversationLog,
  SalonSettings,
} from '@salon-crm/shared/types/api';

const API_BASE = '/api';

class ApiClient {
  private token: string | null = null;

  setToken(token: string | null) {
    this.token = token;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (this.token) {
      (headers as Record<string, string>)['Authorization'] = `Bearer ${this.token}`;
    }

    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error?.message || `HTTP ${response.status}`);
    }

    return data;
  }

  async get(endpoint: string, options: RequestInit = {}) {
    return this.request(endpoint, { ...options, method: 'GET' });
  }

  async post(endpoint: string, body?: unknown, options: RequestInit = {}) {
    return this.request(endpoint, {
      ...options,
      method: 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  // ============================================
  // AUTH
  // ============================================

  async login(email: string) {
    return this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  async requestMagicLink(email: string) {
    return this.request('/auth/magic-link', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  async verifyToken() {
    return this.request('/auth/verify');
  }

  // ============================================
  // DASHBOARD
  // ============================================

  async getDashboardStats() {
    return this.request<DashboardStats>('/dashboard/stats');
  }

  async getUpcomingAppointments(limit = 5) {
    return this.request<AppointmentWithDetails[]>(`/dashboard/upcoming?limit=${limit}`);
  }

  async getAlerts() {
    return this.request('/dashboard/alerts');
  }

  // ============================================
  // APPOINTMENTS
  // ============================================

  async getAppointments(params: {
    page?: number;
    limit?: number;
    professional_id?: string;
    status?: string;
    service_id?: string;
    client_id?: string;
    start_date?: string;
    end_date?: string;
  } = {}) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) searchParams.set(key, String(value));
    });
    return this.request<{ data: AppointmentWithDetails[]; pagination: any }>(`/appointments?${searchParams}`);
  }

  async getAppointment(id: string) {
    return this.request<AppointmentWithDetails>(`/appointments/${id}`);
  }

  async createAppointment(data: {
    client_id: string;
    professional_id: string;
    service_id: string;
    scheduled_at: string;
    notes?: string;
  }) {
    return this.request<AppointmentWithDetails>('/appointments', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateAppointment(id: string, data: Partial<{
    professional_id: string;
    service_id: string;
    scheduled_at: string;
    status: string;
    notes: string;
  }>) {
    return this.request(`/appointments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteAppointment(id: string) {
    return this.request(`/appointments/${id}`, { method: 'DELETE' });
  }

  async rescheduleAppointment(id: string, new_scheduled_at: string, reason?: string) {
    return this.request(`/appointments/${id}/reschedule`, {
      method: 'POST',
      body: JSON.stringify({ new_scheduled_at, reason }),
    });
  }

  async cancelAppointment(id: string, reason: string, cancelled_by: 'client' | 'professional' | 'admin') {
    return this.request(`/appointments/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason, cancelled_by }),
    });
  }

  async completeAppointment(id: string) {
    return this.request(`/appointments/${id}/complete`, { method: 'POST' });
  }

  async markNoShow(id: string) {
    return this.request(`/appointments/${id}/no-show`, { method: 'POST' });
  }

  // ============================================
  // CLIENTS
  // ============================================

  async getClients(params: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    professional_id?: string;
  } = {}) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) searchParams.set(key, String(value));
    });
    return this.request<{ data: ClientWithStats[]; pagination: any }>(`/clients?${searchParams}`);
  }

  async getClient(id: string) {
    return this.request<ClientWithStats>(`/clients/${id}`);
  }

  async createClient(data: {
    name: string;
    phone: string;
    email?: string;
    birth_date?: string;
    notes?: string;
    allergies?: string;
    preferred_professional_id?: string;
  }) {
    return this.request<ClientWithStats>('/clients', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateClient(id: string, data: Partial<{
    name: string;
    phone: string;
    email?: string;
    birth_date?: string;
    notes?: string;
    allergies?: string;
    preferred_professional_id?: string;
    active?: boolean;
  }>) {
    return this.request(`/clients/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteClient(id: string) {
    return this.request(`/clients/${id}`, { method: 'DELETE' });
  }

  async getClientHistory(id: string) {
    return this.request(`/clients/${id}/history`);
  }

  async getClientUpcoming(id: string) {
    return this.request(`/clients/${id}/upcoming`);
  }

  async registerVisit(id: string, data: {
    service_id: string;
    professional_id?: string;
    price_charged_cents?: number;
    payment_method?: string;
    notes?: string;
    performed_at?: string;
  }) {
    return this.request(`/clients/${id}/visit`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // ============================================
  // SERVICES
  // ============================================

  async getServices(params: {
    page?: number;
    limit?: number;
    category?: string;
    active?: boolean;
    professional_id?: string;
  } = {}) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) searchParams.set(key, String(value));
    });
    return this.request<{ data: Service[] }>(`/services?${searchParams}`);
  }

  async getService(id: string) {
    return this.request<Service>(`/services/${id}`);
  }

  async createService(data: {
    name: string;
    description?: string;
    duration_min: number;
    price_cents: number;
    category: 'manicure' | 'pedicure' | 'alongamento' | 'design' | 'outro';
    professional_ids: string[];
    color?: string;
  }) {
    return this.request<Service>('/services', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateService(id: string, data: Partial<{
    name: string;
    description?: string;
    duration_min: number;
    price_cents: number;
    category: string;
    professional_ids: string[];
    color?: string;
    active: boolean;
  }>) {
    return this.request(`/services/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteService(id: string) {
    return this.request(`/services/${id}`, { method: 'DELETE' });
  }

  // ============================================
  // PROFESSIONALS
  // ============================================

  async getProfessionals() {
    return this.request<ProfessionalWithStats[]>('/professionals');
  }

  async getProfessional(id: string) {
    return this.request<ProfessionalWithStats>(`/professionals/${id}`);
  }

  async createProfessional(data: {
    name: string;
    role: 'admin' | 'professional';
    commission_pct: number;
    color: string;
    email?: string;
    avatar_url?: string;
  }) {
    return this.request<ProfessionalWithStats>('/professionals', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateProfessional(id: string, data: Partial<{
    name: string;
    role: 'admin' | 'professional';
    commission_pct: number;
    color: string;
    email?: string;
    avatar_url?: string;
    active: boolean;
  }>) {
    return this.request(`/professionals/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteProfessional(id: string) {
    return this.request(`/professionals/${id}`, { method: 'DELETE' });
  }

  // ============================================
  // FINANCE
  // ============================================

  async getTransactions(params: {
    page?: number;
    limit?: number;
    type?: string;
    category?: string;
    professional_id?: string;
    payment_method?: string;
    start_date?: string;
    end_date?: string;
  } = {}) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) searchParams.set(key, String(value));
    });
    return this.request<{ data: Transaction[]; pagination: any }>(`/transactions?${searchParams}`);
  }

  async createTransaction(data: {
    appointment_id?: string;
    client_id?: string;
    professional_id?: string;
    type: 'revenue' | 'expense' | 'commission_payout';
    amount_cents: number;
    description: string;
    category: 'service' | 'product' | 'rent' | 'supplies' | 'commission';
    payment_method?: 'pix' | 'cash' | 'card' | 'transfer';
    occurred_at: string;
  }) {
    return this.request<Transaction>('/transactions', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getFinanceSummary(params: {
    start_date?: string;
    end_date?: string;
    professional_id?: string;
  } = {}) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) searchParams.set(key, String(value));
    });
    return this.request(`/finance/summary?${searchParams}`);
  }

  async getCommissions(params: {
    start_date?: string;
    end_date?: string;
  } = {}) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) searchParams.set(key, String(value));
    });
    return this.request(`/finance/commissions?${searchParams}`);
  }

  async markCommissionPaid(id: string) {
    return this.request(`/finance/commissions/${id}/pay`, { method: 'POST' });
  }

  // ============================================
  // REPORTS
  // ============================================

  async getRevenueReport(params: {
    start_date: string;
    end_date: string;
    professional_id?: string;
    service_id?: string;
  }) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) searchParams.set(key, String(value));
    });
    return this.request<RevenueReport>(`/reports/revenue?${searchParams}`);
  }

  async getOccupancyReport(params: {
    start_date: string;
    end_date: string;
    professional_id?: string;
  }) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) searchParams.set(key, String(value));
    });
    return this.request<OccupancyReport>(`/reports/occupancy?${searchParams}`);
  }

  async getClientReport(params: {
    start_date: string;
    end_date: string;
  }) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) searchParams.set(key, String(value));
    });
    return this.request<ClientReport>(`/reports/clients?${searchParams}`);
  }

  async getCommissionReport(professional_id: string, params: {
    start_date: string;
    end_date: string;
  }) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) searchParams.set(key, String(value));
    });
    return this.request<CommissionReport>(`/reports/commissions?professional_id=${professional_id}&${searchParams}`);
  }

  // ============================================
  // CALENDAR
  // ============================================

  async getAvailability(params: {
    professional_id?: string;
    service_id: string;
    date: string;
    period?: 'morning' | 'afternoon' | 'any';
  }) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) searchParams.set(key, String(value));
    });
    return this.request<AvailabilityResponse>(`/calendar/availability?${searchParams}`);
  }

  async getWeekView(week_start: string, professional_ids?: string[]) {
    const searchParams = new URLSearchParams({ week_start });
    if (professional_ids?.length) searchParams.set('professional_ids', professional_ids.join(','));
    return this.request<WeekViewData>(`/calendar/week?${searchParams}`);
  }

  async getDayView(date: string, professional_ids?: string[]) {
    const searchParams = new URLSearchParams({ date });
    if (professional_ids?.length) searchParams.set('professional_ids', professional_ids.join(','));
    return this.request<DayViewData>(`/calendar/day?${searchParams}`);
  }

  async getSlots(professional_id: string, date: string, duration_min?: number) {
    const searchParams = new URLSearchParams({ professional_id, date });
    if (duration_min) searchParams.set('duration_min', String(duration_min));
    return this.request(`/calendar/slots?${searchParams}`);
  }

  // ============================================
  // AI
  // ============================================

  async chatWithAI(data: {
    messages: Array<{ role: 'user' | 'assistant' | 'system' | 'function'; content: string }>;
    client_phone?: string;
    stream?: boolean;
  }) {
    return this.request('/ai/chat', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getConversations(page = 1, limit = 20) {
    return this.request(`/ai/conversations?page=${page}&limit=${limit}`);
  }

  async getConversation(clientId: string) {
    return this.request(`/ai/conversations/${clientId}`);
  }

  async takeoverConversation(clientId: string) {
    return this.request(`/ai/conversations/${clientId}/takeover`, { method: 'POST' });
  }

  async getKnowledgeBase() {
    return this.request('/ai/knowledge-base');
  }

  async createKnowledgeEntry(data: {
    category: string;
    question: string;
    answer: string;
    keywords?: string[];
  }) {
    return this.request('/ai/knowledge-base', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateKnowledgeEntry(id: string, data: Partial<{
    category: string;
    question: string;
    answer: string;
    keywords: string[];
  }>) {
    return this.request(`/ai/knowledge-base/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteKnowledgeEntry(id: string) {
    return this.request(`/ai/knowledge-base/${id}`, { method: 'DELETE' });
  }

  async getPrompt() {
    return this.request('/ai/prompt');
  }

  async updatePrompt(prompt: string) {
    return this.request('/ai/prompt', {
      method: 'PUT',
      body: JSON.stringify({ prompt }),
    });
  }

  async getFunctionLogs(page = 1, limit = 50) {
    return this.request(`/ai/logs?page=${page}&limit=${limit}`);
  }

  // ============================================
  // SETTINGS
  // ============================================

  async getSettings() {
    return this.request<SalonSettings>('/settings');
  }

  async updateSettings(data: Partial<SalonSettings>) {
    return this.request('/settings', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  // ============================================
  // WHATSAPP
  // ============================================

  async getWhatsAppStatus() {
    return this.request('/whatsapp/status');
  }

  async sendWhatsApp(data: {
    number: string;
    text?: string;
    template_name?: string;
    template_params?: Record<string, string>;
  }) {
    return this.request('/whatsapp/send', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }
}

// Singleton
export const api = new ApiClient();

// Helper para obter token do localStorage
export function initApiToken() {
  const token = localStorage.getItem('auth_token');
  if (token) {
    api.setToken(token);
  }
}