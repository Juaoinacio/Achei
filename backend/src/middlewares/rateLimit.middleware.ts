import rateLimit from 'express-rate-limit';
import { Request, Response } from 'express';

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 10, // máximo 10 tentativas com falha por IP
  skipSuccessfulRequests: true, // não penaliza logins bem-sucedidos
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req: Request, res: Response) => {
    res.status(429).json({
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Muitas tentativas de autenticação detectadas. Tente novamente em 15 minutos.',
      error: 'Muitas tentativas de autenticação detectadas. Tente novamente em 15 minutos.',
    });
  },
});

export const uploadRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 20, // máximo 20 uploads por IP
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req: Request, res: Response) => {
    res.status(429).json({
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Limite de upload de imagens excedido. Tente novamente em 15 minutos.',
      error: 'Limite de upload de imagens excedido. Tente novamente em 15 minutos.',
    });
  },
});

export const confirmClaimRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 5, // máx 5 tentativas por IP + claimId
  standardHeaders: true,
  legacyHeaders: false,
  validate: { keyGeneratorIpFallback: false },
  keyGenerator: (req: Request) => {
    const claimId = req.params.id || '';
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    return `${ip}:${claimId}`;
  },
  handler: (_req: Request, res: Response) => {
    res.status(429).json({
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Limite de tentativas de confirmação de PIN excedido para esta solicitação. Tente novamente em 15 minutos.',
      error: 'Limite de tentativas de confirmação de PIN excedido para esta solicitação. Tente novamente em 15 minutos.',
    });
  },
});
