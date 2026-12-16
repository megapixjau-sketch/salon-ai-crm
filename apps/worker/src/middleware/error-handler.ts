/**
 * Global Error Handler
 * Padroniza respostas de erro em toda a aplicação
 */

import { HTTPException } from 'hono/http-exception';
import { ZodError } from 'zod';
import type { Bindings, Variables } from '../index';
import { ERROR_CODES, ERROR_STATUS_MAP } from '@salon-crm/shared/constants';

export function errorHandler(err: Error, c: any): Response {
  const requestId = crypto.randomUUID();
  const timestamp = new Date().toISOString();

  // Log do erro (em produção, enviar para Sentry/Logtail)
  console.error(`[ERROR] ${requestId} | ${err.name}: ${err.message}`, {
    stack: err.stack,
    path: c.req.path,
    method: c.req.method,
    user: c.get('user')?.id,
  });

  // HTTPException do Hono (ex: c.json(..., 404) ou throw new HTTPException(404))
  if (err instanceof HTTPException) {
    return c.json({
      success: false,
      error: {
        code: err.status === 404 ? 'NOT_FOUND' : 'HTTP_ERROR',
        message: err.message,
        status_code: err.status,
      },
      meta: { requestId, timestamp },
    }, err.status);
  }

  // ZodError (validação de schema)
  if (err instanceof ZodError) {
    const issues = err.errors.map((e) => ({
      field: e.path.join('.'),
      message: e.message,
      code: e.code,
    }));

    return c.json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Dados de entrada inválidos',
        status_code: 400,
        details: { issues },
      },
      meta: { requestId, timestamp },
    }, 400);
  }

  // Erro de banco de dados D1
  if (err.name === 'D1Error' || err.message?.includes('D1')) {
    return c.json({
      success: false,
      error: {
        code: 'DATABASE_ERROR',
        message: 'Erro interno do banco de dados',
        status_code: 500,
      },
      meta: { requestId, timestamp },
    }, 500);
  }

  // Erro de API externa (OpenAI, Evolution API)
  if (err.name === 'APIError' || err.message?.includes('API')) {
    return c.json({
      success: false,
      error: {
        code: 'EXTERNAL_API_ERROR',
        message: 'Erro ao comunicar com serviço externo',
        status_code: 502,
      },
      meta: { requestId, timestamp },
    }, 502);
  }

  // Erro genérico não tratado
  const statusCode = 500;
  const errorCode = ERROR_CODES.INTERNAL_ERROR;

  // Em desenvolvimento, retorna detalhes do erro
  const isDev = c.env.ENVIRONMENT !== 'production';

  return c.json({
    success: false,
    error: {
      code: errorCode,
      message: isDev ? err.message : 'Erro interno do servidor',
      status_code: statusCode,
      details: isDev ? { stack: err.stack } : undefined,
    },
    meta: { requestId, timestamp },
  }, statusCode);
}

/**
 * Helper para criar erros tipados
 */
export class AppError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly details?: Record<string, any>;

  constructor(code: keyof typeof ERROR_CODES, message?: string, details?: Record<string, any>) {
    super(message || ERROR_CODES[code]);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = ERROR_STATUS_MAP[code] || 500;
    this.details = details;
  }
}

// Factory functions para erros comuns
export const Errors = {
  unauthorized: (message = 'Não autorizado') => new AppError('UNAUTHORIZED', message),
  forbidden: (message = 'Acesso negado') => new AppError('FORBIDDEN', message),
  notFound: (resource = 'Recurso', message?: string) => new AppError('NOT_FOUND', message || `${resource} não encontrado`),
  conflict: (message = 'Conflito de dados') => new AppError('CONFLICT', message),
  validation: (message = 'Dados inválidos', details?: any) => new AppError('VALIDATION_ERROR', message, details),
  businessRule: (code: keyof typeof ERROR_CODES, message?: string) => new AppError(code, message),
  internal: (message = 'Erro interno', details?: any) => new AppError('INTERNAL_ERROR', message, details),
  externalApi: (service: string, message?: string) => new AppError('EXTERNAL_API_ERROR', `${service}: ${message || 'Erro na API externa'}`),
};