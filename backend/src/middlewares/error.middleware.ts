import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export class AppError extends Error {
  public statusCode: number;
  public code?: string;

  constructor(message: string, statusCode = 400, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export function errorMiddleware(err: any, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      message: err.message,
      error: err.message,
      ...(err.code ? { code: err.code } : {}),
    });
    return;
  }

  // Tratamento específico de erro de CORS
  if (err?.message?.includes('CORS') || err?.code === 'UNAUTHORIZED_ORIGIN') {
    res.status(403).json({
      code: 'UNAUTHORIZED_ORIGIN',
      message: err.message || 'Origem não permitida pela política de CORS.',
      error: err.message || 'Origem não permitida pela política de CORS.',
    });
    return;
  }

  if (err instanceof ZodError) {
    const formattedErrors = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      message: 'Erro de validação dos dados de entrada.',
      error: 'Erro de validação dos dados de entrada.',
      errors: formattedErrors,
    });
    return;
  }

  console.error('Unhandled internal error:', err);
  res.status(500).json({
    code: 'INTERNAL_SERVER_ERROR',
    message: 'Ocorreu um erro interno inesperado no servidor.',
    error: 'Ocorreu um erro interno inesperado no servidor.',
  });
}
