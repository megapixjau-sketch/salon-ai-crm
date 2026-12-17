# Salon AI CRM

Sistema completo de gestão para salão de manicure com IA conversacional no WhatsApp.

## 🎯 Funcionalidades

- **Agenda Inteligente** - Calendário mensal/semanal/diário com drag & drop
- **CRM de Clientes** - Cadastro, histórico, preferências, anotações
- **Controle Financeiro** - Receitas, despesas, comissões automáticas
- **Catálogo de Serviços** - Preços, duração, profissionais habilitados
- **IA Conversacional** - Agendamento via WhatsApp com GPT-4o-mini + Function Calling
- **Lembretes Automáticos** - 24h, 2h, manutenção, aniversário, reativação
- **Relatórios** - Faturamento, ocupação, clientes, comissões com gráficos
- **Dashboard** - KPIs, alertas, agendamentos próximos

## 🏗️ Arquitetura

```
salon-ai-crm/
├── apps/
│   ├── worker/           # Cloudflare Worker (Backend/API)
│   │   ├── src/
│   │   │   ├── routes/       # webhook, api, cron
│   │   │   ├── handlers/     # appointments, clients, services, finance, reports, ai, etc
│   │   │   ├── services/     # ai-functions, ai-prompt, whatsapp, cron jobs
│   │   │   ├── middleware/   # auth, error-handler, rate-limiter
│   │   │   ├── db/           # migrations SQL (D1)
│   │   │   └── index.ts      # Entry point (Hono)
│   │   ├── wrangler.toml
│   │   └── package.json
│   │
│   └── dashboard/        # React + Vite + Tailwind (Frontend)
│       ├── src/
│       │   ├── pages/        # Dashboard, Agenda, Clientes, Financeiro, Serviços, Relatórios, IA Chat, Config
│       │   ├── components/   # UI, Calendar, AppointmentCard, AppointmentModal
│       │   ├── contexts/     # AuthContext
│       │   ├── services/     # api.ts (cliente tipado)
│       │   └── styles/       # globals.css + Tailwind
│       └── package.json
│
├── packages/
│   └── shared/           # Código compartilhado
│       ├── types/          # database.ts, api.ts
│       ├── validators/     # appointment.ts, client.ts, service.ts
│       └── constants/      # index.ts
│
├── docker-compose.yml    # Evolution API + PostgreSQL + Redis
├── turbo.json            # Turborepo config
├── package.json          # Root workspace (pnpm)
└── pnpm-workspace.yaml
```

## 🚀 Quick Start

### Pré-requisitos

- Node.js 20+
- pnpm 9+
- Docker + Docker Compose
- Cloudflare account (para deploy)
- OpenAI API Key
- Evolution API (WhatsApp)

### Desenvolvimento Local

```bash
# 1. Clone e instale dependências
git clone <repo>
cd salon-ai-crm
pnpm install

# 2. Configure variáveis de ambiente
cp .env.example .env
# Edite .env com suas chaves

# 3. Suba Evolution API + PostgreSQL + Redis
docker-compose up -d

# 4. Acesse Evolution API Manager
# http://localhost:8080/manager
# Crie instância "salon-crm" e conecte WhatsApp

# 5. Configure webhook na Evolution API
# URL: http://host.docker.internal:8787/webhook/whatsapp
# Secret: (o mesmo do .env WEBHOOK_SECRET)

# 6. Inicie desenvolvimento
pnpm dev
```

### URLs de Desenvolvimento

- **Dashboard**: http://localhost:5173
- **Worker API**: http://localhost:8787
- **Evolution API Manager**: http://localhost:8080/manager

## 🔧 Configuração WhatsApp (Evolution API)

1. Acesse http://localhost:8080/manager
2. Crie instância: `salon-crm`
3. Conecte WhatsApp escaneando QR Code
3. Configure webhook:
   - URL: `https://seu-worker.workers.dev/webhook/whatsapp` (produção) ou `http://host.docker.internal:8787/webhook/whatsapp` (local)
   - Events: `messages.upsert`, `connection.update`, `qr.updated`
   - Secret: `WEBHOOK_SECRET` do .env

## ☁️ Deploy na Cloudflare

### 1. Configure D1 Database
```bash
# Crie database
wrangler d1 create salon-crm-prod

# Execute migrations
wrangler d1 migrations apply salon-crm-prod --remote
```

### 2. Configure KV Namespace
```bash
wrangler kv:namespace create "CACHE"
wrangler kv:namespace create "CACHE" --preview
```

### 3. Configure Secrets
```bash
wrangler secret put OPENAI_API_KEY
wrangler secret put EVOLUTION_API_KEY
wrangler secret put JWT_SECRET
wrangler secret put WEBHOOK_SECRET
```

### 4. Deploy
```bash
# Worker
pnpm deploy:worker

# Dashboard (Cloudflare Pages)
pnpm deploy:dashboard
```

### Cloudflare Pages build settings

For a Git-connected Pages project, configure:

- **Root directory:** `/`
- **Build command:** `pnpm --filter @salon-crm/dashboard build`
- **Build output directory:** `apps/dashboard/dist`
- **Package manager:** pnpm 9 (the repository pins `pnpm@9.6.0`)

Keep the repository root as the build root so pnpm can resolve the workspace and the dashboard's shared package. The dashboard build runs Vite directly; TypeScript diagnostics are available separately with `pnpm --filter @salon-crm/dashboard typecheck`.

## 📊 Stack Tecnológica

| Camada | Tecnologia |
|--------|------------|
| **Backend** | Cloudflare Workers + Hono |
| **Database** | Cloudflare D1 (SQLite) |
| **Cache/Queue** | Cloudflare KV + Cron Triggers |
| **Frontend** | React 18 + Vite + Tailwind CSS |
| **State** | TanStack Query + Zustand |
| **Charts** | Recharts |
| **Calendar** | react-big-calendar |
| **Forms** | React Hook Form + Zod |
| **WhatsApp** | Evolution API |
| **IA** | OpenAI GPT-4o-mini + Function Calling |
| **Deploy** | Cloudflare Workers + Pages |
| **Monorepo** | Turborepo + pnpm Workspaces |

## 📁 Estrutura de Pastas Principais

### Worker (Backend)
```
apps/worker/src/
├── index.ts              # Entry point Hono
├── routes/
│   ├── webhook.ts        # Webhook Evolution API
│   ├── api.ts            # REST API routes
│   └── cron.ts           # Cron jobs endpoints
├── handlers/             # Business logic por módulo
├── services/
│   ├── ai-functions.ts   # 8 functions para OpenAI
│   ├── ai-prompt.ts      # System prompt dinâmico
│   ├── whatsapp.ts       # Evolution API client
│   └── cron/             # Jobs agendados
├── middleware/           # auth, rate-limiter, error-handler
└── db/migrations/        # SQL migrations D1
```

### Dashboard (Frontend)
```
apps/dashboard/src/
├── pages/                # Páginas completas
├── components/
│   ├── ui/               # Button, Input, Select, Modal, Card, Badge
│   ├── calendar/         # Calendar (Month/Week/Day)
│   └── appointments/     # AppointmentCard, AppointmentModal
├── contexts/             # AuthContext
├── services/api.ts       # Cliente API tipado
└── utils/format.ts       # Helpers de formatação
```

### Shared (Compartilhado)
```
packages/shared/src/
├── types/
│   ├── database.ts       # Types do banco (D1)
│   └── api.ts            # Types da API (request/response)
├── validators/           # Zod schemas
│   ├── appointment.ts
│   ├── client.ts
│   └── service.ts
└── constants/index.ts    # Configurações, cores, templates, errors
```

## 🤖 IA - Function Calling

O sistema usa **8 functions** para a IA operar no banco:

| Function | Descrição |
|----------|-----------|
| `check_availability` | Consulta horários livres |
| `create_appointment` | Cria agendamento |
| `reschedule_appointment` | Reagenda |
| `cancel_appointment` | Cancela |
| `get_client_info` | Busca cliente por telefone |
| `get_upcoming_appointments` | Próximos agendamentos |
| `get_service_catalog` | Catálogo serviços/preços |
| `register_payment` | Registra pagamento |

## ⏰ Cron Jobs Agendados

| Job | Frequência | Descrição |
|-----|------------|-----------|
| Lembretes 24h/2h | 15 min | Envia templates WhatsApp |
| Alerta Manutenção | Diário 09:00 | 18 dias pós alongamento |
| No-Show Detection | Diário 06:00 | Marca faltas |
| Resumo Diário | Diário 09:00 | Envia para admin |
| Aniversários | Diário 09:00 | Parabéns + cupom |
| Reativação | Seg 09:00 | Clientes > 45 dias |
| Comissões | Dia 1 00:00 | Calcula mês anterior |

## 📝 Templates WhatsApp (Meta Business)

Configure estes templates no Meta Business Manager:

- `lembrete_24h` (UTILITY)
- `lembrete_2h` (UTILITY)
- `confirmacao_agendamento` (UTILITY)
- `cancelamento_agendamento` (UTILITY)
- `alerta_manutencao` (MARKETING)
- `parabens_aniversario` (MARKETING)
- `reativacao_cliente` (MARKETING)

## 🔐 Autenticação

- **Magic Link** via e-mail (sem senhas)
- JWT com expiração 7 dias
- Roles: `admin` (acesso total) | `professional` (próprios dados)

## 📦 Scripts Úteis

```bash
# Desenvolvimento
pnpm dev                    # Worker + Dashboard
pnpm dev:worker             # Apenas Worker
pnpm dev:dashboard          # Apenas Dashboard

# Database
pnpm db:migrate             # Aplica migrations remoto
pnpm db:migrate:local       # Aplica migrations local
pnpm db:studio              # Abre D1 studio

# Build/Deploy
pnpm build                  # Build tudo
pnpm deploy:worker          # Deploy Worker
pnpm deploy:dashboard       # Deploy Pages

# Qualidade
pnpm lint                   # ESLint
pnpm typecheck              # TypeScript check
pnpm test                   # Vitest
```

## 📄 Licença

MIT License - veja [LICENSE](LICENSE) para detalhes.

---

**Desenvolvido com ❤️ para salões de manicure modernos**