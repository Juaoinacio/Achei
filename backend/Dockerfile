# ─── Build & Runtime Stage (Node 20 Slim + OpenSSL para Prisma Engine) ─────────
FROM node:20-slim

# Instala OpenSSL necessário para o Prisma Engine rodar no Linux
RUN apt-get update -y && \
    apt-get install -y --no-install-recommends openssl ca-certificates && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copia manifests e schema do Prisma primeiro (otimiza cache do Docker)
COPY package*.json ./
COPY prisma.config.ts ./
COPY prisma ./prisma/

# Instala dependências de forma reproduzível
RUN npm ci

# Gera o Prisma Client para o ambiente Linux
RUN npx prisma generate

# Copia o código-fonte da API e compila o TypeScript
COPY . .
RUN npm run build

# Variáveis padrão (Render injeta PORT automaticamente)
ENV NODE_ENV=production
ENV PORT=3333

EXPOSE 3333

# Ao iniciar: aplica migrations pendentes, garante seed institucional e sobe a API
CMD ["sh", "-c", "npx prisma migrate deploy && npx tsx prisma/seed.ts && node dist/server.js"]
