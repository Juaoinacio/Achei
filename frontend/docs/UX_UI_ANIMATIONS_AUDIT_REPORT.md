# 🎨 Relatório de Auditoria UX/UI, Animações (Leonxlnx/taste-skill) e Arquitetura Frontend — Projeto Achei

**Status:** Diagnóstico & Proposta Técnica (Nenhum código de produção alterado)  
**Data:** 27 de Novembro de 2026  
**Branch Analisada:** `Joaoinacio/fe-achei-ux-audit`  
**Escopo:** Frontend (`frontend/`), Integrações com Backend (`backend/`) e Diretrizes de Design/Motion baseadas na `Leonxlnx/taste-skill`.

---

## 📋 Sumário Executivo

O **Achei** possui uma proposta de valor sólida e diferenciada: substituir formulários burocráticos de achados e perdidos universitários por uma **rede social comunitária** vibrante, rápida e empática para a comunidade acadêmica da Unochapecó.

Esta auditoria realizou um diagnóstico profundo da experiência do usuário (UX/UI), da arquitetura do frontend em Next.js 16 + React 19 + Tailwind CSS v4, das integrações com o backend em Express 5 + Prisma 7, e formulou um **plano concreto de animações de alto impacto ("que ganham o usuário")** baseado nos princípios da skill de referência `Leonxlnx/taste-skill` (v2.5.1).

---

## 1. 💎 Princípios Práticos da `Leonxlnx/taste-skill` Aplicados ao Achei

A `taste-skill` estabelece diretrizes rigorosas ("anti-slop") para criar interfaces profissionais no nível de **figma.com** e **x.ai**, evitando clichês genéricos de templates de inteligência artificial.

### 1.1 Regras de Ouro da `taste-skill`
1. **Interface 90% a 95% Neutra:** O design do app deve ser limpo e elegante; as cores devem vir das fotografias reais dos pertences, avatares e badges pontuais de status.
2. **Proibição de Gradientes Roxos/Lavanda Genéricos e "Zero Verde":** O design system do Achei possui sua paleta oficial estrita (Azul Royal `#1C4398`, Amarelo Solar `#FFDC5D`, Roxo Lilás `#AC80CE`, Grafite `#232724`, Cinza `#E1E1E1`). Tons genéricos de IA ou cores fora da identidade visual (como esmeralda/verde) são vetados.
3. **Um Único Sistema Visual Coerente:** Uma única escala de espaçamento (4, 8, 12, 16, 24, 32, 48px), uma única família de cantos arredondados, um único estilo de card e tipografia estrita com contraste $\ge 4.5:1$ (e $\ge 7:1$ para textos de leitura contínua).
4. **Alvos de Toque no Mobile:** No smartphone, nenhum botão ou controle tem menos de 44px de altura, com espaçamento mínimo de 8px entre eles.

### 1.2 Os 3 Lugares Onde a Aplicação se Move (`motion.md`)
Na `taste-skill`, o movimento existe para **orientar e encantar**, nunca para distrair ou poluir. Exatamente 3 camadas de animação são permitidas:

1. **Entrada do Hero / Carregamento Inicial:**
   - Duração total $\approx 1.1\text{s}$, curva `--m-ease-enter: cubic-bezier(.22, 1, .36, 1)`.
   - Elementos essenciais aparecem de forma fluida sem esconder textos que o usuário já poderia estar lendo.
2. **Momento Memorável (*Dealt Moment*):**
   - 1 momento de destaque por tela principal (ex.: pódio com celebração no Ranking `/rank`; card de revelação da foto em `/items/[id]`).
   - Baseado em imagem, tipografia e interação tátil, sem efeito WebGL pesado desnecessário.
3. **Camada Universal de Micro-Interações:**
   - Todo link, botão, card interativo e foto responde visivelmente ao ponteiro.
   - **Elevação do Card:** O card sobe exatamente 2px (`transform: translateY(-2px)`).
   - **Zoom da Foto:** A imagem amplia suavemente de 1.02 a 1.03 dentro da moldura (`overflow: hidden; scale(1.025)`).
   - **Passo do Botão:** O botão reage ao hover subindo 1px e ao clique pressionando para baixo durante 90ms.
   - **Tokens de Tempo:**
     - `--m-in: 150ms` (hover in)
     - `--m-out: 120ms` (hover out)
     - `--m-press: 90ms` (pressionamento ativo)
     - `--m-slide: 240ms` (indicador de abas ou alternadores)
     - Curva padrão: `--m-ease: cubic-bezier(.2, .8, .2, 1)`.

### 1.3 O Que é ESTRITAMENTE PROIBIDO (*Never*)
* ❌ Elementos que aparecem/sobem só porque o usuário rolou a página (*scroll reveals* genéricos que atrasam a leitura).
* ❌ Efeito Parallax em textos ou *scroll-jacking* (bibliotecas como SmoothScroll/Lenis travando a rolagem nativa).
* ❌ Efeito de inclinação 3D (*tilt*), reflexos ou luzes móveis perseguindo o mouse (*cursor glow*).
* ❌ Carrosséis ou banners automáticos que rodam sozinhos sem ação do usuário.
* ❌ Animar propriedades pesadas de layout (`width`, `height`, `top`, `left`, `margin`, `padding`). Aceleração GPU apenas com `transform` e `opacity`.
* ❌ Desrespeitar acessibilidade: sob `prefers-reduced-motion: reduce`, todas as transições se tornam instantâneas.

---

## 2. 🏗️ Entendimento do Projeto `Achei` & Diagnóstico da Stack Frontend

### 2.1 Visão Geral do Produto
O **Achei** atende estudantes, professores e colaboradores da Unochapecó em dois cenários críticos:
* **Quem perdeu um pertence:** Precisa postar com urgência o local provável e acompanhar se colegas viram o item através de pistas e comentários.
* **Quem achou um pertence:** Pode devolver de forma solidária (acumulando Unopoints de reputação) ou entregar diretamente à Portaria Central do Bloco R, que valida a devolução via **PIN de 6 dígitos**.

### 2.2 Stack Técnica Mapeada
* **Framework:** Next.js 16.3.6 (App Router, Server Components + `'use client'`).
* **Core:** React 19.2.8 & React-DOM 19.2.8.
* **Estilização:** Tailwind CSS v4 (`@tailwindcss/postcss: ^4`, `@theme` em `src/app/globals.css`).
* **Tipografia:** Plus Jakarta Sans (`next/font/google`).
* **Ícones:** Boxicons 2.1.4 (`@import "boxicons/css/boxicons.min.css"`).
* **Linguagem:** TypeScript 5.
* **Bibliotecas de Animação Atualmente Instaladas:** **NENHUMA**. O projeto utiliza apenas transições CSS simples e três `@keyframes` pontuais de Toast em `globals.css`.
* **Gerenciamento de Estado:** Estados locais (`useState`), chamadas assíncronas com `useEffect` e sessão armazenada em `localStorage`. Sem Zustand, Redux ou TanStack Query instalados.

### 2.3 Diagnóstico de Execução, Build e Typecheck
* **Instalação de Dependências:** O diretório `frontend/node_modules/` não estava provisionado na worktree. Ao executar `npm run lint`, o comando falha por ausência do binário `eslint` no path.
* **Dívida de Roteamento Identificada:**
  - Existe uma pasta com erro de digitação: [`frontend/src/app/perfio/page.tsx`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/app/perfio/page.tsx).
  - Em [`frontend/src/app/perfil/page.tsx`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/app/perfil/page.tsx), há apenas um re-export: `export { default } from '../perfio/page';`.
  - Links internos no código redirecionam ativamente para `/perfio` (ex.: linha 77 de `perfio/page.tsx` e linha 98 de `Header.tsx`).
* **Vazamento de Página de Debug/Teste:**
  - [`frontend/src/app/routers/page.tsx`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/app/routers/page.tsx) é um catálogo interno de endpoints da API criado para testes que está exposto publicamente no roteador de produção.

---

## 3. 🔍 Diagnóstico de Usabilidade (UX/UI) & Pontos de Fricção

### 3.1 Feed & Timeline Principal ([`src/app/page.tsx`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/app/page.tsx))
* **Fricção 1 — Cartão de Pertence Estático ([`ItemCard.tsx`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/components/common/ItemCard.tsx)):**
  - O card reage com uma mudança sutil de borda (`hover:border-brand-blue/30`), mas não possui elevação física tátil de 2px nem zoom suave na imagem do produto.
  - O clique no card abre o modal de detalhes, mas a área de toque disputa espaço com os botões inferiores de Curtir, Salvar e Comentários.
* **Fricção 2 — Quebra da Regra de Cores "Zero Verde" ([`ItemCard.tsx#L250`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/components/common/ItemCard.tsx#L250)):**
  - O status resolvido está estilizado com `bg-emerald-50 text-emerald-800 border-emerald-200`. Conforme a especificação do [`ui-design-system.agent.md`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/agents/ui-design-system.agent.md#L23), tons de verde são vetados; resoluções devem adotar o Azul Royal com Amarelo Solar oficial.
* **Fricção 3 — Badges com Ícones Não Padronizadas ([`ItemCard.tsx#L119-L130`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/components/common/ItemCard.tsx#L119-L130)):**
  - O agente de UI definiu que badges de status (`PERDIDO`, `ACHADO`, `DEVOLVIDO`) devem ser puramente tipográficas, em caixa alta e sem ícones. Hoje utilizam ícones que poluem visualmente o cabeçalho do card.
* **Fricção 4 — Notificações Fantasma no Header ([`Header.tsx#L93`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/components/common/Header.tsx#L93)):**
  - O ícone de sino possui um indicador amarelo permanente de "nova notificação", mas ao clicar não há abertura de drawer ou popover, frustrando o usuário.
* **Fricção 5 — Ausência de Feedback Visual ao Filtrar:**
  - Ao alternar entre "Todos", "Perdidos" e "Achados" ou filtrar por bloco/categoria, o feed pisca de forma abrupta sem uma transição de lista fluida (*layout animation*).
* **Fricção 6 — Busca Duplicada no Mobile ([`page.tsx#L173`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/app/page.tsx#L173)):**
  - O Header possui busca e a página mobile renderiza uma segunda barra de busca logo abaixo, consumindo altura útil no primeiro scroll (*above the fold*).

### 3.2 Fluxo de Autenticação ([`src/app/login/`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/app/login/page.tsx), [`register/`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/app/register/page.tsx), [`password/`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/app/password/page.tsx))
* **Fricção 7 — Mensagens de Erro Rígidas:** Erros de credenciais ou campos inválidos surgem com transição básica sem animação de expansão suave de altura.
* **Fricção 8 — Transição de Alternância de Senha:** O botão de mostrar/ocultar senha troca o ícone de forma seca sem rotação ou fade suave.
* **Fricção 9 — Redirecionamento com Typo:** Em [`login/page.tsx#L26`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/app/login/page.tsx#L26), o redirecionamento pós-login direciona para URLs como `/perfio` caso o usuário venha dessa rota.

### 3.3 Perfil & Gamificação ([`src/app/perfio/`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/app/perfio/page.tsx) & [`src/app/rank/`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/app/rank/page.tsx))
* **Fricção 10 — Upload de Mídia Abrupto:** O upload direto da imagem de capa ou avatar aciona um Toast fixo no canto superior direito, sem barra de progresso radial ou efeito de revelação sobre o avatar.
* **Fricção 11 — Pódio Estático no Ranking:** A página `/rank` exibe o 1º, 2º e 3º colocados em cards lado a lado, sem a dinâmica de entrada em cascata com alturas de pódio que valorizam o reconhecimento social.

### 3.4 Modais & Diálogos ([`src/components/modals/`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/components/modals/))
* **Fricção 12 — Modal de Detalhes com Altura Rígida ([`ItemDetailModal.tsx#L241`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/components/modals/ItemDetailModal.tsx#L241)):**
  - A classe `lg:h-[650px]` impõe altura fixa que prejudica telas de notebooks comuns (ex.: resolução de 1366x768), cortando comentários e a caixa de digitação.
* **Fricção 13 — Falta de Drawer Mobile:** Em telas móveis, todos os modais abrem centralizados ocupando a tela com bordas arredondadas simples, em vez de se comportarem como um *Bottom Sheet Drawer* moderno (com arrasto para baixo para fechar).

---

## 3.5 🔌 Diagnóstico de Integração com o Backend (Alinhamento com o Time de API)

Mapeamos discrepâncias críticas entre o contrato esperado pelo frontend e os controladores do backend:

| Funcionalidade | Endpoint no Frontend | Rota Real no Backend | Diagnóstico / Ajuste Necessário |
|---|---|---|---|
| **Lista de Blocos** | `GET /api/campus-blocks` (em `routers/page.tsx`) vs `GET /api/blocks` (em `api.ts`) | `GET /api/blocks` ([`block.routes.ts`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/backend/src/routes/block.routes.ts)) | **Inconsistência:** O catálogo de rotas e algumas chamadas usam `/campus-blocks`. O backend só responde em `/blocks`. |
| **Criar Reivindicação** | `POST /api/claims` com `{ itemId }` (em `routers/page.tsx`) | `POST /api/items/:itemId/claims` ([`item.routes.ts#L61`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/backend/src/routes/item.routes.ts#L61)) | **Rota quebrada:** O backend não escuta `POST /claims`, mas sim a rota aninhada no item. |
| **Validar PIN de Devolução** | `confirmPinDelivery(targetClaimId, code)` em `HandoffPinModal.tsx` | `POST /api/claims/:id/confirm` com `{ code: "123456" }` ([`claim.routes.ts#L16`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/backend/src/routes/claim.routes.ts#L16)) | **Falta de Parâmetro:** O `ItemCard.tsx` e a `page.tsx` chamam `onOpenPinModal(item)`, mas **não possuem o `claimId`**. O modal recorre ao mock `'sample-claim-id'`, quebrando em produção. |
| **Atualizações em Tempo Real** | Polling manual via `fetchItems()` | Não implementado (Sem SSE ou WebSocket) | Comentários e pistas novas não chegam sem recarregar o feed. |
| **Contador de Não Lidas** | Ícone estático | Sem endpoint específico de notificações | Necessário endpoint `GET /api/notifications` para alimentar o sino. |

---

## 4. 🚀 Proposta de Animações de Alto Impacto (Baseadas na `taste-skill`)

Para transformar o Achei em uma experiência fluida sem abrir mão de performance e responsividade a 60fps, propomos a adoção da biblioteca oficial **`motion`** (versão 12+, compatível nativamente com React 19 e Next.js 16) associada a tokens utilitários de animação no Tailwind v4.

### 4.1 Biblioteca Recomendada: `motion` (anterior Framer Motion)
* **Por que `motion`:**
  - Compatibilidade completa com React 19 e App Router (suporte a Server e Client Components).
  - Controle declarativo de transições de layout (`layoutId` e `layout`), essencial para abas segmentadas e reorganização de cards de feed.
  - Suporte nativo a aceleração de hardware por GPU (`transform-gpu`) e respeito automático à preferência `prefers-reduced-motion`.
  - Tipagem TypeScript estrita e suporte a gestos de arrasto para o *Bottom Sheet* mobile.

### 4.2 Matriz Concreta de Animações por Componente e Tela

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                       SISTEMA DE ANIMAÇÕES TASTE-SKILL                      │
├─────────────────────┬───────────────────────────┬───────────────────────────┤
│ Camada              │ Componentes               │ Comportamento & Física    │
├─────────────────────┼───────────────────────────┼───────────────────────────┤
│ Micro-Interações    │ ItemCard, Button, Action  │ Hover lift 2px, press 90ms│
│                     │ Icons (Like, Bookmark)    │ Spring pop, zoom 1.025    │
├─────────────────────┼───────────────────────────┼───────────────────────────┤
│ Transição & Layout  │ Filtros, Abas, Feed Grid  │ LayoutId slide 240ms,     │
│                     │                           │ Stagger list de 40ms      │
├─────────────────────┼───────────────────────────┼───────────────────────────┤
│ Diálogos & Drawers  │ Modais, Bottom Sheet      │ iOS-style sheet no mobile,│
│                     │                           │ Spring zoom-in no desktop │
├─────────────────────┼───────────────────────────┼───────────────────────────┤
│ Estados Vivos       │ Skeletons, Empty, Sucesso │ Wave Shimmer, Bob 3.2s,   │
│                     │                           │ Checkmark SVG Draw        │
└─────────────────────┴───────────────────────────┴───────────────────────────┘
```

#### Detalhamento das Implementações:

1. **Cartão do Pertence (`ItemCard`):**
   - **Hover Lift:** Transição de elevação de exatamente 2px (`transform: translateY(-2px)`), com sombra sutil em `--ease: cubic-bezier(.2, .8, .2, 1)`.
   - **Photo Frame Zoom:** A imagem do pertence possui contêiner com `overflow: hidden; rounded-xl`. No hover do card, a imagem recebe `scale: 1.025` em 400ms (`--m-image`).
   - **Micro-interação de Curtir (Like):** Animação de *Heart Pop Spring* com pulso de escala `[1, 1.3, 0.95, 1]` ao favoritar, com atualização otimista instantânea do contador numérico.
   - **Micro-interação de Salvar:** Efeito de preenchimento suave do marcador com deslocamento de 1px.

2. **Abas Segmentadas e Filtros (`page.tsx` & `perfil/page.tsx`):**
   - **Indicador Deslizante com `layoutId`:** O fundo azul da aba ativa não pisca; ele viaja suavemente entre as opções ("Todos", "Perdidos", "Achados") em 240ms com `layoutId="activeTabIndicator"`.
   - **Stagger na Lista do Feed:** Ao carregar ou alternar categorias, os novos cards entram em cascata com atraso de apenas 0.04s (`staggerChildren: 0.04`), gerando sensação de dinamismo sem reter o usuário.

3. **Modais e Diálogos (`Dialog.tsx` & `ItemDetailModal.tsx`):**
   - **Desktop ($\ge 1024\text{px}$):** Entrada com escala de 0.96 para 1.0 e opacidade em 180ms usando a curva de amortecimento `--m-ease-enter: cubic-bezier(.22, 1, .36, 1)`.
   - **Mobile ($< 1024\text{px}$):** Transformação em **Bottom Sheet Drawer** que surge de baixo (`translateY(100%) -> translateY(0)`), com puxador tátil no topo e suporte a fechar deslizando o dedo para baixo (*drag to dismiss*).

4. **Estados Vivos (Skeletons & Feedback):**
   - **Wave Shimmer:** Substituição do piscar repetitivo de `animate-pulse` por uma onda gradiente contínua em escala de cinza (`bg-gradient-to-r from-slate-100 via-slate-200 to-slate-100 bg-[length:200%_100%] animate-shimmer`).
   - **Empty States:** O ícone da pasta ou lupa vazia recebe flutuação suave e contínua de 3.2s (`--m-bob: 3.2s translateY(-4px)`).
   - **Validação do PIN & Devolução com Sucesso:** No fechamento da entrega, uma celebração de feedback tátil exibe o desenho progressivo do ícone de confirmação (SVG `stroke-dasharray` animado) e um badge vibrante de `+10 Unopoints`.

5. **Regras de Performance 60fps & Acessibilidade:**
   - Assegurar `will-change: transform` apenas nos momentos de animação para liberar memória GPU do navegador.
   - Ativação de `@media (prefers-reduced-motion: reduce)`: transições reduzem o tempo para `0ms`, botões alteram apenas tonalidades de cor e modais abrem instantaneamente.

---

## 5. 🗺️ Roadmap Priorizado de Melhorias (Frontend + Alinhamentos)

Organizado por **Impacto vs. Esforço** entre os 3 Agentes do Frontend e os tópicos para alinhamento com **Segurança**, **QA** e o **Time de Backend**.

### 5.1 Agente de Design System & Componentes (UI/UX & Motion)
* **Quick Wins (Esforço Baixo / Alto Impacto):**
  - [ ] **Expurgar Violação de Cores:** Substituir as classes verdes (`emerald`) em [`ItemCard.tsx#L250`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/components/common/ItemCard.tsx#L250) pelas cores oficiais Azul Royal e Amarelo Solar da Unochapecó.
  - [ ] **Badges Tipográficas Oficiais:** Remover ícones internos das badges de status (`PERDIDO`, `ACHADO`, `DEVOLVIDO`) em conformidade com o guia de design.
  - [ ] **Tokens de Micro-interação no Tailwind v4:** Injetar `--m-in: 150ms`, `--m-out: 120ms`, `--m-press: 90ms`, `--m-ease` e o efeito de elevação `hover:-translate-y-0.5` no `Card.tsx` e `ItemCard.tsx`.
  - [ ] **Efeito Tátil nos Botões:** Adicionar feedback de compressão ativa (`active:translate-y-0.5 active:scale-[0.98]`) no componente base [`Button.tsx`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/components/ui/Button.tsx).
* **Médio Prazo (Esforço Médio / Alto Impacto):**
  - [ ] **Bottom Sheet Drawer no Mobile:** Refatorar [`Dialog.tsx`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/components/ui/Dialog.tsx) para renderizar gaveta móvel inferior arrastável no smartphone.
  - [ ] **Responsividade Flexível de [`ItemDetailModal.tsx`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/components/modals/ItemDetailModal.tsx):** Eliminar a altura fixa de 650px, adotando `max-h-[85vh]` com rolagem interna elástica para compatibilidade com telas 1366x768.
  - [ ] **Popdown de Notificações no Header:** Implementar a lista de alertas reais para tornar o ícone de sino funcional.

### 5.2 Agente de Estado & Integração (Fluxo de Dados & Alinhamento Backend)
* **Quick Wins:**
  - [ ] **Correção do Typo de Rota:** Renomear a pasta [`src/app/perfio`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/app/perfio/) para `src/app/perfil` e atualizar todas as referências de links no projeto.
  - [ ] **Proteção da Rota de Debug:** Restringir o acesso a [`src/app/routers`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/app/routers/) apenas a ambientes de desenvolvimento (`process.env.NODE_ENV !== 'production'`).
  - [ ] **Correção do Fluxo de PIN:** Permitir que o modal de validação presencial receba a `claim` ativa vinculada ao item para envio correto do endpoint `POST /claims/:id/confirm`.
* **Médio Prazo:**
  - [ ] **Adoção do TanStack Query v5 (ou SWR):** Implementar cache inteligente de dados, eliminando o refetch excessivo e fornecendo *Optimistic UI* nativo para curtidas e salvamentos.
  - [ ] **Uniformização de Endpoints com o Bot Backend:** Unificar a rota de blocos para `/blocks` e alinhar o payload de criação de reivindicações.
  - [ ] **Server-Sent Events (SSE) para Pistas:** Criar conexão leve para receber novos comentários em tempo real enquanto o usuário visualiza o modal de detalhes.

### 5.3 Agente de Performance Web
* **Quick Wins:**
  - [ ] **Migração para `next/image`:** Substituir as tags padrão `<img>` por `next/image` nos cards e avatares, habilitando conversão automática para WebP/AVIF e miniaturas com efeito *blur-up*.
  - [ ] **Aceleração de Hardware nos Cards:** Adicionar `transform-gpu` nas classes dos componentes em animação.
* **Médio Prazo:**
  - [ ] **Infinite Scroll com Virtualização:** Substituir o carregamento estático de 50 itens por paginação infinita baseada em `IntersectionObserver`.
  - [ ] **Otimização de Métricas Core Web Vitals:** Garantir LCP $< 2.0\text{s}$ eliminando flashes no carregamento do banner do perfil.

---

### 5.4 🛡️ Pontos de Atenção para Segurança
1. **Credenciais Expostas no Docker Compose:** No arquivo [`docker-compose.yml`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/docker-compose.yml#L32-L36), o segredo de JWT (`JWT_SECRET`) e as chaves de API da Cloudinary (`CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`) estão declarados em texto puro. Devem ser migrados imediatamente para variáveis de ambiente `.env` não versionadas.
2. **Armazenamento de Token JWT:** Atualmente o token é armazenado em `localStorage` ([`api.ts#L12`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/services/api.ts#L12)), o que expõe a sessão a ataques de XSS caso algum script malicioso seja injetado. Recomenda-se a transição para cookies `HttpOnly` com proteção `SameSite=Lax`.
3. **Upload de Imagens:** O upload via [`api.ts#L378`](file:///C:/Users/Joao%20inacio/orca/workspaces/Achei/fe-achei-ux-audit/frontend/src/services/api.ts#L378) envia arquivos multipart diretamente pelo backend. É crucial manter validação rígida de MIME-type e tamanho máximo no middleware Multer do backend para evitar estouro de memória ou envio de arquivos executáveis.

---

### 5.5 🧪 Pontos de Atenção para QA
1. **Jornada Crítica de Ponta a Ponta:**
   - `Estudante A` publica pertence perdido com foto e bloco -> `Estudante B` visualiza e insere pista -> `Estudante A` marca pista como útil -> Reivindicação iniciada -> Portaria do Bloco R insere o PIN de 6 dígitos -> Status transiciona para `RECUPERADO` -> Unopoints são creditados.
2. **Testes de Regressão de Movimento:**
   - Validar se a interface opera sem falhas em navegadores com a preferência de acessibilidade `prefers-reduced-motion` ativada.
3. **Testes de Viewport Real:**
   - Homologação visual nas larguras críticas de 390px (iPhone padrão) e 320px (telas móveis compactas), garantindo ausência de barras de rolagem horizontais indesejadas e alvos de toque superiores a 44px.

---

## 📌 Conclusão & Próximos Passos
O projeto **Achei** possui base técnica moderna e pronta para se destacar. As implementações propostas nesta auditoria trazem refinamento visual e sensorial de alto padrão (*design taste*), corrigem dívidas técnicas pontuais de roteamento e garantem que o usuário da Unochapecó se sinta em uma rede social universitária rápida, segura e envolvente.

Aguardamos a aprovação do dono para iniciar a fase de implementação junto aos três agentes frontend!
