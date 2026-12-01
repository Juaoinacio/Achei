# Hardening de Segurança (VETO) & Otimizações de UX 60fps — Backend Achei

Este documento consolida todas as intervenções de segurança crítica, conformidade LGPD e otimizações de performance e UX realizadas no backend do projeto **Achei Unochapecó**.

---

## 1. Segurança Obrigatória (VETO de Produção Resolvido)

| Código | Área | Descrição da Correção Implementada |
|---|---|---|
| **SEC-01** | **Segredos e Credenciais** | Credenciais reais do Cloudinary, credenciais de banco e `JWT_SECRET` foram substituídas por variáveis de ambiente e placeholders seguros (`${CLOUDINARY_CLOUD_NAME}`, `${CLOUDINARY_API_KEY}`, `${CLOUDINARY_API_SECRET}`, `${JWT_SECRET}`, `change-me-in-env`) em `docker-compose.yml`, `backend/docker-compose.yml` e `backend/.env.example`. Em `backend/src/utils/jwt.ts`, o fallback para chave padrão é bloqueado em produção: se `NODE_ENV === 'production'` e `JWT_SECRET` estiver ausente ou tiver menos de 32 caracteres, o backend aborta o boot imediatamente. O `.gitignore` cobre qualquer variação de `.env`. |
| **SEC-02** | **CORS Estrito** | O callback permissivo `callback(null, true)` foi eliminado em `backend/src/server.ts`. As requisições agora são filtradas rigorosamente contra uma whitelist configurável via variável de ambiente `ALLOWED_ORIGINS` (default de dev: `http://localhost:5173,http://localhost:3000`). Origens não permitidas em produção são rejeitadas com status HTTP 403 e código semântico `UNAUTHORIZED_ORIGIN`. |
| **SEC-03 & SEC-06** | **PIN de Retirada Seguro** | Em `backend/src/controllers/claim.controller.ts`, o PIN de 6 dígitos agora é gerado exclusivamente com `crypto.randomInt(100000, 1000000)`. O código é armazenado no banco **apenas em hash** (`bcryptjs`). Os campos `code` e `securityCode` foram removidos de todas as projeções de listagem e detalhes (`listByItem`, `getById`, feed). O PIN em texto claro é entregue **uma única vez** no retorno da aprovação (`PATCH /api/claims/:id/review`) e notificado de forma confidencial ao solicitante. A confirmação de retirada em `POST /api/claims/:id/confirm` utiliza comparação criptográfica em tempo constante (`bcrypt.compare` / `crypto.timingSafeEqual`) em transação atômica (`$transaction`), com limite estrito de 3 tentativas (`maxAttempts: 3`). |
| **SEC-04 & SEC-09** | **Upload Seguro (Magic Bytes + 5MB)** | Em `upload.routes.ts`, o middleware de upload foi alterado para exigir autenticação obrigatória (`authMiddleware`). O upload rejeita terminantemente arquivos SVG (`image/svg+xml`) para evitar ataques de Stored XSS. O buffer é validado via assinatura binária real (*magic bytes*): JPEG (`FF D8 FF`), PNG (`89 50 4E 47`) e WebP (`RIFF ... WEBP`). Foi reforçado o limite máximo de 5MB por arquivo no Multer e na validação em memória. |
| **SEC-05** | **Rate Limiting** | Implementado rate limiting com `express-rate-limit` padronizado com código de erro `RATE_LIMIT_EXCEEDED`: <br>• `/api/auth/login` e `/api/auth/register`: 10 req / 15 min por IP;<br>• `/api/upload`: 20 req / 15 min por IP;<br>• `/api/claims/:id/confirm`: 5 tentativas / 15 min por par `IP + claimId`. |
| **SEC-08** | **Privacidade & LGPD** | O campo `email: true` foi removido de todas as projeções públicas de `author` em listagens, feed, detalhes e itens salvos, protegendo a privacidade dos estudantes e funcionários. |
| **SEC-11** | **Headers HTTP com Helmet** | Adicionado o middleware `helmet()` em `backend/src/server.ts` para proteção contra MIME-sniffing (`X-Content-Type-Options: nosniff`), clickjacking (`X-Frame-Options`), e políticas modernas de segurança. |

---

## 2. Otimizações de UX 60fps & Contratos Enxutos

### 2.1 Miniaturas e Otimização Cloudinary (`cloudinary.service.ts`)
- **Feed e Cards**: Geração automática de URL otimizada com transformações `f_auto,q_auto,w_600,c_limit` (formato automático AVIF/WebP, compressão perceptual inteligente e limite de largura de 600px).
- **Miniaturas Quadradas (`thumbnailUrl`)**: Geração de miniaturas ultra-rápidas para listas e avatares com `f_auto,q_auto,c_fill,g_auto,w_250,h_250` (corte focado em IA).
- **Retrocompatibilidade**: O campo `photoUrl` original é mantido com a versão otimizada, e o novo campo `thumbnailUrl` é injetado diretamente nos DTOs de resposta de `/api/upload` e `/api/items`.

### 2.2 Índices Compostos no PostgreSQL (`prisma/schema.prisma`)
Foram criados índices compostos cobrindo os filtros e ordenações do feed para viabilizar consultas em sub-milissegundos:
- `@@index([status, type, createdAt(sort: Desc)])`
- `@@index([createdAt(sort: Desc)])`
- `@@index([blockId, status])`
- `@@index([categoryId, status])`

Migration associada: `backend/prisma/migrations/20261127230000_add_performance_indexes/migration.sql`.

### 2.3 Paginação por Cursor & View Compacta (`item.controller.ts`)
- **`?view=compact`**: Omite campos extensos (ex.: `description`) e retorna um `ItemCardDto` leve, otimizando o tráfego de rede e o tempo de renderização no frontend.
- **`?cursor=<id>`**: Suporte à paginação baseada em cursor para scroll infinito a 60fps sem salto de itens, devolvendo `nextCursor` e `hasMore` sem quebrar clientes que utilizam `page` e `limit`.

### 2.4 Exposição Segura de `activeClaimId` e `activeClaimStatus`
Para viabilizar a experiência do usuário de acompanhar reivindicações em tempo real sem expor dados sensíveis:
- Os campos `activeClaimId` (`string | null`) e `activeClaimStatus` (`'PENDING' | 'APPROVED' | null`) são retornados em `GET /api/items` e `GET /api/items/:id`.
- **Regra de Acesso**: Retornados **exclusivamente** para:
  1. O autor da postagem do item;
  2. O estudante que submeteu a claim ativa;
  3. Usuários com perfil `STAFF_PORTARIA` ou `ADMIN`.
- Para usuários anônimos ou terceiros não envolvidos, os campos retornam sempre `null`.
- Sob nenhuma circunstância `code` ou `securityCode` são expostos.

### 2.5 Padronização de Códigos Semânticos de Erro 4xx
Todas as respostas de erro críticas agora possuem o campo `code` estável acompanhado de `message` e `error` legíveis para disparar micro-animações reativas no Frontend:
- `INVALID_PIN`: Código PIN incorreto ou inexistente.
- `EXPIRED_PIN`: Código PIN expirado (validade de 48h).
- `PIN_ATTEMPTS_EXCEEDED`: Esgotado o limite de 3 tentativas incorretas.
- `DUPLICATE_CLAIM`: Solicitação duplicada para o mesmo item por um mesmo usuário.
- `INVALID_FILE_TYPE`: Arquivo não permitido (rejeição de SVG ou magic bytes inválidos).
- `FILE_TOO_LARGE`: Arquivo enviado excede o limite máximo de 5MB.
- `UNAUTHORIZED_ORIGIN`: Origem rejeitada pela política de CORS.
- `RATE_LIMIT_EXCEEDED`: Limite de taxa de requisições excedido.

---

## 3. Compatibilidade e Resolução de Problemas em CI (`BUG-02`)

- **`prisma.config.ts`**: Atualizado para que a ausência da variável `DATABASE_URL` em ambientes limpos de CI não resulte em `PrismaConfigEnvError`. O comando `npx prisma generate` executa com sucesso sem exigir um banco de dados ativo.

---

## 4. Verificação e Testes

A suíte automatizada foi construída em `backend/tests/security-performance.test.ts` utilizando o test runner nativo do Node.js 24 (`node:test` e `node:assert/strict` com `tsx`):
- **24 testes unitários e de integração** cobrindo todos os requisitos de segurança, CORS, upload 5MB, PIN hashing, activeClaimId e códigos semânticos.
- **100% dos testes aprovados** sem falhas.
- **TypeScript build (`npm run build`) e typecheck (`npm run typecheck`)** 100% limpos, sem qualquer aviso ou erro.
