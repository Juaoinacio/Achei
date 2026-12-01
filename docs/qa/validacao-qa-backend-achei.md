# Relatório de Validação e Testes Automatizados de QA - Backend Achei
**Data de Execução:** 28/11/2026  
**Responsável:** Agente de Validação & Testes Automatizados do BOT QA (Quality Assurance)  
**Worktree Auditada:** `C:/Users/Joao inacio/orca/workspaces/Achei/backend-audit-achei` (Branch: `Joaoinacio/backend-audit-achei`)  
**Worktree de Execução QA:** `C:/Users/Joao inacio/orca/workspaces/Achei/qa-verify-achei-be`  
**Commit Base:** `5fea8fa53939b54ba8519c237b3105d3e222e7d9`  
**Veredito Global do Backend:** **`APROVADO_PARCIAL_BACKEND`** (Backend 100% conforme; aguarda integração da Fase 2 com Frontend e chancela do BOT Segurança)

---

## 1. Resumo Executivo

A auditoria de Quality Assurance executou a validação técnica e adversarial completa do Backend do projeto `Achei`. A worktree entregue pelo Backend foi sincronizada e inspecionada de forma isolada, garantindo integridade estrita (sem modificações na worktree de origem).

Foram submetidas a teste as duas suítes automatizadas: a suíte oficial de segurança e performance entregue pelo Backend (`tests/security-performance.test.ts`) e a suíte adversarial independente de QA (`tests/qa-independent-verification.test.ts`), além da checagem de build, tipagem (`tsc --noEmit`), geração agnóstica de Prisma Client sem banco configurado (`BUG-02`) e varredura estática de segredos e LGPD.

### Veredito: **`APROVADO_PARCIAL_BACKEND`**
- **Taxa de Sucesso nos Testes:** 100% (45/45 testes passando, 0 falhas).
- **Exit Codes:** 0 em todos os comandos (`prisma generate`, `typecheck`, `build`, `test`).
- **Gates de Segurança:** Todos os 7 gates (QA-01 a QA-05, QA-07, CB-04 e Segredos/Headers) validados com sucesso.
- **Contratos UX 60fps:** Conformidade total (`thumbnailUrl` com `f_auto,q_auto`, `?view=compact`, cursor pagination, índices compostos no Prisma).

---

## 2. Matriz de Evidências dos Gates de Segurança e Contratos

| ID | Requisito / Gate | Resultado | Evidência Principal |
| :--- | :--- | :---: | :--- |
| **BUG-02** | `npx prisma generate` sem `DATABASE_URL` | **PASS** | Exit code `0`. Prisma Client gerado em 583ms sem necessidade de `.env` ou `$env:DATABASE_URL`. Fallback seguro em `prisma.config.ts`. |
| **TYPECHECK** | Verificação estática de tipos (`tsc --noEmit`) | **PASS** | Exit code `0`. Zero erros de tipagem no TypeScript 7.0.2. |
| **BUILD** | Compilação de produção (`npm run build`) | **PASS** | Exit code `0`. Limpeza `dist` e build via `tsc` concluído com sucesso. |
| **SUITE-BE** | Suíte de Segurança do Backend (`security-performance.test.ts`) | **PASS** | 25/25 testes passando, 8 suites, 0 falhas. Duração: ~7.8s. |
| **SUITE-QA** | Suíte Independente Adversarial QA (`qa-independent-verification.test.ts`) | **PASS** | 20/20 testes passando, 8 suites, 0 falhas. Duração: ~5.4s. |
| **QA-01** | CORS Hostil (`Origin: https://site-invasor.com` em `/api/users/me`) | **PASS** | HTTP 403 Forbidden com código semântico `UNAUTHORIZED_ORIGIN` em ambiente produtivo. Nenhum cabeçalho `Access-Control-Allow-Origin` retornado. |
| **QA-02** | Upload Anônimo Bloqueado (`POST /api/upload`) | **PASS** | HTTP 401 Unauthorized imediato sem cabeçalho `Authorization` ou com token inválido. |
| **QA-03** | Upload SVG/XSS, Magic Bytes & Teto 5MB | **PASS** | SVG com `<script>` rejeitado (HTTP 400); SVG com cabeçalho XML rejeitado; Payload executável disfarçado de `.jpg` rejeitado por magic bytes inválidos; Payload > 5MB rejeitado por teto de buffer e Multer. JPEG, PNG e WEBP válidos aceitos. |
| **QA-04** | Sem Vazamento de PIN + Entropia & Hashing | **PASS** | PIN gerado via `crypto.randomInt` (6 dígitos, alta entropia comprovada com >45 únicos em 50 amostras). Persistência com hash bcrypt. Projeções de `GET /api/items/:id/claims` e `GET /api/claims/:id` excluem estritamente `code` e `securityCode`. PIN retornado em texto claro apenas uma vez na aprovação imediata para o autor. |
| **QA-05 / CB-04** | Força Bruta no PIN e Rate Limit de Login | **PASS** | `confirmClaimRateLimiter` bloqueia com HTTP 429 (`RATE_LIMIT_EXCEEDED`) a partir da 6ª tentativa por `IP:claimId`. Bloqueio de negócio (`PIN_ATTEMPTS_EXCEEDED` 400) acionado em `maxAttempts`. `authRateLimiter` ativo em `/api/auth/login`, bloqueando após 10 tentativas com HTTP 429. |
| **QA-07** | LGPD e Ocultação de PII (`author.email`) | **PASS** | Projeções em `ItemController.listFeed` e `ItemController.getById` omitem explicitamente `email` do autor em listagens e detalhes públicos/anônimos. |
| **SEC-HEADERS** | Headers Defensivos via `helmet()` | **PASS** | `helmet()` ativo globalmente. Headers presentes: `X-Content-Type-Options: nosniff`, `X-Frame-Options` e CSP. |
| **SEC-SECRETS** | Varredura de Segredos Hardcoded | **PASS** | 0 segredos hardcoded encontrados em todo o diretório `backend/src/`. Credenciais Cloudinary e JWT dependem estritamente de variáveis de ambiente. `getJwtSecret()` bloqueia produção se segredo for inferior a 32 caracteres. |
| **UX-60FPS** | Contratos de Performance e UX 60fps | **PASS** | URLs de imagem injetam `f_auto,q_auto,w_600,c_limit` e `thumbnailUrl` injeta `f_auto,q_auto,c_fill,g_auto,w_250,h_250`. Suporte ao parâmetro `?view=compact`. Paginação por cursor (`cursorId`, `take: limit + 1`, `hasMore`). `activeClaimId` seguro resolvido apenas para partes autorizadas. |
| **DB-INDEXES** | Índices Compostos no Banco de Dados | **PASS** | `schema.prisma` e migration contêm índices compostos: `[status, type, createdAt(Desc)]`, `[createdAt(Desc)]`, `[blockId, status]` e `[categoryId, status]`. |

---

## 3. Relatório Detalhado por Agente Interno de QA

### Agente 1: Agente de Testes Automatizados (Baseline + Suíte Adversarial)

#### 1.1 Verificação de BUG-02 (`prisma generate` sem `DATABASE_URL`)
- **Comando Executado:**
  ```powershell
  $env:DATABASE_URL = $null
  cd "C:/Users/Joao inacio/orca/workspaces/Achei/qa-verify-achei-be/backend"
  npx prisma generate
  ```
- **Código de Saída:** `0`
- **Saída Obtida:**
  ```text
  Loaded Prisma config from prisma.config.ts.
  Prisma schema loaded from prisma\schema.prisma.
  ✔ Generated Prisma Client (v7.10.0) to .\node_modules\@prisma\client in 583ms
  ```
- **Conclusão:** O fix com fallback estático em `prisma.config.ts` (`process.env.DATABASE_URL || "postgresql://..."`) permitiu a geração correta do Prisma Client em ambiente de CI/CD ou container sem variáveis de ambiente previamente populadas.

#### 1.2 Verificação de Tipos e Build
- **Comando Typecheck:** `npm run typecheck` (`tsc --noEmit`)
  - **Código de Saída:** `0`
  - **Erros:** 0
- **Comando Build:** `npm run build` (`rimraf dist && tsc`)
  - **Código de Saída:** `0`
  - **Artefatos:** `dist/` gerado com êxito contendo todo o bundle JavaScript transpilado.

#### 1.3 Execução das Suítes de Teste
- **Comando Total:** `npm test` (`tsx --test tests/**/*.test.ts`)
- **Resultado Consolidado:**
  - **Total de Testes:** 45 testes
  - **Suítes de Teste:** 16 suítes
  - **Passando (Pass):** 45
  - **Falhas (Fail):** 0
  - **Cancelados / Pulados:** 0
  - **Duração Total:** 5.07 segundos
  - **Código de Saída:** `0`

---

### Agente 2: Agente de Auditoria de Requisitos (Veredito Objetivo e Análise Crítica)

O Agente de Auditoria de Requisitos analisou cada um dos critérios de aceite estabelecidos para a Fase 2 do Backend:

#### A. Política de CORS Hostil (QA-01)
- O middleware CORS foi testado em modo de produção simulado contra requisições com header `Origin: https://site-invasor.com` em rotas públicas e autenticadas.
- O servidor rejeitou prontamente com status `403 Forbidden` e payload padronizado:
  ```json
  {
    "code": "UNAUTHORIZED_ORIGIN",
    "message": "Acesso bloqueado: Origem não permitida pela política de CORS."
  }
  ```
- Nenhum cabeçalho `Access-Control-Allow-Origin` foi emitido para a origem não autorizada.
- Origens autorizadas (como `http://localhost:5173`) foram aceitas com o cabeçalho correspondente refletido.

#### B. Proteção do Endpoint de Upload (QA-02 e QA-03)
- `POST /api/upload` está guarnecido pelo `authMiddleware` antes de qualquer processamento de multipart ou persistência.
- Testes sem header `Authorization` e com tokens corrompidos retornaram `401 Unauthorized` de forma consistente.
- A função `validateImageBuffer` analisa os magic bytes do início do stream de bytes antes de despachar para o Cloudinary:
  - Rejeição garantida para buffers iniciados por tags `<svg` ou XML (`Stored XSS Prevention`).
  - Rejeição garantida para executáveis (como cabeçalhos `MZ`) e texto puro disfarçados com extensão `.jpg`.
  - Rejeição garantida para buffers superiores a 5MB (limite de 5.242.880 bytes).
  - Aceitação estrita de JPEG (`FF D8 FF`), PNG (`89 50 4E 47`) e WEBP (`52 49 46 46 ... 57 45 42 50`).

#### C. Confidencialidade e Resiliência do PIN de Retirada (QA-04 e QA-05)
- **Geração:** Utiliza `crypto.randomInt(100000, 1000000)`, eliminando previsibilidade pseudo-aleatória de `Math.random()`.
- **Armazenamento:** Persiste o hash gerado via `bcrypt` no modelo `HandoffPin`, prevenindo vazamento de PINs caso ocorra leitura indevida do banco de dados.
- **Validação de Entrega:** `verifyPin` realiza a checagem segura com `bcrypt.compare` e mantém comparação em tempo constante (`crypto.timingSafeEqual`) para registros legados.
- **Vazamento Zero:** As projeções do Prisma em `listByItem` e `getById` no `ClaimController` contêm `select` explícito de `handoffPin` sem incluir o atributo `code`.
- **Proteção contra Força Bruta:**
  - O rate limiter `confirmClaimRateLimiter` limita a 5 requisições por janela de 15 minutos por chave combinada `${ip}:${claimId}`.
  - O controller implementa controle de estado com lockout: se `handoffPin.attempts >= handoffPin.maxAttempts`, a transação é abortada com `PIN_ATTEMPTS_EXCEEDED` (HTTP 400).
- **Nota Arquitetural de Segurança (Recomendação para Fase de Hardening):**
  - Em `claim.routes.ts`, o `authMiddleware` está posicionado antes do `confirmClaimRateLimiter`:
    `claimRoutes.post('/:id/confirm', authMiddleware, confirmClaimRateLimiter, ...)`
  - Isso garante que usuários anônimos recebam `401 Unauthorized` imediato. Recomenda-se que, caso se deseje proteger a infraestrutura contra ataques de DoS por tokens inválidos massivos, o rate limiter seja avaliado para posicionamento pré-autenticação. O comportamento atual atende plenamente ao lockout e rate limit de usuários autenticados.

#### D. Ocultação de PII / LGPD (QA-07)
- Tanto em `listFeed` quanto em `getById` do `ItemController`, a seleção do autor projeta apenas atributos públicos necessários para a experiência do usuário (`id`, `name`, `avatarUrl`, `academicCourse`, `role`, `reputationScore`).
- O e-mail do autor (`author.email`) não é retornado para o feed público ou visualização detalhada do item, resguardando os dados pessoais dos estudantes e servidores da universidade.

#### E. Contratos UX 60fps & Otimizações
- O `CloudinaryService` manipula as URLs originais injetando os parâmetros `f_auto,q_auto,w_600,c_limit` para o display normal e `f_auto,q_auto,c_fill,g_auto,w_250,h_250` para `thumbnailUrl`.
- A paginação por cursor em `listFeed` permite rolagem infinita estável a 60fps sem oscilações de offset ao inserir novos itens.
- O campo `activeClaimId` é derivado e sanitizado no backend, sendo entregue apenas se o usuário requisitante for o autor do item, o solicitante da claim, portaria ou administrador. Para terceiros e anônimos, o valor é estritamente `null`.

---

## 4. Conclusão e Próximos Passos

1. **Estado do Backend:** Concluído, robusto, auditado e 100% aprovado nos testes automatizados e critérios de qualidade da Fase 2.
2. **Encaminhamento:**
   - O Backend está liberado sob o veredito **`APROVADO_PARCIAL_BACKEND`**.
   - Próxima etapa: O BOT Frontend deve consumir os contratos validados (`thumbnailUrl`, `activeClaimId`, `?view=compact`, tratamento de códigos semânticos como `PIN_ATTEMPTS_EXCEEDED` e `RATE_LIMIT_EXCEEDED`).
   - O BOT Segurança deve realizar a auditoria final combinada (Frontend + Backend) para emitir a aprovação definitiva da Fase 2.
