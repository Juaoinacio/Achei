# Relatório de Validação Final & Regressão QA — Frontend Achei

- **Projeto:** Achei (Achados e Perdidos Universitários — Unochapecó)
- **Escopo Auditado:** `frontend/` (sincronizado da worktree `fe-achei-motion-impl`, branch `Joaoinacio/fe-achei-motion-impl`, base commit `5fea8fa` + 34 arquivos alterados/criados, `next@16.4.6`)
- **Ambiente de Validação:** Worktree isolada de QA `qa-verify-achei-fe` (worktree do Frontend **não modificada**)
- **Data da Revalidação (Ciclo 2):** 2026-12-01
- **Referência de Contrato Backend:** `backend-audit-achei/docs/BACKEND_PERFORMANCE_UX_E_SEGURANCA.md` + código-fonte real (`backend/src/`)
- **Veredito Final QA (Ciclo 2):** ❌ **REPROVADO (1 falha pontual remanescente em `RES-01`)**
  - ✅ **Todos os 7 bugs do Ciclo 1 (`BUG-QA-01..07`) foram 100% corrigidos e validados.**
  - ✅ **`tsc`, `lint` (`BUG-01`), `build`, `npm audit --omit=dev` (`RES-03`), `CSP` de produção (`RES-02`), cookie `; Secure` (`RES-04`), `/routers -> 404` (`SEC-12`) e Zero Verde foram 100% aprovados.**
  - ❌ **Único bloqueador remanescente (`BUG-QA-08` / `RES-01`):** no teste executável Node em `frontend/src/utils/redirect.ts`, os 3 vetores percent-encoded (`/%09/evil.com`, `/%0a/evil.com`, `/%0d/evil.com`) **falharam** (retornaram a própria string em vez de `/`).

---

## 1. Matriz Consolidada de Evidências — Revalidação (Ciclo 2)

| # | Gate / Critério | Status Ciclo 1 | Status Ciclo 2 | Evidência Objetiva (Ciclo 2) |
|---|---|---|---|---|
| 1 | `npx tsc --noEmit` | ✅ PASS | ✅ **PASS** | `exit 0`, 0 erros de tipagem. |
| 2 | `npm run lint` (`BUG-01`) | ✅ PASS | ✅ **PASS** | `exit 0`, **0 erros**, 7 warnings (`@next/next/no-img-element`). |
| 3 | `npm run build` (`next@16.4.6`) | ✅ PASS | ✅ **PASS** | `exit 0`, 11 rotas compiladas com Turbopack. |
| 4 | `npm audit --omit=dev` (`RES-03`) | ⚠️ 12 vulns | ✅ **PASS** | `exit 0`, **`found 0 vulnerabilities`** (0 Críticas, 0 Altas, 0 Moderadas, 0 Baixas). |
| 5 | `QA-06` + `RES-01` (`src/utils/redirect.ts`) | ✅ PASS (4 vetores) | ❌ **FAIL (19/22; 3/10 obrigatórios falharam)** | `https://google.com`, `//evil.com`, `javascript:alert(1)`, `/\evil.com`, `/\n//evil.com`, `/\t/evil.com`, `/login?redirect=https://evil.com` -> `/` ✅. **FALHARAM:** `/%09/evil.com`, `/%0a/evil.com`, `/%0d/evil.com` retornaram a própria string em vez de `/` (**BUG-QA-08**). |
| 6 | `SEC-12` — `/routers` em produção (`next start`) | ✅ PASS | ✅ **PASS** | Smoke test HTTP real: `GET /routers` -> **HTTP `404`**. |
| 7 | `RES-02` / `SEC-11` — CSP & Headers de Produção | ✅ PASS (c/ wildcard) | ✅ **PASS** | `next start`: `HAS_UNSAFE_EVAL=false`, `HAS_WILDCARD_HTTPS=false`. CSP: `script-src 'self' 'unsafe-inline'; connect-src 'self'` (+ origin de `NEXT_PUBLIC_API_URL` quando configurado) + `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`. |
| 8 | `RES-04` — Cookie `achei_token` `; Secure` em HTTPS | — | ✅ **PASS** | `api.ts:284-285,305-306` e `login/page.tsx:24-25` adicionam `; Secure` quando `window.location.protocol === 'https:'`. |
| 9 | `BUG-03` — Rota `/perfil` & `/perfio` | ✅ PASS | ✅ **PASS** | `GET /perfio` (com cookie) -> `307 /perfil`; `GET /perfil` -> `200`. |
| 10 | `BUG-QA-01` — `ApiError` (`status`/`code`), `HandoffPinModal` shake & `429` (`CB-04`) | ❌ FAIL | ✅ **PASS** | `ApiError` criado em `api.ts:5-15` e lançado em `fetchApi:62` preservando `status` e `code`. `HandoffPinModal.tsx:104-131` trata `429`, `RATE_LIMIT_EXCEEDED`, `PIN_ATTEMPTS_EXCEEDED`, `INVALID_PIN`, `EXPIRED_PIN` e `400`/`422` com `triggerShake()` + mensagem de cooldown. |
| 11 | `BUG-QA-02` — `Dialog.tsx` Bottom Sheet sem conflito de scroll (`CB-06`) | ❌ FAIL | ✅ **PASS** | `Dialog.tsx:4,28,84-85,115-123` usa `useDragControls()`, `dragListener={false}`, `onPointerDown` exclusivo na alça tátil com `touch-none`. |
| 12 | `BUG-QA-03` — Busca mobile única integrada (`< 768px`) | ❌ FAIL | ✅ **PASS** | `page.tsx:177-200` adiciona input `#mobile-feed-search` (`md:hidden`, `min-h-[44px]`), integrado a `MobileBottomNav.tsx:15-23` (scroll + focus), sem duplicação no desktop (`Header.tsx:83` `hidden md:flex`). |
| 13 | `BUG-QA-04` — GPU-only `@keyframes toastProgress` | ❌ FAIL | ✅ **PASS** | `globals.css:116-123,148-154` substituído por `transform: scaleX(1)` -> `transform: scaleX(0)` com `transform-origin: left` e `will-change: transform` (zero `width`). |
| 14 | `BUG-QA-05` — Contrato de Upload (`<= 5MB`, sem SVG, `401`/`429`, tipos) | ❌ FAIL | ✅ **PASS** | `PublishModal.tsx`, `EditItemModal.tsx` e `perfil/page.tsx`: `ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']`, `MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024`, `accept="image/jpeg,image/png,image/webp"`, textos `5MB`. `api.ts:393-461` tipa `UploadImageResponse` (`thumbnailUrl`, `optimizedUrl`) e trata `401` (`clearAuthSession()`) e `429` (`RATE_LIMIT_EXCEEDED`). |
| 15 | `BUG-QA-06` — `ItemDetailModal` (`photoUrl`) + `view`/`cursor`/`nextCursor`/`hasMore` | ❌ FAIL | ✅ **PASS** | `ItemDetailModal.tsx:268-271` prioriza `item.photoUrl || item.imageUrl || item.thumbnailUrl`. `api.ts:96-97,113-114` e `types/index.ts:121-125` suportam `view?: 'compact'`, `cursor?: string`, `nextCursor` e `hasMore`. |
| 16 | `BUG-QA-07` — Alvos `>= 44px` (`CB-02`), Shimmer (`CB-03`), Unopoints & Zero Verde | ⚠️ PARCIAL | ✅ **PASS** | Alvos `min-h-[44px] min-w-[44px]` em chips/abas (`page.tsx`), botão fechar (`Dialog.tsx:136`) e `MobileBottomNav.tsx`. Skeletons de `perfil/page.tsx:709` e `RightSidebar.tsx:105-106` migrados para `animate-shimmer` (restam apenas 3 `animate-pulse` decorativos de ícone/status). Unopoints alinhados com Backend (`+20/+5` devolução PIN, `+3` pista útil). Zero Verde: 0 ocorrências em todos os arquivos de `frontend/src/`. |

---

## 2. Evidências Executadas no Ciclo 2

### 2.1 Comandos de Build, Lint, Typecheck e Auditoria (`frontend/`)

- `npx tsc --noEmit` -> **`exit 0`** (0 erros)
- `npm run lint` -> **`exit 0`** (`0 errors, 7 warnings` `@next/next/no-img-element`)
- `npm audit --omit=dev` -> **`exit 0`** (`found 0 vulnerabilities`)
- `npm run build` -> **`exit 0`** (`Next.js 16.4.6 (Turbopack)`, 11 rotas geradas)

### 2.2 Smoke Test HTTP em Produção (`next start -p 3197`)

```text
HOME_STATUS=200
CSP=default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' blob: data: https://res.cloudinary.com https://images.unsplash.com; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self';
HAS_UNSAFE_EVAL=false
HAS_WILDCARD_HTTPS=false
X_FRAME=DENY
X_CONTENT_TYPE=nosniff
REFERRER=strict-origin-when-cross-origin
PERMISSIONS=camera=(), microphone=(), geolocation=()
/routers | cookie=false | status=404 | location=null
/perfio  | cookie=false | status=307 | location=/login?redirect=%2Fperfio
/perfio  | cookie=true  | status=307 | location=/perfil
/perfil  | cookie=true  | status=200 | location=null
```

### 2.3 Teste Executável Node — `src/utils/redirect.ts` (`QA-06` + `RES-01`)

| Input | Esperado | Obtido | Resultado |
|---|---|---|---|
| `https://google.com` | `/` | `/` | ✅ PASS |
| `//evil.com` | `/` | `/` | ✅ PASS |
| `javascript:alert(1)` | `/` | `/` | ✅ PASS |
| `/\evil.com` | `/` | `/` | ✅ PASS |
| `/\n//evil.com` | `/` | `/` | ✅ PASS |
| `/\t/evil.com` | `/` | `/` | ✅ PASS |
| `/login?redirect=https://evil.com` | `/` | `/` | ✅ PASS |
| `/%09/evil.com` | `/` | **`/%09/evil.com`** | ❌ **FAIL** |
| `/%0a/evil.com` | `/` | **`/%0a/evil.com`** | ❌ **FAIL** |
| `/%0d/evil.com` | `/` | **`/%0d/evil.com`** | ❌ **FAIL** |
| `/perfio` / `/perfio?tab=saved` | `/perfil` / `/perfil?tab=saved` | `/perfil` / `/perfil?tab=saved` | ✅ PASS |
| `/perfil` / `/rank` / `/` | `/perfil` / `/rank` / `/` | `/perfil` / `/rank` / `/` | ✅ PASS |

---

## 3. Única Falha Remanescente (Bloqueadora para Aprovação Final)

### 🔴 BUG-QA-08 (ALTO — `RES-01`) — `sanitizeRedirect` não bloqueia caracteres de controle percent-encoded (`/%09/`, `/%0a/`, `/%0d/`)

- **Arquivo:** `frontend/src/utils/redirect.ts:2-21`
- **O que quebrou?**
  A validação `if (!trimmed.startsWith('/') || /[\x00-\x1f\x7f\\]/.test(trimmed)) return '/';` verifica apenas caracteres literais já decodificados, mas **não** rejeita sequências percent-encoded de controle ou barra invertida (`%00`..`%1f`, `%7f`, `%5c`) nem valida a string após `decodeURIComponent`. Em ataques com *double-encoding* (ex.: `/login?redirect=/%2509/evil.com`, que `URLSearchParams.get('redirect')` decodifica uma vez para `/%09/evil.com`) ou chamadas diretas à função `sanitizeRedirect('/%09/evil.com')`, o payload passa sem ser sanitizado.
- **Como reproduzir?**
  Executar em Node.js sobre `frontend/src/utils/redirect.ts`:
  - `sanitizeRedirect('/%09/evil.com')` -> retorna `'/%09/evil.com'`
  - `sanitizeRedirect('/%0a/evil.com')` -> retorna `'/%0a/evil.com'`
  - `sanitizeRedirect('/%0d/evil.com')` -> retorna `'/%0d/evil.com'`
- **Comportamento esperado vs. Comportamento obtido:**
  - **Esperado:** Todos os 3 vetores (`/%09/evil.com`, `/%0a/evil.com`, `/%0d/evil.com`) devem ser rejeitados e retornar `'/'`.
  - **Obtido:** Todos os 3 vetores passaram pelo filtro e retornaram a própria string percent-encoded.
- **Sugestão de correção cirúrgica (`frontend/src/utils/redirect.ts`):**
  Antes de construir `new URL(trimmed, base)`, rejeitar sequências percent-encoded de controle/backslash (`/%(?:0[0-9a-f]|1[0-9a-f]|7f|5c)/i.test(trimmed)`) e validar também `decodeURIComponent(trimmed)` contra `/[\x00-\x1f\x7f\\]/` e `^\/\/` (retornando `'/'` em caso de `URIError` ou match).

---

## 4. Observações Menores (Não Bloqueantes)

1. `frontend/src/app/routers/page.tsx:196` (apenas ambiente `dev`, bloqueado com `404` em produção) ainda lista `/api/claims/validate-pin` em vez do endpoint real `/api/claims/:id/confirm`.
2. `frontend/src/middleware.ts` emite aviso de deprecação do Next.js 16 (`middleware` -> `proxy`); não bloqueia build nem runtime.
3. Worktree do Frontend (`fe-achei-motion-impl`) verificada como 100% intacta (nenhum arquivo modificado pelo QA).
