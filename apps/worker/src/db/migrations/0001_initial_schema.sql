-- ============================================
-- SALON AI CRM - SCHEMA INICIAL
-- Migration 0001: Criação de todas as tabelas
-- ============================================

-- Habilitar foreign keys
PRAGMA foreign_keys = ON;

-- ============================================
-- TABELA: professionals
-- ============================================
CREATE TABLE professionals (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'professional')),
    commission_pct REAL NOT NULL DEFAULT 50,
    color TEXT NOT NULL DEFAULT '#8B5CF6',
    email TEXT UNIQUE,
    avatar_url TEXT,
    active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_professionals_active ON professionals(active);
CREATE INDEX idx_professionals_role ON professionals(role);
CREATE INDEX idx_professionals_email ON professionals(email);

-- ============================================
-- TABELA: clients
-- ============================================
CREATE TABLE clients (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL UNIQUE,
    email TEXT,
    birth_date TEXT, -- YYYY-MM-DD
    notes TEXT,
    allergies TEXT,
    preferred_professional_id TEXT REFERENCES professionals(id),
    total_visits INTEGER NOT NULL DEFAULT 0,
    total_spent_cents INTEGER NOT NULL DEFAULT 0,
    last_visit_at TEXT, -- ISO datetime
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_clients_phone ON clients(phone);
CREATE INDEX idx_clients_email ON clients(email);
CREATE INDEX idx_clients_preferred_pro ON clients(preferred_professional_id);
CREATE INDEX idx_clients_last_visit ON clients(last_visit_at);
CREATE INDEX idx_clients_created ON clients(created_at);

-- ============================================
-- TABELA: services
-- ============================================
CREATE TABLE services (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    duration_min INTEGER NOT NULL CHECK (duration_min > 0 AND duration_min <= 480),
    price_cents INTEGER NOT NULL CHECK (price_cents > 0),
    category TEXT NOT NULL CHECK (category IN ('manicure', 'pedicure', 'alongamento', 'design', 'outro')),
    professional_ids TEXT NOT NULL DEFAULT '[]', -- JSON array de UUIDs
    color TEXT NOT NULL DEFAULT '#8B5CF6',
    active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_services_category ON services(category);
CREATE INDEX idx_services_active ON services(active);

-- ============================================
-- TABELA: appointments
-- ============================================
CREATE TABLE appointments (
    id TEXT PRIMARY KEY,
    client_id TEXT NOT NULL REFERENCES clients(id),
    professional_id TEXT NOT NULL REFERENCES professionals(id),
    service_id TEXT NOT NULL REFERENCES services(id),
    scheduled_at TEXT NOT NULL, -- ISO datetime com timezone
    ends_at TEXT NOT NULL,      -- ISO datetime calculado
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled', 'completed', 'no_show')),
    source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('whatsapp', 'manual', 'web')),
    notes TEXT,
    reminder_sent INTEGER NOT NULL DEFAULT 0 CHECK (reminder_sent IN (0, 1)),
    reminder_2h_sent INTEGER NOT NULL DEFAULT 0 CHECK (reminder_2h_sent IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_appointments_scheduled ON appointments(scheduled_at);
CREATE INDEX idx_appointments_client ON appointments(client_id);
CREATE INDEX idx_appointments_professional ON appointments(professional_id);
CREATE INDEX idx_appointments_status ON appointments(status);
CREATE INDEX idx_appointments_date_status ON appointments(date(scheduled_at), status);
CREATE INDEX idx_appointments_professional_date ON appointments(professional_id, date(scheduled_at));

-- ============================================
-- TABELA: service_history
-- ============================================
CREATE TABLE service_history (
    id TEXT PRIMARY KEY,
    appointment_id TEXT REFERENCES appointments(id),
    client_id TEXT NOT NULL REFERENCES clients(id),
    professional_id TEXT NOT NULL REFERENCES professionals(id),
    service_id TEXT NOT NULL REFERENCES services(id),
    performed_at TEXT NOT NULL, -- ISO datetime
    price_charged_cents INTEGER NOT NULL CHECK (price_charged_cents >= 0),
    payment_method TEXT CHECK (payment_method IN ('pix', 'cash', 'card', 'transfer')),
    notes TEXT,
    photos TEXT, -- JSON array de URLs
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_history_client ON service_history(client_id);
CREATE INDEX idx_history_professional ON service_history(professional_id);
CREATE INDEX idx_history_service ON service_history(service_id);
CREATE INDEX idx_history_performed ON service_history(performed_at);
CREATE INDEX idx_history_appointment ON service_history(appointment_id);

-- ============================================
-- TABELA: transactions
-- ============================================
CREATE TABLE transactions (
    id TEXT PRIMARY KEY,
    appointment_id TEXT REFERENCES appointments(id),
    client_id TEXT REFERENCES clients(id),
    professional_id TEXT REFERENCES professionals(id),
    type TEXT NOT NULL CHECK (type IN ('revenue', 'expense', 'commission_payout')),
    amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
    description TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('service', 'product', 'rent', 'supplies', 'commission')),
    payment_method TEXT CHECK (payment_method IN ('pix', 'cash', 'card', 'transfer')),
    status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'cancelled')),
    occurred_at TEXT NOT NULL, -- ISO datetime
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_transactions_type ON transactions(type);
CREATE INDEX idx_transactions_appointment ON transactions(appointment_id);
CREATE INDEX idx_transactions_client ON transactions(client_id);
CREATE INDEX idx_transactions_professional ON transactions(professional_id);
CREATE INDEX idx_transactions_occurred ON transactions(occurred_at);
CREATE INDEX idx_transactions_date_type ON transactions(date(occurred_at), type);
CREATE INDEX idx_transactions_status ON transactions(status);

-- ============================================
-- TABELA: settings
-- ============================================
CREATE TABLE settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    description TEXT,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================
-- TABELA: conversation_logs
-- ============================================
CREATE TABLE conversation_logs (
    id TEXT PRIMARY KEY,
    client_id TEXT REFERENCES clients(id),
    direction TEXT NOT NULL CHECK (direction IN ('inbound', 'outbound')),
    message_type TEXT NOT NULL CHECK (message_type IN ('text', 'audio', 'image', 'template')),
    content TEXT,
    ai_intent TEXT,
    ai_response TEXT,
    function_calls TEXT, -- JSON
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_conv_logs_client ON conversation_logs(client_id);
CREATE INDEX idx_conv_logs_created ON conversation_logs(created_at);
CREATE INDEX idx_conv_logs_intent ON conversation_logs(ai_intent);

-- ============================================
-- TABELA: knowledge_base (FAQ para IA)
-- ============================================
CREATE TABLE knowledge_base (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    keywords TEXT, -- JSON array
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_kb_category ON knowledge_base(category);

-- ============================================
-- TRIGGERS PARA updated_at
-- ============================================

CREATE TRIGGER update_professionals_timestamp
AFTER UPDATE ON professionals
BEGIN
    UPDATE professionals SET updated_at = datetime('now') WHERE id = NEW.id;
END;

CREATE TRIGGER update_clients_timestamp
AFTER UPDATE ON clients
BEGIN
    UPDATE clients SET updated_at = datetime('now') WHERE id = NEW.id;
END;

CREATE TRIGGER update_services_timestamp
AFTER UPDATE ON services
BEGIN
    UPDATE services SET updated_at = datetime('now') WHERE id = NEW.id;
END;

CREATE TRIGGER update_appointments_timestamp
AFTER UPDATE ON appointments
BEGIN
    UPDATE appointments SET updated_at = datetime('now') WHERE id = NEW.id;
END;

CREATE TRIGGER update_transactions_timestamp
AFTER UPDATE ON transactions
BEGIN
    UPDATE transactions SET updated_at = datetime('now') WHERE id = NEW.id;
END;

CREATE TRIGGER update_settings_timestamp
AFTER UPDATE ON settings
BEGIN
    UPDATE settings SET updated_at = datetime('now') WHERE key = NEW.key;
END;

CREATE TRIGGER update_knowledge_base_timestamp
AFTER UPDATE ON knowledge_base
BEGIN
    UPDATE knowledge_base SET updated_at = datetime('now') WHERE id = NEW.id;
END;

-- ============================================
-- DADOS INICIAIS (SEED)
-- ============================================

-- Inserir profissional admin padrão
INSERT INTO professionals (id, name, role, commission_pct, color, active, created_at, updated_at)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    'Administrador',
    'admin',
    0,
    '#8B5CF6',
    1,
    datetime('now'),
    datetime('now')
);

-- Inserir profissional colaborador padrão
INSERT INTO professionals (id, name, role, commission_pct, color, active, created_at, updated_at)
VALUES (
    '00000000-0000-0000-0000-000000000002',
    'Maria Silva',
    'professional',
    50,
    '#EC4899',
    1,
    datetime('now'),
    datetime('now')
);

-- Inserir serviços padrão
INSERT INTO services (id, name, description, duration_min, price_cents, category, professional_ids, color, active, created_at, updated_at)
VALUES
    ('11111111-1111-1111-1111-111111111111', 'Manicure Clássica', 'Cutilagem, lixamento, esmaltação e hidratação', 60, 8000, 'manicure', '["00000000-0000-0000-0000-000000000002"]', '#8B5CF6', 1, datetime('now'), datetime('now')),
    ('22222222-2222-2222-2222-222222222222', 'Pedição Completa', 'Esfoliação, cutilagem, lixamento, esmaltação e hidratação', 90, 10000, 'pedicure', '["00000000-0000-0000-0000-000000000002"]', '#EC4899', 1, datetime('now'), datetime('now')),
    ('33333333-3333-3333-3333-333333333333', 'Alongamento de Unhas (Fibra de Vidro)', 'Alongamento com fibra de vidro, inclui manutenção', 120, 25000, 'alongamento', '["00000000-0000-0000-0000-000000000002"]', '#F59E0B', 1, datetime('now'), datetime('now')),
    ('44444444-4444-4444-4444-444444444444', 'Design Artístico', 'Artes personalizadas, francesinha, degradê, encapsuladas', 90, 15000, 'design', '["00000000-0000-0000-0000-000000000002"]', '#10B981', 1, datetime('now'), datetime('now')),
    ('55555555-5555-5555-5555-555555555555', 'Removedor de Esmalte', 'Remoção de esmalte comum ou gel', 30, 2500, 'manicure', '["00000000-0000-0000-0000-000000000002"]', '#6B7280', 1, datetime('now'), datetime('now')),
    ('66666666-6666-6666-6666-666666666666', 'Tratamento Hidratante', 'Hidratação profunda para mãos e pés com parafina', 45, 6000, 'outro', '["00000000-0000-0000-0000-000000000002"]', '#3B82F6', 1, datetime('now'), datetime('now'));

-- Inserir configurações padrão
INSERT INTO settings (key, value, description, updated_at) VALUES
    ('salon_name', '"Salon Beauty"', 'Nome do salão', datetime('now')),
    ('salon_address', '""', 'Endereço completo', datetime('now')),
    ('salon_phone', '""', 'Telefone do salão', datetime('now')),
    ('salon_email', '""', 'E-mail de contato', datetime('now')),
    ('timezone', '"America/Sao_Paulo"', 'Timezone do salão', datetime('now')),
    ('opening_hours', '{"monday":{"open":"09:00","close":"19:00","closed":false},"tuesday":{"open":"09:00","close":"19:00","closed":false},"wednesday":{"open":"09:00","close":"19:00","closed":false},"thursday":{"open":"09:00","close":"19:00","closed":false},"friday":{"open":"09:00","close":"19:00","closed":false},"saturday":{"open":"09:00","close":"16:00","closed":false},"sunday":{"open":"09:00","close":"16:00","closed":true}}', 'Horários de funcionamento', datetime('now')),
    ('logo_url', '""', 'URL do logo', datetime('now')),
    ('pix_key', '""', 'Chave Pix para pagamentos', datetime('now')),
    ('reminder_24h_enabled', 'true', 'Lembrete 24h ativado', datetime('now')),
    ('reminder_2h_enabled', 'true', 'Lembrete 2h ativado', datetime('now')),
    ('reminder_manutencao_enabled', 'true', 'Alerta manutenção ativado', datetime('now')),
    ('reminder_aniversario_enabled', 'true', 'Parabéns aniversário ativado', datetime('now')),
    ('reminder_reativacao_enabled', 'true', 'Campanha reativação ativada', datetime('now')),
    ('reminder_24h_template', '"Oi {{nome}}! Lembrando do seu agendamento de {{servico}} amanhã às {{hora}} com {{profissional}}. Responda 1 para confirmar ou 2 para reagendar. 💅"', 'Template lembrete 24h', datetime('now')),
    ('reminder_2h_template', '"Oi {{nome}}! Seu horário de {{servico}} é daqui a 2h ({{hora}}) com {{profissional}}. Te esperamos! ✨"', 'Template lembrete 2h', datetime('now')),
    ('reminder_manutencao_template', '"Oi {{nome}}! Já faz {{dias}} dias desde seu {{servico_anterior}}. Que tal agendar a manutenção? Responda aqui ou acesse nosso link! 😊"', 'Template alerta manutenção', datetime('now')),
    ('reminder_aniversario_template', '"Parabéns {{nome}}! 🎉 Feliz aniversário! Seu presente: 20% OFF no próximo atendimento. Agende este mês e use o cupom ANIVERSARIO20. 🎁"', 'Template aniversário', datetime('now')),
    ('reminder_reativacao_template', '"Oi {{nome}}! Sentimos sua falta! Faz {{dias_sem_vir}} dias que não nos visita. Volta pra gente? Temos horários livres esta semana! 💕"', 'Template reativação', datetime('now')),
    ('manutencao_alert_days', '"18"', 'Dias após alongamento para alertar manutenção', datetime('now')),
    ('reativacao_days', '"45"', 'Dias sem visita para considerar inativo', datetime('now')),
    ('notify_no_show_client', '"false"', 'Notificar cliente no no-show', datetime('now')),
    ('notify_no_show_admin', '"true"', 'Notificar admin no no-show', datetime('now'));