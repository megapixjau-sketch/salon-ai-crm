/**
 * Middleware de Autenticação JWT
 * Valida token nos headers Authorization: Bearer <token>
 */

import { jwtVerify } from 'jose';
import type { Bindings, Variables } from '../index';

export async function authMiddleware(
  c: any,
  next: () => Promise<void>
): Promise<void> {
  const authHeader = c.req.header('Authorization');

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Token de autorização não fornecido',
        status_code: 401,
      },
    }, 401);
  }

  const token = authHeader.slice(7); // Remove "Bearer "

  try {
    const secret = new TextEncoder().encode(c.env.JWT_SECRET);
    const { payload } = await jwtVerify(token, secret, {
      issuer: 'salon-ai-crm',
      audience: 'dashboard',
    });

    // Verificar se o token não expirou (jose faz isso automaticamente)
    // Adicionar usuário ao contexto
    c.set('user', {
      id: payload.sub as string,
      role: payload.role as 'admin' | 'professional',
      professional_id: payload.professional_id as string,
    });

    await next();
  } catch (error) {
    console.error('JWT verification failed:', error);

    if (error instanceof Error && error.name === 'JWTExpired') {
      return c.json({
        success: false,
        error: {
          code: 'TOKEN_EXPIRED',
          message: 'Token expirado. Faça login novamente.',
          status_code: 401,
        },
      }, 401);
    }

    return c.json({
      success: false,
      error: {
        code: 'TOKEN_INVALID',
        message: 'Token inválido ou malformado',
        status_code: 401,
      },
    }, 401);
  }
}

/**
 * Middleware opcional - não falha se não tiver token, mas popula user se tiver
 */
export async function optionalAuthMiddleware(
  c: any,
  next: () => Promise<void>
): Promise<void> {
  const authHeader = c.req.header('Authorization');

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    await next();
    return;
  }

  const token = authHeader.slice(7);

  try {
    const secret = new TextEncoder().encode(c.env.JWT_SECRET);
    const { payload } = await jwtVerify(token, secret, {
      issuer: 'salon-ai-crm',
      audience: 'dashboard',
    });

    c.set('user', {
      id: payload.sub as string,
      role: payload.role as 'admin' | 'professional',
      professional_id: payload.professional_id as string,
    });
  } catch {
    // Token inválido, mas continua sem user
  }

  await next();
}

/**
 * Middleware para verificar se é admin
 */
export function requireAdmin(c: any, next: () => Promise<void>): Promise<void> {
  const user = c.get('user');

  if (!user || user.role !== 'admin') {
    return c.json({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'Acesso restrito a administradores',
        status_code: 403,
      },
    }, 403);
  }

  return next();
}

/**
 * Middleware para verificar se profissional só acessa seus próprios dados
 */
export function requireOwnDataOrAdmin(c: any, next: () => Promise<void>): Promise<void> {
  const user = c.get('user');
  const professionalId = c.req.param('professional_id') ||
                         c.req.query('professional_id') ||
                         c.req.query('professionalId');

  if (user.role === 'admin') {
    return next();
  }

  if (professionalId && professionalId !== user.professional_id) {
    return c.json({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'Você só pode acessar seus próprios dados',
        status_code: 403,
      },
    }, 403);
  }

  return next();
}

/**
 * Gerar token JWT
 */
export async function generateToken(
  user: { id: string; role: 'admin' | 'professional'; professional_id: string },
  secret: string,
  expiresIn = '7d'
): Promise<string> {
  const { SignJWT } = await import('jose');

  const now = Math.floor(Date.now() / 1000);
  const exp = now + parseDuration(expiresIn);

  return new SignJWT({
    sub: user.id,
    role: user.role,
    professional_id: user.professional_id,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt(now)
    .setExpirationTime(exp)
    .setIssuer('salon-ai-crm')
    .setAudience('dashboard')
    .sign(new TextEncoder().encode(secret));
}

function parseDuration(str: string): number {
  const match = str.match(/^(\d+)([smhd])$/);
  if (!match) return 7 * 24 * 60 * 60; // 7 dias default

  const value = parseInt(match[1]);
  const unit = match[2];

  switch (unit) {
    case 's': return value;
    case 'm': return value * 60;
    case 'h': return value * 60 * 60;
    case 'd': return value * 24 * 60 * 60;
    default: return 7 * 24 * 60 * 60;
  }
}