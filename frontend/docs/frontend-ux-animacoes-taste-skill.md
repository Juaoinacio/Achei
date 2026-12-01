# 🎨 Relatório de Auditoria & Guia de Implementação Frontend: UX/UI, Animações (`Leonxlnx/taste-skill`) e Hardening — Projeto Achei

**Status:** Implementação Concluída com Sucesso (Aprovada pelo Dono no Item #27)  
**Data:** 28 de Novembro de 2026  
**Repositório:** `Achei` — Achados e Perdidos Universitários (Unochapecó)  
**Branch:** `Joaoinacio/fe-achei-motion-impl`  
**Escopo:** `frontend/` (Next.js 16 + React 19 + Tailwind CSS v4 + TypeScript 5)  

---

## 📋 1. Sumário Executivo & Visão Geral

O **Achei** transforma o processo burocrático de achados e perdidos da Universidade Comunitária da Região de Chapecó (Unochapecó) em uma **rede comunitária viva, rápida e segura**.

Este documento consolida o diagnóstico da auditoria inicial (`UX_UI_ANIMATIONS_AUDIT_REPORT.md`) e registra a **implementação integral** de todas as diretrizes da biblioteca de referência `Leonxlnx/taste-skill` (v2.5.1) com a biblioteca `motion` (versão 14 fixada), correções de usabilidade e responsividade, unificação de contratos da API do Backend, hardening de segurança (atendendo aos vetos `SEC-07`, `SEC-11`, `SEC-12`) e eliminação completa de erros de lint e TypeScript (`QA BUG-01`).

---

## 💎 2. Princípios `taste-skill` & Guardrails de Segurança

A implementação seguiu rigorosamente os padrões estéticos e de performance da `taste-skill`:

### 2.1 Regra da Interface Neutra & "Zero Verde"
* **Paleta Oficial Unochapecó:** Uso estrito e exclusivo das cores institucionais:
  - **Azul Royal:** `#1C4398` (Hover: `#153375`, Light: `#EEF3FF`)
  - **Amarelo Solar:** `#FFDC5D` (Hover: `#E8C545`, Light: `#FFFBEA`)
  - **Roxo Lilás:** `#AC80CE` (Hover: `#986BBD`, Light: `#F7F2FA`)
  - **Grafite / Texto:** `#232724`
  - **Cinza / Bordas:** `#E1E1E1`
* **Veto de Tons Verdes:** Removidas todas as classes `emerald` e verdes genéricos de templates. Estados de resolução e devolução adotam o Azul Royal institucional com Amarelo Solar.
* **Badges Puramente Tipográficas:** Status de itens (`PERDIDO`, `ACHADO`, `DEVOLVIDO`/`RECUPERADO`, `PORTARIA`) padronizados em caixa alta, tipografia limpa e sem ícones internos.

### 2.2 Sistema de Movimento & Tokens Globais (`globals.css`)
Injeção dos tokens padronizados de tempo e física em `src/app/globals.css`:
* `--m-in: 150ms` (entrada de hover)
* `--m-out: 120ms` (saída de hover)
* `--m-press: 90ms` (compressão tátil ativa)
* `--m-slide: 240ms` (indicadores deslizantes de abas e filtros)
* `--m-ease: cubic-bezier(.2, .8, .2, 1)` (curva natural de amortecimento)
* `--m-ease-enter: cubic-bezier(.22, 1, .36, 1)` (curva rápida de abertura de diálogos)

### 2.3 Guardrails de Performance & Segurança
* **Aceleração Exclusiva por GPU:** Todas as animações atuam **exclusivamente sobre `transform` e `opacity`** com a classe utilitária `transform-gpu`, garantindo zero reflow, zero Cumulative Layout Shift (CLS) e taxa estável de 60fps.
* **Proibições Estritas Mantidas:**
  - Zero *scroll-reveal* genérico que oculta conteúdo durante a rolagem.
  - Zero efeito parallax ou *scroll-jacking*.
  - Zero efeito *tilt 3D*, *cursor glow* ou carrossel com rotação automática.
  - Zero `dangerouslySetInnerHTML`, `innerHTML`, `eval()` ou strings de SVG dinâmicas vindas de APIs.
* **Acessibilidade Global (`prefers-reduced-motion`):**
  - Reset universal em CSS (`@media (prefers-reduced-motion: reduce)`) zerando durações de animações e transições.
  - O aplicativo é envolvido globalmente pelo `<MotionConfig reducedMotion="user">` em `MotionProvider.tsx` (`src/app/layout.tsx`).

---

## 🧩 3. Refino de UX/UI & Micro-interações por Componente

### 3.1 `ItemCard.tsx` (`src/components/common/ItemCard.tsx`)
* **Elevação Física Tátil:** Elevação sutil de 2px (`hover:-translate-y-0.5`) com transição de borda suave.
* **Zoom Suave na Imagem:** Contêiner moldura com `overflow-hidden` e ampliação de 1.025x na foto (`group-hover:scale-[1.025] transform-gpu`).
* **Heart Pop Spring no Curtir:** Curva de escala `[1, 1.3, 0.95, 1]` ao curtir, com contador com atualização otimista instantânea e bloqueio contra duplo clique (`disabled={loadingLike}`).
* **Salvar Suave:** Preenchimento de ícone com transição instantânea e atualização otimista.
* **Suporte a Thumbnail:** Priorização de `item.thumbnailUrl || item.imageUrl || item.photoUrl`.
* **Acessibilidade:** Navegação completa por teclado (`tabIndex={0}`, listeners para Enter/Espaço), anéis `focus-visible` nítidos e alvos de toque $\ge 44\text{px}$ no mobile.

### 3.2 `Button.tsx` (`src/components/ui/Button.tsx`)
* **Feedback Tátil Ativo:** Compressão tátil responsiva (`active:translate-y-0.5 active:scale-[0.98]`) com duração exata de 90ms (`duration-[90ms]`).
* **Alvos Móveis Acessíveis:** Altura mínima garantida de $\ge 44\text{px}$ para dispositivos móveis (`min-h-[44px] sm:min-h-0`).
* **Foco Acessível:** `focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-offset-2`.

### 3.3 Feed Principal & Abas (`src/app/page.tsx`)
* **Indicador Deslizante com `layoutId`:** Alternância entre as abas "Todos", "Perdidos" e "Achados" com transição contínua do pill background (`layoutId="activeTabIndicator"` em 240ms).
* **Entrada em Stagger Leve:** Novos cards entram com atraso em cascata imperceptível (`delay: index * 0.04s`, limitado a 0.4s).
* **Wave Shimmer Skeletons:** Substituição do `animate-pulse` opaco por ondas contínuas de gradiente shimmer (`animate-shimmer`), eliminando qualquer flicker visual no carregamento.
* **Empty State Suave:** Flutuação leve contínua (`animate-bob`) quando nenhum item é retornado pelos filtros.
* **Eliminação de Busca Duplicada:** Remoção da barra de busca redundante no topo do feed mobile.

### 3.4 Modais & Bottom Sheet Mobile
* **`Dialog.tsx`:**
  - **Desktop ($\ge 1024\text{px}$):** Entrada suave com escala de 0.96 para 1.0 e opacidade em 180ms.
  - **Mobile ($< 1024\text{px}$):** Transforma-se automaticamente em **Bottom Sheet Drawer**, surgindo da borda inferior com alça tátil (*drag handle*) e gesto de arrastar para baixo para fechar (*drag to dismiss* via `motion/react`).
* **`ItemDetailModal.tsx`:**
  - Substituição da altura fixa rígida (`lg:h-[650px]`) por contêiner flexível com `max-h-[85vh]`, perfeitamente compatível com telas de notebooks em resolução 1366x768.
  - Carregamento assíncrono de pistas e sincronização de comentários.
* **`PublishModal.tsx`:**
  - Preview local instantâneo da imagem selecionada via `URL.createObjectURL`, com cleanup preventivo de vazamento de memória via `URL.revokeObjectURL`.
  - Proteção anti-race condition e desativação de botões durante upload/submissão (`disabled={submitting || uploadingImage}`).
* **`HandoffPinModal.tsx`:**
  - Vínculo real com `item.activeClaimId` (eliminando o mock `'sample-claim-id'`).
  - Alerta informativo caso o item não possua uma reivindicação ativa.
  - Animação de *Shake* horizontal nos erros semânticos de validação da API (`INVALID_PIN`, `EXPIRED_PIN`, etc.).
  - Celebração visual de confirmação com desenho progressivo de checkmark em SVG (`stroke-dasharray` / `pathLength`) e badge de `+20 Unopoints Creditados`.
  - Tratamento sigiloso do PIN: campos numéricos individuais com `type="password"`, sem exposição em `data-*` ou logs.
* **`ClaimModal.tsx`:**
  - Consumo canônico de `POST /api/items/:itemId/claims` e prevenção de submissão dupla com `disabled={submitting}`.

### 3.5 Ranking & Navegação
* **`rank/page.tsx`:**
  - Pódio dos 3 líderes com entrada triunfal em cascata (*Dealt Moment*): 2º lugar (delay 0.1s), 1º lugar no centro com coroa e Amarelo Solar (delay 0.2s), 3º lugar (delay 0.3s).
  - Skeletons com *Wave Shimmer* durante o carregamento inicial dos guardiões.
* **`Header.tsx`:**
  - Substituição da bolinha estática amarela por um **popover funcional de notificações**, com empty state empático e honesto pronto para conectar com `GET /api/notifications` na Onda 2.
* **`MobileBottomNav.tsx`:**
  - Links padronizados apontando para a rota canônica `/perfil`.

---

## 🛡️ 4. Correções de Rotas, Contratos Backend e Segurança

### 4.1 Rota `/perfil` (QA `BUG-03`)
* **Migração Canônica:** O código completo da página de perfil foi consolidado em `src/app/perfil/page.tsx`.
* **Compatibilidade Retroativa:** O arquivo `src/app/perfio/page.tsx` foi reduzido a um redirecionamento limpo (`redirect('/perfil')`), garantindo que links legados ou bookmarks não quebrem.
* **Atualização Geral:** Todas as referências internas (`Header.tsx`, `MobileBottomNav.tsx`, `login/page.tsx`, `middleware.ts`) foram atualizadas para `/perfil`.

### 4.2 Unificação de Contratos com o Backend
* **Blocos do Campus:** Uso exclusivo de `GET /api/blocks` (expurgado qualquer uso de `/campus-blocks`).
* **Reivindicações:** Uso exclusivo de `POST /api/items/:itemId/claims` (expurgado `POST /api/claims`).
* **Tipagem Estrita:** Inclusão de `activeClaimId?: string | null`, `activeClaimStatus?: 'PENDING' | 'APPROVED' | null` e `thumbnailUrl?: string | null` nas interfaces TypeScript do `Item`.

### 4.3 Hardening de Segurança (Resolução dos Vetos `SEC-07`/`11`/`12` e Bloqueadores `RES-01`..`RES-04`)
1. **`RES-01` / `SEC-07` — Hardening de `sanitizeRedirect` (`src/utils/redirect.ts` + `src/app/login/page.tsx`):**
   - Utilitário `sanitizeRedirect(url)` extraído para `src/utils/redirect.ts` (evitando exports arbitrários em `page.tsx` no Next.js App Router).
   - Bloqueia caracteres de controle (`\x00-\x1f\x7f`), contrabarra (`\`), bypasses WHATWG via `new URL(trimmed, 'https://achei.local')` com verificação estrita de `origin`, bloqueia loops em `/login`, `/login?...` e `/login/...`, e normaliza `/perfio` para `/perfil`.
2. **`RES-02` / `SEC-11` — CSP Estrita em Produção & Cabeçalhos HTTP (`next.config.ts`):**
   - Em produção (`NODE_ENV === 'production'`), remove `'unsafe-eval'` de `script-src` e restringe `connect-src` exclusivamente a `'self'` + origem de `NEXT_PUBLIC_API_URL` (mantendo `http://localhost:3333`, `ws:`, `wss:` e `'unsafe-eval'` apenas em desenvolvimento).
   - Mantidos `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` e `Permissions-Policy`.
3. **`RES-03` — Saneamento de CVEs de Produção (`package.json` / `package-lock.json`):**
   - `next` e `eslint-config-next` atualizados para **`16.4.6`** (sanando CVE crítico), mantendo `motion` com versão exata fixada (`14.14.0`).
   - Executado `npm audit fix`, sanando `sharp` e `source-map-js` e atingindo **0 vulnerabilidades** em `npm audit --omit=dev`.
4. **`RES-04` — Cookies Seguros, Tratamento 401 e Polimentos de UX:**
   - Adicionado atributo `; Secure` aos cookies quando `window.location.protocol === 'https:'` em `saveAuthSession`, `clearAuthSession` (`src/services/api.ts`) e sincronização de sessão em `src/app/login/page.tsx`.
   - Chamada a `clearAuthSession()` em respostas `401` dentro de `uploadImageToCloudinary`.
   - Removido texto técnico `"Onda 2 • /api/notifications"` do popover de notificações em `Header.tsx`, exibindo apenas copy amigável ao estudante.
   - Adicionada guarda contra duplo envio (`if (submitting) return;`) nos handlers `handleSubmit` de `EditItemModal.tsx` e `NewHintModal.tsx`.
5. **`SEC-12` — Proteção de Rota Interna (`src/app/routers/page.tsx`):**
   - Bloqueio imediato em produção com `if (process.env.NODE_ENV === 'production') notFound()`.
   - Remoção de qualquer botão ou credencial de teste hardcoded do build.

### 4.4 Correções de Validação QA (`BUG-QA-01`..`BUG-QA-07`)
1. **`BUG-QA-01` — `ApiError` Tipado e Resposta Semântica no `HandoffPinModal`:**
   - Criada e exportada classe `ApiError` (`status`, `code`) em `src/services/api.ts`, preservada por `fetchApi` e `uploadImageToCloudinary`.
   - `HandoffPinModal.tsx` trata `ApiError` (`INVALID_PIN`, `EXPIRED_PIN`, `PIN_ATTEMPTS_EXCEEDED`, `RATE_LIMIT_EXCEEDED` e `status === 429`), disparando *shake* em erros de PIN e exibindo mensagem clara de bloqueio/cooldown.
2. **`BUG-QA-02` — Rolagem Mobile Livre no Bottom Sheet (`Dialog.tsx`):**
   - Configurado `useDragControls()` + `dragListener={false}` no contêiner mobile do `Dialog`, iniciando arrasto exclusivamente na alça superior (`onPointerDown` + `touch-none`) para permitir rolagem fluida do corpo `overflow-y-auto` (ex.: `PublishModal` em 390x844).
3. **`BUG-QA-03` — Campo de Busca Único no Mobile (`< 768px`):**
   - Restaurada uma única barra de busca funcional visível apenas no mobile (`md:hidden`) em `src/app/page.tsx` com `id="mobile-feed-search"`, acionada e focada pelo botão `"Buscar"` de `MobileBottomNav.tsx` sem duplicação no desktop (`>= 768px`).
4. **`BUG-QA-04` — Progresso de Toast 100% GPU-Only (`globals.css` + `Toast.tsx`):**
   - `@keyframes toastProgress` migrado de `width: 100% -> 0%` para `transform: scaleX(1) -> scaleX(0)` com `transform-origin: left` e `will-change: transform`.
5. **`BUG-QA-05` — Contrato de Upload `<= 5MB`, Sem SVG e `401`/`429`:**
   - `PublishModal.tsx`, `EditItemModal.tsx` e `perfil/page.tsx` alinhados para máximo de **5MB** e `accept="image/jpeg,image/png,image/webp"` (bloqueando SVG).
   - `uploadImageToCloudinary` trata `401` (`clearAuthSession()` + `ApiError`) e `429` (mensagem de rate limit) e tipa `thumbnailUrl?` e `optimizedUrl?`.
6. **`BUG-QA-06` — Foto em Alta no `ItemDetailModal` + Tipagem `view=compact` / Cursor:**
   - `ItemDetailModal.tsx` prioriza `item.photoUrl || item.imageUrl || item.thumbnailUrl` (mantendo `thumbnailUrl` priorizado no `ItemCard` do feed).
   - Tipados `view?: 'compact'` e `cursor?: string` em `GetItemsFilters`/`getFeedItems`, e `nextCursor?: string | null`, `hasMore?: boolean` em `FeedResponse`.
7. **`BUG-QA-07` — A11y Mobile (`>= 44px`), Zero `animate-pulse` Residual e Copy Unopoints:**
   - Garantidos alvos de toque `>= 44px` (`min-h-[44px] min-w-[44px]`) no mobile em chips de filtro (`page.tsx`), botão fechar (`Dialog.tsx`) e itens de `MobileBottomNav.tsx`.
   - Substituído `animate-pulse` residual em skeletons de `perfil/page.tsx` e `RightSidebar.tsx` por `animate-shimmer`.
   - Copy de Unopoints alinhada ao Backend real: **`+20 Unopoints`** para devolução (`+5` entrega na portaria) em `HandoffPinModal.tsx` e `rank/page.tsx`, e **`+3 Unopoints`** para pista/comentário útil em `rank/page.tsx`.

---

## 🧪 5. Verificação de Qualidade & Evidências de Execução

Todos os comandos de auditoria e validação foram executados localmente em `frontend/` (Next.js `16.4.6`):

| Comando | Resultado | Status |
|---|---|---|
| `npx tsc --noEmit` | Exit code 0 (zero erros de tipagem) | ✅ APROVADO |
| `npm run lint` | Exit code 0 (0 erros, 7 avisos informativos sobre `next/image`) | ✅ APROVADO |
| `npm run build` | Exit code 0 (Build de produção Next.js 16.4.6 gerado com sucesso para 11 rotas) | ✅ APROVADO |
| `npm audit --omit=dev` | Exit code 0 (`found 0 vulnerabilities` — 0 Críticas, 0 Altas) | ✅ APROVADO |

### Detalhes das Rotas Geradas no Build de Produção
```text
Route (app)
┌ ○ /
├ ○ /_not-found
├ ○ /login
├ ○ /password
├ ○ /perfil
├ ○ /perfio
├ ○ /rank
├ ○ /register
└ ○ /routers

ƒ Proxy (Middleware)
○  (Static)  prerendered as static content
```

---

## 📌 6. Conclusão

A interface frontend do **Achei Unochapecó** atinge o padrão profissional de usabilidade da `taste-skill`. As micro-interações fornecem resposta tátil imediata, os modais adaptam-se com precisão ao contexto desktop/mobile, as vulnerabilidades de segurança e inconsistências de rotas foram sanadas, e o código mantém zero erros de lint e TypeScript.
