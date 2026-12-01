# 📋 Relatório Consolidado de Auditoria de QA — Projeto Achei

**Projeto:** Achei — Achados e Perdidos Universitário (Unochapecó)  
**Data da Auditoria:** 27 de Novembro de 2026  
**Auditor Responsável:** Bot QA (Quality Assurance Audit Worker)  
**Branch Base:** `Joaoinacio/qa-audit-achei` | **Commit Base:** `5fea8fa` (`feat(docker): configure Dockerfile, .dockerignore and docker-compose for PostgreSQL and API orchestration`)  
**Status do Diagnóstico:** Concluído com Sucesso (Somente Leitura — Zero Alterações em Código de Produção)

---

## 1. Resumo Executivo & Entendimento Profundo do Achei

### 1.1 Domínio e Propósito do Produto
O **Achei** é uma plataforma colaborativa de achados e perdidos concebida especificamente para o ecossistema universitário da **Unochapecó**. Rompendo com o modelo burocrático tradicional de cadernos de portaria ou formulários lentos, o produto adota **dinâmica, visual e usabilidade de rede social comunitária**:
- **Feed Cronológico & Visual:** Timeline estilo rede social com fotos, localização por blocos do campus, categorias e tags de status (`PERDIDO`, `ACHADO`, `PORTARIA`, `RECUPERADO`).
- **Engajamento & Colaboração:** Estudantes e funcionários interagem postando **"Pistas"** nos itens, curtindo e salvando publicações para acompanhamento.
- **Segurança & Custódia Presencial:** Resolução de casos e retirada via validação de características secretas do item e **PIN de 6 dígitos**, com suporte a itens sob custódia de portarias/secretarias de bloco.
- **Gamificação Acadêmica:** Sistema de Unopoints, medalhas (badges) desbloqueáveis e ranking comunitário de guardiões.

### 1.2 Stack Tecnológica Mapeada
- **Frontend:**
  - **Framework:** Next.js 16.3.6 (App Router com Turbopack habilitado).
  - **UI / Core:** React 19.2.8 e React DOM 19.2.8.
  - **Estilização:** Tailwind CSS v4 (`@tailwindcss/postcss` 4.x) com tokens da identidade institucional (`brand-blue: #1C4398`, `brand-lilac: #AC80CE`, `brand-yellow: #FFDC5D`, `brand-dark: #232724`, `brand-gray: #E1E1E1`).
  - **Iconografia:** Boxicons v2.1.4.
  - **Bibliotecas de Motion/Animação Atuais:** **Nenhuma instalada**. Transições são baseadas em classes puras de Tailwind e três keyframes em `globals.css` para Toasts.
- **Backend:**
  - **Servidor:** Node.js com Express 5.2.1 (TypeScript 7.0.2 via `tsx`/`tsc`).
  - **Banco de Dados & ORM:** PostgreSQL 16 com Prisma ORM 7.10.0 (`@prisma/client` e `@prisma/adapter-pg`).
  - **Validação de Dados:** Zod 4.6.5.
  - **Autenticação:** JWT (`jsonwebtoken` 9.0.3) e criptografia de senhas com `bcryptjs` 3.0.3 (fator 10).
  - **Armazenamento de Mídia:** Cloudinary SDK v2.11.0 e Multer 2.4.0 para upload multipart de fotos.
- **Infraestrutura:** Docker Compose orquestrando PostgreSQL e serviço de API Express.

---

## 2. Visão do Agente de Auditoria de Requisitos & UX/Usabilidade

### 2.1 Mapa de Rotas, Telas e Jornadas Principais
O ecossistema é dividido em 7 rotas públicas/autenticadas e 1 rota técnica de teste:

| Rota | Tipo | Papel & Jornada do Usuário | Componentes Chave |
| :--- | :--- | :--- | :--- |
| `/` | Pública | **Feed Principal & Descoberta:** Feed timeline, filtros combinados (tipo, bloco do campus, categoria, busca textual), atalhos de abas laterais (Meus Itens, Salvos, Devolvidos). | `Header`, `Sidebar`, `RightSidebar`, `ItemCard`, `MobileBottomNav` |
| `/login` | Pública | **Acesso do Usuário:** Autenticação institucional `@unochapeco.edu.br`. Redireciona com parâmetro `redirect` pós-autenticação. | Split-screen card, `Input`, `Button` |
| `/register` | Pública | **Cadastro Institucional:** Entrada de novos estudantes com seleção dinâmica de curso universitário via combobox. | `CourseCombobox`, `Input`, `Button` |
| `/password` | Pública | **Recuperação de Acesso:** Fluxo em duas etapas simulando envio de link seguro temporário para e-mail institucional. | Formulário em 2 steps, dicas de TI |
| `/perfil` (e `/perfio`) | Autenticada | **Gestão de Perfil & Atividades:** Dados do aluno, medalhas, pontuação de Unopoints, blocos frequentes e histórico de publicações. | Modais de edição de perfil, `Avatar`, abas de status |
| `/rank` | Autenticada | **Ranking & Prova Social:** Leaderboard com pódio dos Top 3 estudantes e lista de conquistas acadêmicas por período. | Pódio Top 3, chips de períodos, galeria de badges |
| `/routers` | Dev / QA | **Catálogo & Teste de Rotas:** Ferramenta interativa de inspeção de 15+ endpoints REST com acionamento 1-clique de sessão de teste. | Painel interativo de payloads e status HTTP |
| `/_not-found` | Pública | **Página 404:** Recuperação amigável para rotas inexistentes com atalhos de retorno ao feed. | Ilustração, busca e botão de retorno |

### 2.2 Pontos de Fricção de Usabilidade Mapeados

#### 🔴 Fricção Crítica de Roteamento: Rota `/perfio` vs `/perfil`
- **Problema:** A implementação real da página de perfil reside em `frontend/src/app/perfio/page.tsx` (1.040 linhas) e `frontend/src/app/perfil/page.tsx` é apenas um re-export. Links de navegação oficiais no `Header.tsx` (L98) e no `MobileBottomNav.tsx` (L41) apontam explicitamente para `/perfio`.
- **Impacto no Usuário:** Cria inconsistência visual de URL no navegador, estranhamento do estudante com o erro de digitação ("perfio") e potencial quebra de bookmarks ou compartilhamento de links.

#### 🟡 Fricção no Feed e Busca (Flickering & Ausência de Skeletons)
- **Problema:** Ao digitar na busca ou alternar blocos/categorias, o componente dispara uma chamada com debounce de 250ms. Durante a transição, a tela limpa o conteúdo anterior e exibe um spinner central simples, causando solavancos visuais (*layout shift* perceptível).
- **Impacto no Usuário:** Sensação de lentidão e quebra de contexto visual no smartphone enquanto caminha pelo campus.

#### 🟡 Fricção no Fluxo de Publicação de Pertence (`PublishModal`)
- **Problema:** O modal de publicação é verticalmente extenso no mobile. O upload de foto para o Cloudinary não gera pré-visualização instantânea local (`URL.createObjectURL`), deixando o usuário apenas com um texto de carregamento até a resposta completa do servidor.
- **Impacto no Usuário:** Incerteza se a foto foi aceita ou se o aplicativo travou, especialmente em conexões 4G/5G oscilantes nos blocos do campus.

#### 🟡 Fricção na Validação de Retirada por PIN (`HandoffPinModal`)
- **Problema:** A validação bem-sucedida do PIN de 6 dígitos exibe apenas um texto verde e fecha o modal após 1,2s.
- **Impacto no Usuário:** Subutilização de um momento de alto valor emocional (a devolução do pertence ao dono). Falta sensação de conquista (ganho de +10 Unopoints).

---

### 2.3 Mapa de Oportunidades de Animações & Micro-interações (`taste-skill`)

Para alinhar com o **Frontend** guiado pela `Leonxlnx/taste-skill`, mapeamos os pontos exatos onde motion melhora a experiência sem poluir:

```mermaid
flowchart TD
    A["Jornada no Achei"] --> B["Descoberta & Feed"]
    A --> C["Interação Social & Pistas"]
    A --> D["Ações Críticas & PIN"]
    A --> E["Feedback de Estado"]

    B --> B1["Skeleton Shimmer Cards (reduz CLS)"]
    B --> B2["Stagger Fade-In de 50ms nos Cards"]
    
    C --> C1["Micro-pop no Like (spring scale 0.85 -> 1.15 -> 1.0)"]
    C --> C2["Bookmark Save com preenchimento elástico"]

    D --> D1["PIN Inputs: Auto-focus com slide sutil"]
    D --> D2["PIN Errado: Shake horizontal suave (±6px)"]
    D --> D3["PIN Correto: Confetti discreto + Pop +10 Unopoints"]

    E --> E1["Drawers Mobile com drag-to-dismiss"]
    E --> E2["Empty States animados com floating suave"]
```

#### Onde Animações Devem ser Aplicadas:
1. **Feedback Tátil em Likes e Saves (`ItemCard.tsx` e `ItemDetailModal.tsx`):** Efeito de escala elástica (`spring`) ao curtir ou salvar um pertence, confirmando a ação instantaneamente antes da resposta da API.
2. **Validação de PIN de 6 Dígitos (`HandoffPinModal.tsx`):**
   - *Erro no PIN:* Animação de `shake` horizontal suave de 250ms nos 6 inputs caso o código esteja incorreto ou expirado.
   - *Sucesso:* Animação expansiva do checkmark em tom amarelo/verde e contador animado exibindo `+10 Unopoints` creditados na reputação.
3. **Skeleton Screens & Shimmer Effects:** Substituição dos spinners genéricos de carregamento por cartões skeleton com gradiente animado suave nos cards do feed, ranking e detalhes.
4. **Bottom Sheet / Drawer no Mobile:** Transformar modais centralizados pesados em *drawers* que deslizam de baixo para cima (`slide-up`) em telas menores que 1024px, com suporte a gesto de fechar ao puxar para baixo.
5. **Pré-visualização Instantânea de Imagem:** Transição suave com `fade-in` da miniatura da foto selecionada no upload via `FileReader` ou `URL.createObjectURL`.

#### Onde Animações Devem ser EVITADAS:
- **Transições de Rota Longas (> 200ms):** Em um app de achados e perdidos, o usuário frequentemente está procurando seu documento ou chave com pressa.
- **Scroll Hijacking ou Parallax Acentuado:** Prejudica a navegação fluida em feeds longos e consome bateria desnecessariamente em dispositivos móveis.
- **Animações em Loop Contínuo nos Cards:** Cards no feed devem ser calmos; badges pulsando eternamente geram fadiga visual.

---

### 2.4 Acessibilidade (A11y) & Performance de Motion

#### 1. Suporte a `prefers-reduced-motion` (Ausência Detectada)
- **Diagnóstico:** Uma busca em todo o código-fonte por `prefers-reduced-motion` retornou **zero ocorrências**.
- **Risco:** Usuários com labirintite, sensibilidade vestibular ou preferências de redução de movimento do sistema operacional continuam recebendo todas as transições e spins.
- **Diretriz de QA:** Configurar no Tailwind CSS v4 e no CSS global:
  ```css
  @media (prefers-reduced-motion: reduce) {
    *, ::before, ::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
      scroll-behavior: auto !important;
    }
  }
  ```

#### 2. Performance de Renderização (GPU vs Reflow)
- **Diagnóstico:** As transições atuais em `globals.css` utilizam `transform: translate3d(...)` e `scale(...)`, o que é excelente pois opera no compositor da GPU.
- **Recomendação:** Garantir que futuras animações de modais e accordions **não animem propriedades de layout** (`height`, `max-height`, `width`, `top`, `margin`), que provocam recálculo de reflow e perda de FPS em celulares de entrada.

#### 3. Foco Visível e Navegação por Teclado
- **Diagnóstico:** Vários elementos clicáveis interativos (ex: chips de filtragem e cartões com `onClick`) não possuem suporte nativo a teclado (`tabIndex={0}`, `role="button"` e evento `onKeyDown` para Enter/Space).
- **Recomendação:** Assegurar `focus-visible:ring-2 focus-visible:ring-brand-blue` em todos os elementos de ação.

---

## 3. Visão do Agente de Testes Automatizados & E2E/Regressão

### 3.1 Execução de Scripts Existentes: Evidências e Resultados

Executamos os pipelines de verificação estática, typecheck e build em ambos os ecossistemas (`frontend` e `backend`).

```
┌─────────────────┬──────────────────────┬───────────┬────────────────────────────────────────────┐
│ Módulo          │ Comando Executado    │ Exit Code │ Status / Evidência                         │
├─────────────────┼──────────────────────┼───────────┼────────────────────────────────────────────┤
│ backend         │ npx prisma generate  │ 0 (após)  │ Requer DATABASE_URL no ambiente            │
│ backend         │ npm run typecheck    │ 0         │ Sucesso: 0 erros de tipagem TypeScript     │
│ backend         │ npm run build        │ 0         │ Sucesso: Compilação tsc limpa em dist/     │
│ frontend        │ npx tsc --noEmit     │ 0         │ Sucesso: 0 erros de tipagem TypeScript     │
│ frontend        │ npm run lint         │ 1 (FALHA) │ Falha: 82 problemas (65 erros, 17 warnings)│
│ frontend        │ npm run build        │ 0         │ Sucesso: 11 rotas estáticas compiladas     │
│ Ambos           │ Testes unitários/E2E │ N/A       │ Inexistentes: Sem runner configurado       │
└─────────────────┴──────────────────────┴───────────┴────────────────────────────────────────────┘
```

---

### 3.2 Registro Estruturado de Bugs Identificados

#### 🐛 BUG-01: Falha no Linter do Frontend com 65 Erros de Tipagem e Hooks
- **O que quebrou?** A execução de `npm run lint` (`eslint`) no diretório `frontend` encerra com código de saída `1`, acusando **82 problemas (65 erros e 17 warnings)**.
- **Como reproduzir?**
  ```powershell
  cd frontend
  npm run lint
  ```
- **Esperado vs. Obtido:**
  - *Esperado:* Código de saída 0 com zero erros de lint.
  - *Obtido:* Exit code 1.
  - *Causas Raízes:*
    1. `@typescript-eslint/no-explicit-any`: Uso excessivo de `any` em `api.ts`, `page.tsx`, `routers/page.tsx` e `perfio/page.tsx`.
    2. `react-hooks/set-state-in-effect`: Chamadas síncronas de `setState` dentro de corpos de `useEffect` (ex: `page.tsx:29:7` e `CourseCombobox.tsx:75:7`), gerando risco de renderizações em cascata e degradação de performance.

#### 🐛 BUG-02: Quebra de Geração do Prisma no Backend por Ausência de `.env`
- **O que quebrou?** `npx prisma generate` falha ao tentar carregar a configuração caso a variável de ambiente `DATABASE_URL` não esteja definida explicitamente no ambiente de execução.
- **Como reproduzir?**
  ```powershell
  cd backend
  npx prisma generate
  ```
- **Esperado vs. Obtido:**
  - *Esperado:* Geração do Prisma Client mesmo sem conexão ativa ao banco de dados ou fallback seguro com base em `.env.example`.
  - *Obtido:* Erro `PrismaConfigEnvError: Cannot resolve environment variable: DATABASE_URL`.
  - *Nota:* O repositório contém apenas `.env.example`. Ao injetar `DATABASE_URL` temporariamente via ambiente, o comando executa com código 0 e o typecheck passa integralmente.

#### 🐛 BUG-03: Roteamento Inconsistente e Typo na Rota `/perfio`
- **O que quebrou?** A rota de perfil está fisicamente implementada sob o nome `/perfio` (`src/app/perfio/page.tsx`), e componentes de navegação (`Header.tsx:98`, `MobileBottomNav.tsx:41`) direcionam o usuário para `/perfio` em vez da rota correta `/perfil`.
- **Como reproduzir?**
  Acessar a aplicação no browser, efetuar login e clicar no avatar ou no botão "Perfil" da barra inferior. A URL no navegador torna-se `http://localhost:3000/perfio`.
- **Esperado vs. Obtido:**
  - *Esperado:* Rota padrão semântica `/perfil`.
  - *Obtido:* Rota com erro de digitação `/perfio`.

---

### 3.3 Matriz de Casos de Borda Críticos para Regressão

| ID | Caso de Borda | Cenário de Teste | Comportamento Esperado de QA |
| :---: | :--- | :--- | :--- |
| **CB-01** | **Cliques Duplos em Transições** | Usuário clica repetidamente no botão "Curtir", "Salvar" ou "Publicar Item" enquanto a animação e requisição ocorrem. | Debounce/throttle de ação; desabilitar botão com `isLoading` para evitar requisições duplicadas ou pontuação fantasma. |
| **CB-02** | **Redução de Movimento Ativa** | Usuário ativa `prefers-reduced-motion` no SO (Windows/iOS/Android). | Todas as animações de zoom, slide e bounce devem ser suprimidas instantaneamente, mantendo apenas fade imediato ou corte direto. |
| **CB-03** | **Offline / Conexão 3G Lenta** | Usuário tenta publicar pertence ou carregar feed com conexão instável. | Exibição de Skeleton persistente com indicador amigável de timeout e botão de "Tentar Novamente", sem quebrar o layout. |
| **CB-04** | **PIN Incorreto Repetido** | Usuário erra o PIN de 6 dígitos 3 vezes consecutivas no `HandoffPinModal`. | Feedback com animação de `shake`, limpeza dos dígitos e bloqueio temporário por rate-limiting com alerta visual. |
| **CB-05** | **Empty State em Filtro Extremo** | Busca textual combinada com bloco sem nenhum pertence correspondente. | Card de estado vazio amigável com botão de 1-clique "Limpar todos os filtros". |
| **CB-06** | **Dispositivos Móveis com Teclado Aberto** | Usuário abre o `PublishModal` em tela mobile pequena (ex: iPhone SE 375px) com teclado virtual aberto. | O modal deve manter rolagem fluida e manter visíveis os botões de ação sem sobreposição pelo teclado. |

---

### 3.4 Pontos de Atenção de Segurança (Para Alinhamento com Bot Segurança)
1. **Força Bruta no PIN de 6 Dígitos (`/api/claims/:id/confirm`):**
   - O PIN é numérico e possui 1.000.000 de combinações (`000000` a `999999`).
   - O backend atual **não possui rate-limiting implementado** nesta rota, permitindo ataques de enumeração automatizada caso um usuário mal-intencionado queira adivinhar o PIN de entrega.
   - *Ação sugerida:* Limitar a 5 tentativas com bloqueio temporário da reivindicação.
2. **Dados Sensíveis em Descrições Públicas:**
   - A especificação técnica (RN03) exige omitir detalhes particulares em achados valiosos (senhas, dinheiro interno, papeis de parede).
   - O frontend atualmente não exibe nenhum aviso contextual ao usuário que está cadastrando um item achado de valor alto para lembrá-lo de não expor tais dados.
3. **Upload de Imagens Multipart:**
   - O endpoint `/api/upload` deve validar `magic numbers` / assinaturas de arquivo binário no servidor para garantir que arquivos maliciosos renomeados como `.jpg` não sejam aceitos.

---

## 4. Propostas Priorizadas de Melhoria

### 4.1 Priorização para o BOT FRONTEND (Design System & Motion com `taste-skill`)

#### 🟢 Quick Wins (Imediatos — 1 a 2 dias)
1. **Normalizar Roteamento:** Renomear a pasta `src/app/perfio` para `src/app/perfil`, atualizando os links no `Header.tsx`, `MobileBottomNav.tsx` e eliminando o arquivo duplicado.
2. **Suporte a `prefers-reduced-motion`:** Inserir a diretiva global de acessibilidade para movimento reduzido no Tailwind v4 / `globals.css`.
3. **Saneamento de ESLint:** Substituir os tipos `any` nas funções de serviço `api.ts` pelos tipos já existentes em `types/index.ts` e refatorar `useEffect`s que causam re-render em cascata (`react-hooks/set-state-in-effect`).

#### 🟡 Curto Prazo (3 a 5 dias)
4. **Implementar Micro-interações Táteis:**
   - Adicionar efeito `spring scale` ao curtir e salvar cards.
   - Adicionar animação de `shake` no `HandoffPinModal` ao errar o PIN.
   - Adicionar micro-feedback comemorativo (badge animado `+10 Unopoints`) ao confirmar a devolução.
5. **Pré-visualização Instantânea de Fotos no Modal:**
   - Exibir a imagem imediatamente via `URL.createObjectURL(file)` enquanto o upload para o Cloudinary ocorre em segundo plano.
6. **Skeletons com Efeito Shimmer:**
   - Criar `ItemCardSkeleton` para o feed e perfis, substituindo os spinners genéricos e eliminando o CLS durante buscas.

#### 🔵 Médio Prazo (Sprint seguinte)
7. **Bottom-Drawers no Mobile:** Transformar os modais `ItemDetailModal` e `PublishModal` em drawers arrastáveis com gesto de deslizar para baixo no mobile.
8. **Migração de Middleware para Proxy:** Adequar a convenção de middleware para a especificação recomendada do Next.js 16 (`proxy`).

---

### 4.2 Priorização para o BOT BACKEND
1. **Configuração de Ambiente Padrão:** Disponibilizar script que valide a presença de `DATABASE_URL` antes de rodar Prisma ou gerar valores mock em ambiente de teste local.
2. **Rate Limiting em Rotas Sensíveis:** Implementar middleware de rate limit (ex: `express-rate-limit`) nos endpoints `/api/auth/login` e `/api/claims/:id/confirm`.
3. **Validação Estrita de Mídia no Upload:** Assegurar que o upload via Cloudinary/Multer valide tipos MIME e tamanho máximo de arquivo (ex: máximo 5MB por foto).

---

### 4.3 Priorização para o BOT SEGURANÇA
1. **Mecanismo de Lockout no PIN de Devolução:** Bloquear a tentativa de validação do claim após 5 falhas consecutivas, notificando a portaria ou o autor do item.
2. **Sanitização de Entradas de Texto:** Aplicar sanitização contra injeção de HTML/Scripts nos campos de comentários/pistas e descrições de pertences.
3. **Auditoria de Sessões:** Garantir a expiração automática de sessões antigas na tabela `UserSession`.

---

### 4.4 Priorização para o BOT QA
1. **Configuração de Suite de Testes E2E (Playwright):**
   - Automatizar o fluxo crítico: Cadastro de Usuário -> Publicação de Item Perdido -> Adição de Pista -> Reivindicação de Item -> Validação do PIN de Devolução.
2. **Testes de Regressão de Motion & Acessibilidade:**
   - Teste automatizado com emulação de `prefers-reduced-motion: reduce` validando que zero animações excedem 10ms.
   - Teste de foco via teclado (Tab navigation) em todos os modais e filtros.
3. **Testes de Carga na Busca e Feed:**
   - Validar que a API e o Feed suportam filtragens com tempo de resposta inferior aos 200ms estipulados no RNF01.

---

## 5. Critérios de Aceite de QA para Homologação de Novas Entregas

Toda nova feature ou refatoração de Frontend/Backend envolvendo usabilidade ou animações deverá atender obrigatoriamente a este checklist antes do merge:

- [ ] **Critério 1 (A11y Motion):** Todas as animações respeitam a configuração de sistema `prefers-reduced-motion: reduce`.
- [ ] **Critério 2 (Performance):** Zero animações provocam recálculo de layout (*reflow*); uso exclusivo de `transform` e `opacity`. O frame rate permanece estável em 60fps em dispositivos móveis.
- [ ] **Critério 3 (Build & Lint Limpos):** O comando `npm run lint` no frontend deve finalizar com código de saída `0` (zero erros).
- [ ] **Critério 4 (Sem Regressão de Rota):** Navegação entre Feed, Perfil (`/perfil`), Ranking e Modais não deve quebrar histórico nem URLs.
- [ ] **Critério 5 (Feedback Seguro de PIN):** O modal de PIN impede cliques múltiplos durante requisição e fornece retorno visual inequívoco em caso de acerto ou erro.
