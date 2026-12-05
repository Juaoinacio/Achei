import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { apiRoutes } from './routes';
import { errorMiddleware, AppError } from './middlewares/error.middleware';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3333;

// Confia no proxy reverso em produção (Render) para req.ip e rate limiting por cliente real
app.set('trust proxy', 1);

export function getAllowedOrigins(): string[] {
  const envOrigins = process.env.ALLOWED_ORIGINS || process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:3000';
  return envOrigins
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

// SEC-11: Headers HTTP com Helmet
app.use(helmet());

// SEC-02: CORS Estrito com Whitelist
app.use(
  cors({
    origin: (origin, callback) => {
      // Permite requisições sem origin (mobile apps nativos, curl, SSR)
      if (!origin) return callback(null, true);

      const allowedOrigins = getAllowedOrigins();
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      // Em desenvolvimento e testes, aceita qualquer porta localhost ou 127.0.0.1
      if (
        process.env.NODE_ENV !== 'production' &&
        (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:'))
      ) {
        return callback(null, true);
      }

      return callback(new AppError(`Origem ${origin} não permitida pela política de CORS.`, 403, 'UNAUTHORIZED_ORIGIN'));
    },
    credentials: true,
  })
);

app.use(express.json());

// Healthcheck
app.get('/', (_req, res) => {
  res.json({
    name: 'Achei Unochapecó API',
    status: 'online',
    version: '1.0.0',
    documentation: '/api/v1',
  });
});

// Main API routes
app.use('/api/v1', apiRoutes);

// Global Error Handler
app.use(errorMiddleware);

if (process.env.NODE_ENV !== 'test' && !process.argv.some((arg) => arg.includes('test'))) {
  app.listen(PORT, () => {
    console.log(`🚀 Servidor Achei Unochapecó rodando em http://localhost:${PORT}`);
    console.log(`📡 Endpoints disponíveis em http://localhost:${PORT}/api/v1`);
  });
}

export { app };
