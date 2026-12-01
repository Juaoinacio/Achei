# 🛡️ Auditoria de Segurança, Guardrails `taste-skill` & Gate Final — `Achei`

**Data:** 01 de Dezembro de 2026  
**Responsável:** BOT SEGURANÇA (Application Security & DevSecOps)  
**Status Final do Segurança:** ✅ **APROVADO (TODOS OS VETOS DE BACKEND E FRONTEND REMOVIDOS)**

> Documento sanitizado para versionamento em `docs/seguranca/`: não contém chaves, segredos, senhas ou tokens reais.

---

## 1. Resumo Executivo

O projeto **Achei** (plataforma universitária de achados e perdidos da Unochapecó — Next.js 16 / React 19 / TypeScript / Motion no Frontend; Express 5 / Prisma 7 / PostgreSQL 16 / Cloudinary no Backend) passou por auditoria baseline completa, ciclo de remediação dos VETOs críticos/altos e re-auditoria independente final em ambas as camadas.

### Resultado do Gate Final de Segurança

| Camada | Veredito Segurança | Evidência Independente Executada |
| :--- | :---: | :--- |
| **Backend** (`Joaoinacio/backend-audit-achei`) | ✅ **APROVADO (VETO REMOVIDO)** | **25/25 testes PASS** (8 suítes), `tsc --noEmit` (0), `npm run build` (0), `git grep` sem credenciais legadas, `docs/BACKEND_PERFORMANCE_UX_E_SEGURANCA.md` sanitizada. |
| **Frontend** (`Joaoinacio/fe-achei-motion-impl`) | ✅ **APROVADO (VETO REMOVIDO)** | `tsc --noEmit` (0), `npm run lint` (0 erros), `npm run build` (0 — 11/11 páginas), **`npm audit --omit=dev` = 0 vulnerabilidades**, 9 vetores de Open Redirect bloqueados, 0 sinks XSS. |

---

## 2. Matriz Completa de Achados (`SEC-01` a `SEC-12`) & Status Final

| ID | Vulnerabilidade | Severidade Original | Camada | OWASP / CWE | Status Final | Evidência da Mitigação |
| :--- | :--- | :---: | :---: | :--- | :---: | :--- |
| **SEC-01** | Credenciais Cloudinary e `JWT_SECRET` versionados no repositório | **Crítico [VETO]** | Backend / Dono | A07 / CWE-798 | ✅ **RESOLVIDO** | Chaves rotacionadas pelo dono no painel Cloudinary; credenciais expurgadas de `docker-compose.yml` e `.env.example`; `JWT_SECRET >= 32 chars` obrigatório em produção (`jwt.ts`). |
| **SEC-02** | CORS permissivo refletindo qualquer origem com `credentials: true` | **Crítico [VETO]** | Backend | A05 / CWE-942 | ✅ **RESOLVIDO** | Whitelist estrita via `ALLOWED_ORIGINS` em `server.ts`, sem bypass `.includes('localhost')`; origens inválidas rejeitadas com HTTP 403 `UNAUTHORIZED_ORIGIN`. |
| **SEC-03** | Vazamento do PIN de retirada na API e armazenamento em plaintext | **Alto** | Backend | A01 / CWE-312 | ✅ **RESOLVIDO** | PIN salvo apenas como hash `bcrypt` em `handoff_pins`, exibido 1 única vez ao solicitante aprovado e suprimido de todas as listagens/detalhes; lockout após 3 falhas (`PIN_ATTEMPTS_EXCEEDED`). |
| **SEC-04** | Rota `POST /api/upload` aberta sem autenticação | **Alto** | Backend | A01 / CWE-306 | ✅ **RESOLVIDO** | `authMiddleware` obrigatório + teto estrito de **5MB** (`upload.routes.ts`). |
| **SEC-05** | Ausência de Rate Limiting em auth, upload e confirmação de PIN | **Alto** | Backend | A04 / CWE-307 | ✅ **RESOLVIDO** | `express-rate-limit` ativo: login/register (`10/15min`), upload (`20/15min`), confirmação de PIN (`5/15min` por `ip:claimId`). |
| **SEC-06** | Geração de PIN com PRNG fraco (`Math.random`) | **Médio** | Backend | A02 / CWE-338 | ✅ **RESOLVIDO** | Substituído por `crypto.randomInt(100000, 1000000)` (`claim.controller.ts`). |
| **SEC-07** | Open Redirect no login (incluindo bypass por caracteres de controle) | **Médio** | Frontend | A01 / CWE-601 | ✅ **RESOLVIDO** | `sanitizeRedirect()` (`src/utils/redirect.ts`) com parser WHATWG `new URL` + bloqueio `/[\x00-\x1f\x7f\\]/`, `//`, `/\`, `javascript:`, `/login?...` e normalização `/perfio` → `/perfil`. |
| **SEC-08** | Exposição de `author.email` no feed público (LGPD) & `activeClaimId` | **Médio** | Backend | A01 / CWE-359 | ✅ **RESOLVIDO** | `author.email` removido de todas as projeções públicas; `activeClaimId` restrito exclusivamente a autor, solicitante ou `ADMIN`/`STAFF_PORTARIA` (`null` para terceiros). |
| **SEC-09** | Upload aceitando SVG (`image/svg+xml` — risco de Stored XSS) | **Médio** | Backend + Frontend | A04 / CWE-434 | ✅ **RESOLVIDO** | Whitelist estrita `image/jpeg`, `image/png`, `image/webp` + validação real de **magic bytes** no buffer no Backend e validação `<= 5MB` sem SVG no Frontend. |
| **SEC-10** | Cookie de sessão sem `Secure` e 401 no upload | **Médio** | Frontend | A05 / CWE-614 | 🟡 **Mitigado Fase 1** | Flag `; Secure` sob HTTPS e `clearAuthSession()` em HTTP 401 no upload implementados; migração para cookie `HttpOnly` emitido pelo servidor prevista na Onda 2. |
| **SEC-11** | Headers HTTP defensivos e CSP de produção | **Baixo** | Backend + Frontend | A05 / CWE-693 | ✅ **RESOLVIDO** | `helmet()` ativo no Express; `next.config.ts` com `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` e CSP de produção **sem `'unsafe-eval'`, `localhost`, `https://*`, `ws:`/`wss:`**. |
| **SEC-12** | Rota de debug `/routers` com auto-login exposta em produção | **Baixo** | Frontend | A05 / CWE-489 | ✅ **RESOLVIDO** | `if (process.env.NODE_ENV === 'production') notFound();` (confirmado HTTP 404 no build) e remoção total de credenciais/auto-login. |
| **SCA** | CVE Crítico em `next@16.3.6` + Altos em `sharp`/`source-map-js` | **Crítico (pré-existente)** | Frontend | A06 / CWE-1395 | ✅ **RESOLVIDO** | Upgrade para `next@16.4.6` + `eslint-config-next@16.4.6`; **`npm audit --omit=dev` = 0 vulnerabilidades**. |

---

## 3. Validação dos 5 Guardrails de Segurança para Animações (`Leonxlnx/taste-skill`)

1. **Supply-Chain:** `motion@14.14.0` pinado em versão exata (sem `^`/`~`), introduzindo **0 CVEs**.
2. **Zero Sinks XSS / DOM Seguro:** 0 ocorrências de `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `eval()`, `new Function()`, `document.write()` ou SVG dinâmico de API em todo `frontend/src/`.
3. **Integridade de Modais Animados:** `disabled={submitting}` e `if (submitting) return;` nos modais (`PublishModal`, `ClaimModal`, `HandoffPinModal`, `EditItemModal`, `NewHintModal`); inputs de PIN com `type="password"` e `autoComplete="off"`, sem PIN em atributos `data-*` ou `console.log`.
4. **Acessibilidade (`prefers-reduced-motion`):** reset CSS global + `<MotionConfig reducedMotion="user">` no `RootLayout`.
5. **Documentação Sanitizada:** `frontend/docs/frontend-ux-animacoes-taste-skill.md` e `docs/BACKEND_PERFORMANCE_UX_E_SEGURANCA.md` auditados sem segredos literais.

---

## 4. Melhorias Contínuas Recomendadas (Onda 2 — Não Impeditivas)

1. **Cookies `HttpOnly; Secure; SameSite=Lax`:** migrar o token JWT de `localStorage` para cookies gerenciados pelo servidor (Backend + Frontend com `credentials: 'include'`).
2. **Concorrência Otimista no PIN (`ACH-RES-01`):** usar `prisma.handoffPin.updateMany({ where: { id, isUsed: false }, data: { isUsed: true } })` dentro da `$transaction`.
3. **Limpeza de Índice (`ACH-RES-02`):** remover `@@index([code])` em `handoff_pins` (coluna contém hash bcrypt).
4. **Defesa Extra em `sanitizeRedirect`:** rejeitar também sequências percent-encoded de controle (`/%0[0-9a-f]|%1[0-9a-f]|%7f|%5c/i`) caso a função seja chamada diretamente sem `URLSearchParams`.
