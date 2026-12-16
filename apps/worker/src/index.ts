/**
 * Salon AI CRM - Cloudflare Worker Entry Point
 *
 * Rotas:
 * - POST /webhook/whatsapp     - Webhook da Evolution API
 * - GET  /api/*                - REST API para Dashboard
 * - GET  /assets/*             - Dashboard estático (SPA)
 * - CRON triggers              - Jobs agendados (lembretes, comissões, etc)
 */

import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { prettyJSON } from 'hono/pretty-json';
import { HTTPException } from 'hono/http-exception';
import { jwt } from 'hono/jwt';

// Importar rotas
import { webhookRoutes } from './routes/webhook';
import { apiRoutes } from './routes/api';
import { cronRoutes } from './routes/cron';

// Importar middlewares
import { authMiddleware } from './middleware/auth';
import { errorHandler } from './middleware/error-handler';
import { rateLimiter } from './middleware/rate-limiter';

// Types para bindings do Cloudflare
type Bindings = {
  DB: D1Database;
  CACHE: KVNamespace;
  ASSETS: Fetcher;
  OPENAI_API_KEY: string;
  EVOLUTION_API_KEY: string;
  EVOLUTION_API_URL: string;
  EVOLUTION_INSTANCE: string;
  WEBHOOK_SECRET: string;
  JWT_SECRET: string;
  ADMIN_PHONE: string;
  APP_URL: string;
  TIMEZONE: string;
};

type Variables = {
  user: {
    id: string;
    role: 'admin' | 'professional';
    professional_id: string;
  };
};

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// ============================================
// GLOBAL MIDDLEWARE
// ============================================

app.use('*', logger());
app.use('*', prettyJSON());
app.use('*', cors({
  origin: ['https://salon-crm.pages.dev', 'http://localhost:5173'],
  allowHeaders: ['Content-Type', 'Authorization'],
  allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  credentials: true,
}));

// Rate limiting global (exceto webhook)
app.use('/api/*', rateLimiter({ max: 100, windowMs: 60_000 }));

// ============================================
// HEALTH CHECK
// ============================================

app.get('/health', (c) => {
  return c.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '0.1.0',
    environment: c.env.ENVIRONMENT || 'development',
  });
});

// ============================================
// WEBHOOK ROUTES (sem auth, com validação de secret)
// ============================================

app.route('/webhook', webhookRoutes);

// ============================================
// API ROUTES (com auth JWT)
// ============================================

// Middleware de autenticação para /api/*
app.use('/api/*', authMiddleware);

app.route('/api', apiRoutes);

// ============================================
// CRON ROUTES (internas, chamadas pelo Cloudflare)
// ============================================

app.route('/cron', cronRoutes);

// ============================================
// ASSETS (Dashboard SPA)
// ============================================

// Servir assets estáticos do dashboard
app.get('/assets/*', async (c) => {
  return c.env.ASSETS.fetch(c.req.raw);
});

// SPA fallback - servir index.html para rotas não-API
app.get('*', async (c) => {
  const url = new URL(c.req.url);
  // Não interceptar rotas de API, webhook, cron, health
  if (url.pathname.startsWith('/api/') ||
      url.pathname.startsWith('/webhook/') ||
      url.pathname.startsWith('/cron/') ||
      url.pathname === '/health') {
    return c.notFound();
  }

  // Servir index.html do dashboard
  const indexRequest = new Request(new URL('/index.html', c.req.url), c.req.raw);
  return c.env.ASSETS.fetch(indexRequest);
});

// ============================================
// ERROR HANDLING
// ============================================

app.onError(errorHandler);

// ============================================
// NOT FOUND
// ============================================

app.notFound((c) => {
  return c.json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'Rota não encontrada',
      status_code: 404,
    },
  }, 404);
});

export default app;
export type { Bindings, Variables };