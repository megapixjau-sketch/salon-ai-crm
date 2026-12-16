# 📂 Salon AI CRM - Índice Completo do Projeto

> **Localização:** `/Users/danielsanto/Library/Application Support/Claude-3p/local-agent-mode-sessions/5112a382/00000000/5ad282aa/outputs/`

---

## 📁 Estrutura de Pastas

```
salon-ai-crm/
├── 📄 INDEX.md                    # Este arquivo
├── 📄 README.md                   # Documentação principal
├── 📄 package.json                # Root workspace (pnpm)
├── 📄 pnpm-workspace.yaml         # Workspaces config
├── 📄 turbo.json                  # Turborepo config
├── 📄 .env.example                # Variáveis de ambiente template
├── 📄 docker-compose.yml          # Evolution API + PostgreSQL + Redis
├── 📄 wrangler.toml               # Cloudflare Worker config (em apps/worker/)
│
├── 📂 apps/
│   ├── 📂 worker/                 # Cloudflare Worker (Backend)
│   │   ├── 📄 package.json
│   │   ├── 📄 tsconfig.json
│   │   ├── 📄 wrangler.toml
│   │   └── 📂 src/
│   │       ├── 📄 index.ts                    # Entry point (Hono)
│   │       ├── 📂 routes/
│   │       │   ├── 📄 webhook.ts              # Webhook Evolution API
│   │       │   ├── 📄 api.ts                  # REST API routes
│   │       │   └── 📄 cron.ts                 # Cron jobs endpoints
│   │       ├── 📂 handlers/
│   │       │   ├── 📄 appointments.ts         # CRUD agendamentos + ações
│   │       │   ├── 📄 clients.ts              # CRUD clientes + histórico
│   │       │   ├── 📄 services.ts             # CRUD serviços
│   │       │   ├── 📄 professionals.ts        # CRUD profissionais
│   │       │   ├── 📄 finance.ts              # Financeiro + comissões
│   │       │   ├── 📄 reports.ts              # Relatórios (4 tipos)
│   │       │   ├── 📄 calendar.ts             # Calendário (disponibilidade, semana, dia)
│   │       │   ├── 📄 ai.ts                   # IA Chat + Function Calling
│   │       │   ├── 📄 settings.ts             # Configurações
│   │       │   ├── 📄 dashboard.ts            # Dashboard stats
│   │       │   └── 📄 whatsapp.ts             # WhatsApp handlers
│   │       ├── 📂 services/
│   │       │   ├── 📄 ai-functions.ts         # 8 Functions para OpenAI
│   │       │   ├── 📄 ai-prompt.ts            # System Prompt dinâmico
│   │       │   ├── 📄 whatsapp.ts             # Evolution API client
│   │       │   └── 📂 cron/
│   │       │       ├── 📄 reminders.ts        # Lembretes 24h/2h
│   │       │       ├── 📄 manutencao.ts       # Alerta manutenção
│   │       │       ├── 📄 no-show.ts          # Detecção no-show
│   │       │       ├── 📄 daily-summary.ts    # Resumo diário
│   │       │       ├── 📄 birthday.ts         # Aniversários
│   │       │       ├── 📄 reativacao.ts       # Reativação clientes
│   │       │       └── 📄 commissions.ts      # Cálculo comissões
│   │       ├── 📂 middleware/
│   │       │   ├── 📄 auth.ts                 # JWT Auth + Magic Link
│   │       │   ├── 📄 error-handler.ts        # Error handler global
│   │       │   └── 📄 rate-limiter.ts         # Rate limiting (KV)
│   │       ├── 📂 db/
│   │       │   └── 📂 migrations/
│   │       │       └── 📄 0001_initial_schema.sql  # Schema D1 completo
│   │       └── 📂 utils/
│   │
│   └── 📂 dashboard/              # React + Vite + Tailwind (Frontend)
│       ├── 📄 package.json
│       ├── 📄 tsconfig.json
│       ├── 📄 tsconfig.node.json
│       ├── 📄 vite.config.ts
│       ├── 📄 tailwind.config.js
│       ├── 📄 postcss.config.js
│       ├── 📄 index.html
│       └── 📂 src/
│           ├── 📄 main.tsx
│           ├── 📄 App.tsx
│           ├── 📂 pages/
│           │   ├── 📄 LoginPage.tsx           # Magic Link login
│           │   ├── 📄 DashboardPage.tsx       # KPIs, alertas, próximos
│           │   ├── 📄 AgendaPage.tsx          # Calendário + filtros + modal
│           │   ├── 📄 ClientesPage.tsx        # Grid + busca + modal CRUD
│           │   ├── 📄 FinanceiroPage.tsx      # Lançamentos + comissões
│           │   ├── 📄 ServicosPage.tsx        # Grid serviços + modal
│           │   ├── 📄 RelatoriosPage.tsx      # 4 relatórios + gráficos
│           │   ├── 📄 IAChatPage.tsx          # Conversas, Knowledge, Prompt, Logs
│           │   └── 📄 ConfigPage.tsx          # 6 abas de config
│           ├── 📂 components/
│           │   ├── 📂 ui/
│           │   │   ├── 📄 Button.tsx
│           │   │   ├── 📄 Input.tsx
│           │   │   ├── 📄 Select.tsx
│           │   │   ├── 📄 Modal.tsx
│           │   │   ├── 📄 Card.tsx
│           │   │   └── 📄 Badge.tsx
│           │   ├── 📂 calendar/
│           │   │   └── 📄 Calendar.tsx        # Mês/Semana/Dia
│           │   ├── 📂 appointments/
│           │   │   ├── 📄 AppointmentCard.tsx
│           │   │   └── 📄 AppointmentModal.tsx
│           │   └── 📂 layout/
│           │       └── 📄 Layout.tsx          # Sidebar + Header
│           ├── 📂 contexts/
│           │   └── 📄 AuthContext.tsx         # Magic Link + JWT
│           ├── 📂 services/
│           │   └── 📄 api.ts                  # Cliente API tipado (TanStack Query)
│           ├── 📂 styles/
│           │   └── 📄 globals.css             # Tailwind + custom
│           └── 📂 utils/
│               └── 📄 format.ts               # Helpers formatação
│
├── 📂 packages/
│   └── 📂 shared/                  # Código compartilhado (Worker + Dashboard)
│       ├── 📄 package.json
│       ├── 📄 tsconfig.json
│       └── 📂 src/
│           ├── 📂 types/
│           │   ├── 📄 database.ts     # Types D1 (tabelas + joins)
│           │   └── 📄 api.ts          # Types API (request/response)
│           ├── 📂 validators/
│           │   ├── 📄 appointment.ts  # Zod schemas + business logic
│           │   ├── 📄 client.ts       # Phone E.164, email, birth date
│           │   └── 📄 service.ts      # Price cents, duration, category
│           └── 📂 constants/
│               └── 📄 index.ts        # Configs, cores, templates, errors
│
└── 📂 docs/                        # (Opcional) Documentação extra
    ├── 📄 architecture.md
    ├── 📄 api-spec.md
    ├── 📄 ai-prompts.md
    ├── 📄 deployment.md
    └── 📄 whatsapp-templates.md
```

---

## 🎯 Resumo por Camada

### 🔧 Backend (Worker) - 27 arquivos TypeScript
| Categoria | Arquivos |
|-----------|----------|
| **Routes** | 3 (webhook, api, cron) |
| **Handlers** | 10 (appointments, clients, services, professionals, finance, reports, calendar, ai, settings, dashboard, whatsapp) |
| **Services** | 13 (ai-functions, ai-prompt, whatsapp + 10 cron jobs) |
| **Middleware** | 3 (auth, error-handler, rate-limiter) |
| **DB** | 1 migration SQL completa |
| **Utils** | - |

### 🎨 Frontend (Dashboard) - 25+ componentes
| Categoria | Arquivos |
|-----------|----------|
| **Pages** | 8 (Login, Dashboard, Agenda, Clientes, Financeiro, Serviços, Relatórios, IA Chat, Config) |
| **UI Components** | 6 (Button, Input, Select, Modal, Card, Badge) |
| **Calendar** | 1 (Mês/Semana/Dia unificado) |
| **Appointments** | 2 (Card + Modal completo) |
| **Layout** | 1 (Sidebar + Header responsivo) |
| **Contexts** | 1 (AuthContext) |
| **Services** | 1 (API client tipado) |
| **Utils** | 1 (formatters) |

### 📦 Shared - 6 arquivos compartilhados
| Categoria | Arquivos |
|-----------|----------|
| **Types** | 2 (database.ts, api.ts) |
| **Validators** | 3 (appointment, client, service) |
| **Constants** | 1 (configs, cores, templates, errors) |

---

## 🗄️ Schema do Banco (D1) - 10 Tabelas

| Tabela | Descrição |
|--------|-----------|
| `professionals` | Equipe (admin + colaboradores) |
| `clients` | Clientes com histórico/preferências |
| `services` | Catálogo (preço, duração, categoria, profissionais) |
| `appointments` | Agendamentos (status, source, lembretes) |
| `service_history` | Histórico atendimentos realizados |
| `transactions` | Financeiro (receita, despesa, comissão) |
| `settings` | Configurações chave-valor |
| `conversation_logs` | Logs WhatsApp + IA |
| `knowledge_base` | FAQ para IA |
| **Triggers** | `updated_at` automático em todas |

---

## 🤖 IA - 8 Functions (Function Calling)

```typescript
1. check_availability      // Consulta horários livres
2. create_appointment      // Cria agendamento
3. reschedule_appointment  // Reagenda
4. cancel_appointment      // Cancela
5. get_client_info         // Busca cliente por telefone
6. get_upcoming_appointments // Próximos agendamentos
7. get_service_catalog     // Catálogo serviços/preços
8. register_payment        // Registra pagamento
```

---

## ⏰ Cron Jobs - 7 Jobs Agendados

| Job | Frequência | Endpoint |
|-----|------------|----------|
| Lembretes 24h/2h | 15 min | `/cron/reminders/24h` + `/cron/reminders/2h` |
| Alerta Manutenção | Diário 09:00 | `/cron/manutencao` |
| No-Show Detection | Diário 06:00 | `/cron/no-show` |
| Resumo Diário | Diário 09:00 | `/cron/daily-summary` |
| Aniversários | Diário 09:00 | `/cron/birthday` |
| Reativação | Seg 09:00 | `/cron/reativacao` |
| Comissões | Dia 1 00:00 | `/cron/commissions` |

---

## 🐳 Docker Compose - 3 Serviços

```yaml
services:
  evolution-api:  # Porta 8080 - WhatsApp Gateway
  postgres:       # Porta 5432 - Evolution API DB
  redis:          # Porta 6379 - Cache/Sessions
```

---

## 🚀 Como Navegar

### Para ver código específico:
```bash
# Backend handlers
cat apps/worker/src/handlers/appointments.ts

# Frontend pages
cat apps/dashboard/src/pages/DashboardPage.tsx

# Shared types
cat packages/shared/src/types/database.ts
```

### Para buscar algo:
```bash
# Buscar por "Function Calling"
grep -r "Function Calling" apps/worker/src/

# Buscar por "reminder"
grep -r "reminder" apps/worker/src/

# Buscar por "commission"
grep -r "commission" apps/worker/src/
```

---

## 📊 Estatísticas do Projeto

| Métrica | Valor |
|---------|-------|
| **Total arquivos** | ~80+ |
| **Linhas de código** | ~15.000+ |
| **Arquivos TypeScript** | ~50 |
| **Componentes React** | 25+ |
| **Endpoints API** | 40+ |
| **Cron Jobs** | 7 |
| **Functions IA** | 8 |
| **Tabelas D1** | 10 |
| **Templates WhatsApp** | 7 |

---

## 🔍 Arquivos-Chave para Revisar

| Prioridade | Arquivo | Por quê |
|------------|---------|---------|
| 🔴 Crítico | `apps/worker/src/services/ai-functions.ts` | 8 functions da IA |
| 🔴 Crítico | `apps/worker/src/services/ai-prompt.ts` | System prompt dinâmico |
| 🔴 Crítico | `apps/worker/src/services/whatsapp.ts` | Evolution API integration |
| 🟠 Importante | `apps/worker/src/db/migrations/0001_initial_schema.sql` | Schema completo |
| 🟠 Importante | `apps/dashboard/src/components/calendar/Calendar.tsx` | Calendário 3 views |
| 🟠 Importante | `apps/dashboard/src/pages/AgendaPage.tsx` | Agenda completa |
| 🟢 Útil | `packages/shared/constants/index.ts` | Templates, cores, configs |
| 🟢 Útil | `packages/shared/validators/appointment.ts` | Business logic validações |

---

## 🚀 Próximos Comandos

```bash
# 1. Instalar deps
pnpm install

# 2. Configurar .env
cp .env.example .env
# editar .env

# 3. Subir Docker
docker-compose up -d

# 4. Configurar D1 local
cd apps/worker
wrangler d1 create salon-crm-local
# atualizar wrangler.toml com database_id
wrangler d1 migrations apply salon-crm-local --local

# 5. Rodar
pnpm dev
```

---

*Gerado automaticamente - Salon AI CRM v0.1.0*