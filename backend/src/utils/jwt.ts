import jwt from 'jsonwebtoken';
import { UserRole } from '@prisma/client';

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  const isProduction = process.env.NODE_ENV === 'production';

  if (isProduction) {
    if (!secret || secret.trim().length < 32) {
      throw new Error('[FATAL] JWT_SECRET must be configured and at least 32 characters long in production.');
    }
    return secret;
  }

  // Em dev/test, permite fallback explicitamente marcado como não seguro para produção
  return secret || 'dev-only-fallback-secret-achei-unochapeco-2026-insecure';
}

// SEC-01: Validação de inicialização em produção para evitar boot com segredo ausente ou inseguro
if (process.env.NODE_ENV === 'production') {
  getJwtSecret();
}

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

export interface TokenPayload {
  id: string;
  email: string;
  role: UserRole;
}

export function generateToken(payload: TokenPayload): string {
  const secret = getJwtSecret();
  return jwt.sign(payload, secret, { expiresIn: JWT_EXPIRES_IN } as jwt.SignOptions);
}

export function verifyToken(token: string): TokenPayload {
  const secret = getJwtSecret();
  return jwt.verify(token, secret) as TokenPayload;
}

export function getTokenExpirationDate(): Date {
  // Padrão: 7 dias a partir do momento de criação
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
}
