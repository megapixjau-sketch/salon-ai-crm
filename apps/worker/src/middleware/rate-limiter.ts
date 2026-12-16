/**
 * Rate Limiter Middleware usando KV como store
 * Limita requisições por IP/user em janelas de tempo
 */

import type { Bindings, Variables } from '../index';

interface RateLimitOptions {
  max: number;           // Máximo de requisições
  windowMs: number;      // Janela em milissegundos
  keyPrefix?: string;    // Prefixo para chave KV
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
}

interface RateLimitInfo {
  count: number;
  resetTime: number;     // Unix timestamp em ms
}

export function rateLimiter(options: RateLimitOptions) {
  const {
    max,
    windowMs,
    keyPrefix = 'ratelimit',
    skipSuccessfulRequests = false,
    skipFailedRequests = false,
  } = options;

  return async function rateLimiterMiddleware(c: any, next: () => Promise<void>) {
    const kv = c.env.CACHE;

    // Identificar cliente: user ID se autenticado, senão IP
    const user = c.get('user');
    const ip = c.req.header('CF-Connecting-IP') ||
               c.req.header('X-Forwarded-For')?.split(',')[0]?.trim() ||
               'unknown';

    const identifier = user ? `user:${user.id}` : `ip:${ip}`;
    const key = `${keyPrefix}:${identifier}`;

    const now = Date.now();
    const windowStart = now - windowMs;

    try {
      // Buscar dados atuais do KV
      const stored = await kv.get<RateLimitInfo>(key, { type: 'json' });

      let info: RateLimitInfo = stored || { count: 0, resetTime: now + windowMs };

      // Resetar se janela expirou
      if (now > info.resetTime) {
        info = { count: 0, resetTime: now + windowMs };
      }

      // Verificar limite
      if (info.count >= max) {
        const retryAfter = Math.ceil((info.resetTime - now) / 1000);

        return c.json({
          success: false,
          error: {
            code: 'RATE_LIMITED',
            message: 'Muitas requisições. Tente novamente mais tarde.',
            status_code: 429,
            details: { retry_after: retryAfter },
          },
        }, 429, {
          'Retry-After': retryAfter.toString(),
          'X-RateLimit-Limit': max.toString(),
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': Math.ceil(info.resetTime / 1000).toString(),
        });
      }

      // Incrementar contador
      info.count += 1;
      await kv.put(key, JSON.stringify(info), { expirationTtl: Math.ceil(windowMs / 1000) + 10 });

      // Headers de rate limit
      c.header('X-RateLimit-Limit', max.toString());
      c.header('X-RateLimit-Remaining', (max - info.count).toString());
      c.header('X-RateLimit-Reset', Math.ceil(info.resetTime / 1000).toString());

      // Se configurado para pular requests bem-sucedidos/falhos, usar response hook
      // (Hono não tem response hook nativo simples, então contamos na entrada)

      await next();
    } catch (error) {
      // Se KV falhar, permitir request (fail open) mas logar
      console.error('Rate limiter error (fail open):', error);
      await next();
    }
  };
}

/**
 * Rate limiter específico para webhook (mais permissivo)
 */
export const webhookRateLimiter = rateLimiter({
  max: 1000,
  windowMs: 60_000, // 1000 req/min
  keyPrefix: 'ratelimit:webhook',
});

/**
 * Rate limiter para auth (mais restritivo)
 */
export const authRateLimiter = rateLimiter({
  max: 10,
  windowMs: 15 * 60 * 1000, // 10 req/15min
  keyPrefix: 'ratelimit:auth',
});

/**
 * Rate limiter para API geral
 */
export const apiRateLimiter = rateLimiter({
  max: 100,
  windowMs: 60_000, // 100 req/min
  keyPrefix: 'ratelimit:api',
});

/**
 * Rate limiter para IA (muito restritivo - custo)
 */
export const aiRateLimiter = rateLimiter({
  max: 30,
  windowMs: 60_000, // 30 req/min
  keyPrefix: 'ratelimit:ai',
});