# 📋 Diagnóstico Completo e Proposta de Melhorias — Projeto Achei

> **Projeto Acadêmico:** Achei — Sistema Comunitário de Achados e Perdidos Universitário  
> **Comunidade Alvo:** Unochapecó (Campus Chapecó - Sede)  
> **Data de Elaboração:** Novembro de 2026  
> **Versão do Documento:** 1.0.0  
> **Status:** Proposta Técnica e Visual para Evolução Arquitetural  

---

## 📑 Sumário

1. [Resumo Executivo & Propósito do Projeto](#1-resumo-executivo--propósito-do-projeto)
   - 1.1 Contexto e Justificativa Acadêmica
   - 1.2 Visão de Produto: O Formato "Rede Social Comunitária"
   - 1.3 Atores do Sistema e Casos de Uso Críticos
2. [Diagnóstico da Arquitetura Atual](#2-diagnóstico-da-arquitetura-atual)
   - 2.1 Visão Geral da Stack Tecnológica
   - 2.2 Diagrama Arquitetural Vigente
   - 2.3 Pontos Fortes e Destaques de Engenharia
   - 2.4 Gargalos, Débitos Técnicos e Oportunidades Identificadas
3. [Plano de Melhorias Recomendadas](#3-plano-de-melhorias-recomendadas)
   - 3.1 Backend & Arquitetura em Camadas (Desacoplamento e Clean Architecture)
   - 3.2 Segurança, Autenticação e Resiliência
   - 3.3 Banco de Dados & Modelagem com Prisma ORM
   - 3.4 Frontend & Engenharia de Componentes React
   - 3.5 Qualidade de Código, Testes Automatizados e CI/CD
4. [Proposta Visual & Integração da `Leonxlnx/taste-skill`](#4-proposta-visual--integração-da-leonxlnxtaste-skill)
   - 4.1 O que é a `Leonxlnx/taste-skill` e Por Que Ela é Crucial?
   - 4.2 Viabilidade Técnica e Processo de Instalação no Projeto
   - 4.3 Diretrizes de Transformação: Padrão Profissional Anti-Slop
   - 4.4 Novo Design System "Achei 2.0" (Paleta, Tipografia e Geometria)
   - 4.5 Microinterações e Experiência de Uso (UX Delight)
   - 4.6 Comparativo Antes x Depois
5. [Roteiro Passo a Passo de Execução (Roadmap Incremental)](#5-roteiro-passo-a-passo-de-execução-roadmap-incremental)
   - Fase 1: Higienização de Dívidas Técnicas e Segurança (Sprint 1)
   - Fase 2: Refatoração da Camada de Domínio e Serviços (Sprint 2)
   - Fase 3: Modernização Visual e Design System com Taste-Skill (Sprint 3)
   - Fase 4: Gamificação Avançada, Testes Ponta a Ponta e Demonstração Acadêmica (Sprint 4)
6. [Conclusão e Próximos Passos](#6-conclusão-e-próximos-passos)

---

## 1. Resumo Executivo & Propósito do Projeto

### 1.1 Contexto e Justificativa Acadêmica
O gerenciamento de pertences perdidos em campi universitários tradicionalmente sofre com fluxos manuais, burocráticos e descentralizados. Na maioria das instituições de ensino superior, inclusive no campus da Unochapecó, itens perdidos dependem de cadernos físicos de portaria, grupos fragmentados de WhatsApp ou caixas esquecidas nas secretarias de bloco.

Como resultado prático:
- Mais de **70% dos pertences menores** (garrafas térmicas, cadernos, fones de ouvido, casacos, chaves) nunca são recuperados pelos proprietários legítimos.
- Itens de alto valor (como notebooks, carteiras com documentos e smartphones) geram pânico e desconfiança quanto à integridade da devolução.
- Alunos que encontram objetos frequentemente não sabem onde entregá-los ou hesitam por receio de burocracias.

O projeto **Achei** nasce no âmbito acadêmico para solucionar esse problema através da tecnologia, combinando **segurança institucional**, **engajamento comunitário** e **usabilidade contemporânea**.

### 1.2 Visão de Produto: O Formato "Rede Social Comunitária"
Diferente dos softwares corporativos frios de inventário, o **Achei** opera com as convenções de usabilidade de uma **rede social**:
- **Feed Cronológico Visual:** Timeline moderna priorizando fotos reais, localização precisa por bloco/sala e indicação clara de status (`PERDIDO` vs. `ACHADO`).
- **Pistas Colaborativas (*Hints*):** Sistema de comentários rápidos onde colegas informam pistas em tempo real (*"Vi na mesa do laboratório 204 no Bloco R há 10 minutos!"*).
- **Gamificação Positiva (Unopoints e Badges):** Reconhecimento de alunos proativos através de selos (*Guardião de Ouro*, *Detetive de Pistas*) e ranking público de solidariedade.
- **Resgate Blindado (Handoff PIN de 6 dígitos):** Protocolo criptográfico seguro para entrega física, impedindo que pessoas mal-intencionadas retirem itens que não lhes pertencem.

```mermaid
journey
    title Jornada do Aluno: Da Perda ao Reencontro
    section Perda do Objeto
      Aluno percebe que perdeu o casaco no Bloco G: 2: Aluno
      Acessa o Achei e publica alerta no feed: 4: Aluno
    section Colaboração Comunitária
      Colega avista o casaco na Cantina e posta pista: 5: Colega
      Portaria recolhe e assume custódia oficial: 5: Portaria
    section Devolução Segura
      Dono requisita posse com detalhe sigiloso: 5: Aluno
      Portaria valida e gera código PIN de 6 dígitos: 5: Portaria
      Dono informa o PIN; devolução confirmada: 5: Aluno, Portaria
      Unopoints e medalha concedidos aos colaboradores: 5: Sistema
```

### 1.3 Atores do Sistema e Casos de Uso Críticos

| Papel | Escopo de Acesso | Responsabilidades Principais |
| :--- | :--- | :--- |
| **Estudante (`STUDENT`)** | Comunidade Acadêmica (`@unochapeco.edu.br`) | Publicar achados/perdidos, registrar pistas, apoiar publicações, solicitar resgate de seus itens e acompanhar seu perfil e ranking. |
| **Portaria / Staff (`STAFF_PORTARIA`)** | Operadores de Portarias e Secretarias de Bloco | Assumir custódia física oficial de pertences, auditar comprovantes de posse e confirmar devoluções presenciais via PIN. |
| **Administrador (`ADMIN`)** | Gestão Geral da Plataforma | Moderar conteúdos impróprios, gerenciar blocos/cursos/categorias e auditar métricas acadêmicas. |

---

## 2. Diagnóstico da Arquitetura Atual

### 2.1 Visão Geral da Stack Tecnológica

| Camada | Tecnologia Vigente | Versão | Função Principal |
| :--- | :--- | :--- | :--- |
| **Runtime Backend** | Node.js | v20+ / TSX | Ambiente de execução JavaScript/TypeScript |
| **Framework HTTP** | Express.js | 5.2.1 | Roteamento RESTful e middlewares |
| **Linguagem Backend** | TypeScript | 7.0.2 | Tipagem estática e interfaces |
| **ORM & Database** | Prisma ORM & PostgreSQL | 7.10.0 / pg 8.13 | Mapeamento objeto-relacional com `@prisma/adapter-pg` |
| **Validação de Schemas**| Zod | 4.6.5 | Validação estrita de payloads e query strings |
| **Armazenamento de Mídia**| Cloudinary SDK | 2.11.0 | Armazenamento de imagens, compressão e CDN |
| **Segurança & Sessão** | JWT (`jsonwebtoken`) + Bcrypt | 9.0.3 / 3.0.3 | Tokens assinados e hashing de senhas |
| **Framework Frontend** | Next.js (App Router) | 16.3.6 | SSR, Server Components e Client Components |
| **Biblioteca UI** | React | 19.2.8 | Renderização declarativa e hooks |
| **Estilização** | Tailwind CSS v4 | 4.0.0 | Utility-first CSS com `@tailwindcss/postcss` |
| **Iconografia** | Boxicons | 2.1.4 | Fonte de ícones via classe CSS |

### 2.2 Diagrama Arquitetural Vigente

```mermaid
flowchart TD
    subgraph Frontend["Frontend (Next.js 16 + React 19)"]
        UI[Pages & Modals]
        API_Client["services/api.ts (fetchApi)"]
        Middleware["middleware.ts (Cookie Auth Check)"]
        Tailwind["Tailwind CSS v4 + Boxicons"]
    end

    subgraph Backend["Backend (Express 5 + TypeScript)"]
        Server["server.ts (CORS, Express JSON)"]
        Routes["src/routes/ (auth, item, claim, user, badge)"]
        Controllers["src/controllers/ (item, claim, auth, user)"]
        Services["src/services/ (gamification, cloudinary)"]
        PrismaConf["src/config/prisma.ts"]
    end

    subgraph Storage_DB["Dados & Nuvem"]
        Postgres[("PostgreSQL Database")]
        Cloudinary[("Cloudinary Media CDN")]
    end

    UI --> API_Client
    API_Client -->|HTTP/REST Bearer JWT| Server
    Server --> Routes
    Routes --> Controllers
    Controllers --> Services
    Controllers --> PrismaConf
    Services --> PrismaConf
    PrismaConf --> Postgres
    Controllers -->|Upload Base64/Buffer| Cloudinary
```

### 2.3 Pontos Fortes e Destaques de Engenharia
1. **Modelagem Relacional Abrangente:** O esquema do Prisma (`schema.prisma`) foi bem concebido para o domínio do problema. Modela com clareza usuários institucionais, blocos físicos do campus (`CampusBlock`), categorias com slugs, itens, pistas, reivindicações e histórico de sessões.
2. **Segurança no Fluxo de Devolução (`HandoffPin`):** A implementação de um PIN numérico aleatório de 6 dígitos, com expiração temporária e limite estrito de tentativas (`maxAttempts: 3`), demonstra maturidade de engenharia de software para prevenir fraudes em devoluções físicas.
3. **Mecanismo Idempotente de Gamificação:** O `GamificationService` avalia limites de pontuação de forma concorrente e idempotente com `upsert`, gerando notificações automáticas para os alunos premiados.
4. **Contratos Validados por Schemas:** Uso disseminado de esquemas `zod` nos controladores para filtrar payloads maliciosos ou malformados antes de tocar a base de dados.
5. **Integração de Mídia em Nuvem:** Uso do Cloudinary com transformação automática e geração de URLs HTTPS otimizadas para avatares, capas de perfil e fotos de itens.

### 2.4 Gargalos, Débitos Técnicos e Oportunidades Identificadas

```mermaid
graph LR
    subgraph "Gargalos Críticos Identificados"
        G1["Arquitetura: Controllers Frouxos<br/>(Falta de Service/Repo)"]
        G2["Segurança: Ausência de Rate Limiting<br/>(Risco no Handoff PIN e Auth)"]
        G3["Frontend: Roteamento 'perfio' vs 'perfil'<br/>(Dívida Técnica & Mega-componentes)"]
        G4["Design: Interface com Visual de Protótipo<br/>('AI Slop' & Cores Saturadas)"]
    end
    G1 --> Solucao["Plano de Melhorias 2026"]
    G2 --> Solucao
    G3 --> Solucao
    G4 --> Solucao
```

#### A. Backend & Arquitetura de Software
- **Controllers Sobrecarregados (Violação do Princípio de Responsabilidade Única):**
  - O arquivo `item.controller.ts` possui mais de **510 linhas** e o `claim.controller.ts` mais de **370 linhas**.
  - Os controladores realizam diretamente: parsing de dados, regras de negócio complexas, queries com o Prisma, despacho de notificações, formatação de respostas e regras de permissão.
- **Camada de Repositórios Ociosa:**
  - Existe o diretório `backend/src/repositories/`, porém contém apenas um arquivo `.gitkeep`. O acesso a dados está 100% acoplado aos controllers.
- **Inconsistência de Nomenclatura no Banco:**
  - O campo de capa do perfil no modelo `User` do Prisma está grafado como `banerUrl` (com um único 'n') em vez de `bannerUrl`. Isso se propagou para a API e o frontend.
- **Vulnerabilidade de Força Bruta (Ausência de Rate Limiting e Helmet):**
  - O backend não possui pacotes como `express-rate-limit` ou `helmet`. O endpoint de validação de PIN (`/claims/:id/confirm-delivery`) e os endpoints de autenticação (`/auth/login`, `/auth/register`) estão desprotegidos contra ataques volumétricos ou tentativas de enumeração via script.

#### B. Frontend & Experiência de Usuário
- **Dívida Técnica de Roteamento (`perfio` vs. `perfil`):**
  - Existe a pasta `src/app/perfio/page.tsx` contendo mais de **1.040 linhas** de código, enquanto `src/app/perfil/page.tsx` contém apenas uma linha: `export { default } from '../perfio/page';`. Esse erro de digitação original deve ser consolidado na rota canônica `/perfil`.
- **Mega-Componentes sem Decomposição:**
  - Tanto a `HomePage` (`page.tsx`) quanto a página de perfil concentram o estado e a lógica de múltiplos modais simultâneos (publicação, reivindicação, PIN, pistas, edição, detalhes) no componente raiz, gerando re-renderizações desnecessárias e dificultando a manutenção e testes.
- **Ausência de Gerenciamento de Cache de Dados (SWR / TanStack Query):**
  - O frontend utiliza chamadas imperativas em `useEffect` combinadas com o helper nativo `fetchApi`. Isso provoca perda de performance, ausência de revalidação em background, falta de mutações otimistas (*optimistic updates*) e risco de *race conditions* ao alternar filtros rapidamente.
- **Dependência Frágil de Ícones em Fonte (`boxicons`):**
  - O projeto importa a folha de estilos completa do Boxicons (`boxicons.min.css`), que carrega fontes completas no browser, em vez de componentes SVG otimizados e tipados (como `lucide-react`).

#### C. Estética, Design System e Tendência a "AI Slop"
- **Paleta de Cores com Baixo Refinamento:** O amarelo vibrante (`#FFDC5D`) combinado com azul royal (`#1C4398`) e lilás (`#AC80CE`) resulta em um visual de protótipo de feira de ciências. Falta uma identidade acadêmica contemporânea com contraste equilibrado e hierarquia de superfícies.
- **Bordas e Sombras Rígidas:** A interface apresenta cartões planos com bordas duras de `1px solid #E1E1E1`, sombras padrão pouco orgânicas e ausência de camadas de profundidade (*glassmorphism*, ambient blur).
- **Falta de Microinterações:** Ausência de animações de carregamento (*skeletons* elegantes), transições táteis nos botões (*spring animations*), feedback visual ao favoritar ou curtir e diálogos que abrem de forma estática sem física fluida.

---

## 3. Plano de Melhorias Recomendadas

### 3.1 Backend & Arquitetura em Camadas (Desacoplamento e Clean Architecture)
Propõe-se a transição gradual dos controladores atuais para o padrão clássico em 3 camadas:
1. **Controllers:** Responsáveis unicamente por receber a requisição HTTP, acionar o schema de validação Zod e chamar o serviço correspondente.
2. **Services (Camada de Domínio):** Onde residem as regras de negócio puras (ex: regras de permissão de devolução, cálculo de expiração de PIN, disparo de notificações).
3. **Repositories:** Responsáveis pela abstração das operações com o Prisma Client, facilitando a criação de mocks em testes unitários.

```mermaid
flowchart LR
    Req[Requisição HTTP] --> Controller[ItemController]
    Controller -->|Validação Zod| Schema[Zod Schema]
    Controller -->|Dados Validados| Service[ItemService]
    Service -->|Regra de Negócio| Gamification[GamificationService]
    Service -->|Consulta/Persistência| Repository[ItemRepository]
    Repository -->|Prisma Client| Database[(PostgreSQL)]
```

#### Refatoração Proposta para o Módulo de Itens:
```typescript
// backend/src/services/item.service.ts (Exemplo da Camada de Domínio Proposta)
export class ItemService {
  constructor(
    private itemRepo: ItemRepository,
    private gamification: GamificationService
  ) {}

  async createItem(dto: CreateItemDTO, authorId: string): Promise<Item> {
    const item = await this.itemRepo.create({ ...dto, authorId });
    
    // Concede pontos de guardião de forma assíncrona
    if (dto.type === 'FOUND') {
      await this.gamification.awardPoints(authorId, 5, 'ITEM_FOUND');
    }
    
    return item;
  }
}
```

### 3.2 Segurança, Autenticação e Resiliência
1. **Implementação de Rate Limiting:**
   - Proteger `/api/v1/auth/*` (limite de 10 tentativas por IP a cada 15 minutos).
   - Proteger `/api/v1/claims/*/confirm-delivery` (limite estrito de 5 tentativas por IP a cada 10 minutos para frustrar tentativas de adivinhar o PIN de 6 dígitos).
2. **Adição do Middleware Helmet:**
   - Configuração de cabeçalhos HTTP defensivos (CSP, HSTS, X-Content-Type-Options).
3. **Tratamento de Sessões Revogadas:**
   - Assegurar que a checagem no `user_sessions` possua cache em memória (ex: Redis ou Map LRU com TTL de 60s) para não onerar o PostgreSQL a cada requisição de assets ou navegação contínua.

### 3.3 Banco de Dados & Modelagem com Prisma ORM
1. **Migração Suave de Nomenclatura (`banerUrl` -> `bannerUrl`):**
   - Criar uma migration no Prisma renomeando a coluna sem perda de dados:
     ```prisma
     // Migração planejada no schema.prisma
     model User {
       // ...
       bannerUrl String? @map("banner_url")
     }
     ```
2. **Índices Compostos de Alta Eficiência:**
   - Adicionar índices específicos para as consultas mais frequentes do feed:
     ```prisma
     @@index([status, type, createdAt(sort: Desc)])
     @@index([blockId, status])
     @@index([categoryId, status])
     ```
3. **Suporte a Soft Delete:**
   - Adicionar `deletedAt DateTime?` no modelo `Item` para viabilizar auditoria acadêmica de itens que foram cancelados ou removidos.

### 3.4 Frontend & Engenharia de Componentes React
1. **Consolidação Definitiva da Rota `/perfil`:**
   - Mover todo o código de `src/app/perfio/` para `src/app/perfil/page.tsx` e deletar permanentemente a pasta `perfio`.
2. **Modularização de Páginas Gigantes:**
   - Separar o perfil em subcomponentes isolados:
     - `components/profile/ProfileHeader.tsx`
     - `components/profile/ProfileEditModal.tsx`
     - `components/profile/ProfileItemsList.tsx`
     - `components/profile/ProfileBadgesGrid.tsx`
3. **Adoção de TanStack Query (React Query):**
   - Substituição de chamadas imperativas com `useEffect` por queries declarativas:
     ```tsx
     const { data: feed, isLoading } = useQuery({
       queryKey: ['feed', selectedBlockId, selectedCategoryId, searchTerm],
       queryFn: () => getFeedItems({ blockId: selectedBlockId, categoryId: selectedCategoryId, q: searchTerm }),
       staleTime: 1000 * 30, // 30 segundos de cache inteligente
     });
     ```
4. **Migração para Lucide React:**
   - Substituir classes de Boxicons por ícones SVG vetoriais com suporte nativo a SSR e animações (`lucide-react`).

---

## 4. Proposta Visual & Integração da `Leonxlnx/taste-skill`

### 4.1 O que é a `Leonxlnx/taste-skill` e Por Que Ela é Crucial?
A skill **`Leonxlnx/taste-skill`** (desenvolvida por Leon Lin e Blueemi, com o identificador de skill `design-taste-frontend`) é uma das ferramentas de art direction e design de interfaces mais aclamadas para agentes e desenvolvedores modernos.

#### O Problema do "AI Slop" em Projetos Web:
A maioria dos designs gerados por inteligência artificial ou desenvolvedores focados apenas em regras de negócio cai na armadilha do **"AI Slop"**:
- Botões primários com sombras genéricas ou cantos excessivamente redondos sem harmonia.
- Textos monocromáticos sem escala tipográfica (tudo parece ter o mesmo peso visual).
- Cartões com bordas cinzas genéricas e fundos brancos chapados.
- Cores saturadas demais que cansam a visão em poucos minutos de uso.
- Falta de ritmo vertical e ausência de respiro nos elementos da página.

#### O Que a Taste-Skill Oferece:
A skill introduz uma **curadoria visual intencional**, baseada em:
- **Direção de Arte Sofisticada:** Estabelece contrastes sutis, micro-elevações e equilíbrio entre seriedade acadêmica e dinâmica jovem.
- **Tipografia Escultural:** Uso de fontes display arrojadas para títulos combinadas com fontes sans legíveis para corpos de texto e monoespaçadas tabulares para dados críticos.
- **Geometria Tátil:** Bordas com raios harmonizados (como *squircles* modernos `rounded-2xl` e `rounded-3xl`) e superfícies que reagem organicamente ao cursor e ao toque.
- **Verificação Visual em Navegador Real:** A skill inclui rotinas para inspecionar componentes no Chrome/Chromium via DevTools Protocol, garantindo que o resultado visual na tela seja idêntico à especificação de alta fidelidade.

### 4.2 Viabilidade Técnica e Processo de Instalação no Projeto
A integração da `Leonxlnx/taste-skill` no projeto **Achei** é **100% viável e compatível**:
- O frontend já está configurado com **Next.js 16**, **React 19** e **Tailwind CSS v4**.
- A skill opera nativamente no ecossistema de agentes e repositórios modernos baseados em `SKILL.md` ou na CLI `skills`.

#### Passo a Passo de Instalação:

```bash
# 1. Instalação da skill no repositório através do npx skills CLI
npx skills add Leonxlnx/taste-skill --skill "design-taste-frontend"

# Ou via instalação direta do repositório GitHub oficial:
npx skills add https://github.com/Leonxlnx/taste-skill --skill "design-taste-frontend"
```

Após instalada, a pasta `.skills/design-taste-frontend/` (ou equivalente no agente) passa a instruir a geração e o refinamento de todo o ecossistema visual em `frontend/src/components/ui/` e nas telas do Next.js.

### 4.3 Diretrizes de Transformação: Padrão Profissional Anti-Slop

```mermaid
flowchart LR
    subgraph Slop["Padrão Atual (Slop / Protótipo)"]
        S1["Cores Primárias Saturadas (Amarelo Puro / Lilás Puro)"]
        S2["Bordas Rígidas 1px com Cinza Chapado"]
        S3["Ícones Boxicons dependentes de Font-Face"]
        S4["Modais Centralizados e Estáticos"]
    end

    subgraph Taste["Achei 2.0 com Taste-Skill (Anti-Slop)"]
        T1["Collegiate Deep Navy + Warm Amber + Slate Neutrals"]
        T2["Superfícies em Camadas, Glassmorphism e Squircles"]
        T3["Ícones Vetoriais SVG (Lucide React)"]
        T4["Bottom Sheets fluidos no Mobile e Micro-animações"]
    end

    Slop -->|Transformação com Taste-Skill| Taste
```

### 4.4 Novo Design System "Achei 2.0" (Paleta, Tipografia e Geometria)

#### A. Paleta de Cores Refinada (Tokens Tailwind v4)
Substituição da paleta atual por tons nobres, contemporâneos e de alto contraste:

```css
/* frontend/src/app/globals.css (Tokens de Cor Achei 2.0) */
@theme {
  /* Marca: Azul Marinho Acadêmico Nobre */
  --color-brand-primary: #0C1E4A;
  --color-brand-primaryHover: #162E6E;
  --color-brand-primaryLight: #EEF3FF;

  /* Destaque / Ação: Âmbar Aquecido (Substitui o amarelo saturado) */
  --color-brand-accent: #F59E0B;
  --color-brand-accentHover: #D97706;
  --color-brand-accentLight: #FEF3C7;

  /* Status e Gamificação */
  --color-status-lost: #E11D48;        /* Carmim / Rosa Escuro */
  --color-status-lostBg: #FFF1F2;
  --color-status-found: #059669;       /* Esmeralda / Sucesso */
  --color-status-foundBg: #ECFDF5;
  --color-status-returned: #4F46E5;    /* Índigo Universitário */
  --color-status-returnedBg: #EEF2FF;

  /* Neutros e Superfícies (Warm Slate Scale) */
  --color-surface-base: #FFFFFF;
  --color-surface-subtle: #F8FAFC;
  --color-surface-hover: #F1F5F9;
  --color-border-subtle: #E2E8F0;
  --color-border-strong: #CBD5E1;

  /* Tipografia */
  --font-display: "Plus Jakarta Sans", sans-serif;
  --font-body: "Inter", sans-serif;
  --font-mono: "JetBrains Mono", monospace;
}
```

#### B. Hierarquia Tipográfica
- **Títulos e Destaques (Display):** `Plus Jakarta Sans` com `font-extrabold`, rastreamento ligeiramente fechado (`tracking-tight`). Transmite energia jovial, inovação e acolhimento.
- **Corpo e Leituras Longas (Body):** `Inter` para legibilidade máxima em descrições de pertences, pistas e mensagens.
- **Dados Técnicos & Códigos de Segurança (Mono):** `JetBrains Mono` com espaçamento tabular para exibir o PIN de 6 dígitos (`849 201`), horários e contadores.

#### C. Geometria de Cartões e Superfícies
- **Cards e Contêineres:** Uso de raios de curvatura suaves (`rounded-2xl` e `rounded-3xl`).
- **Elevações Táteis:** Sombras dinâmicas calculadas com iluminação difusa:
  ```css
  /* Sombra com iluminação suave contemporânea */
  box-shadow: 0 1px 2px 0 rgb(15 23 42 / 0.05), 
              0 8px 24px -4px rgb(15 23 42 / 0.08);
  ```
- **Efeito de Borda Ativa (*Glow*):** Hover states sutis com anel translúcido (`hover:ring-2 hover:ring-brand-primary/10`).

### 4.5 Microinterações e Experiência de Uso (UX Delight)
1. **Skeletons Shimmer Personalizados:** Em vez de telas vazias ou texto de "Carregando...", o feed exibe cartões com efeito reflexivo de luz (*shimmer effect*) respeitando a geometria real dos cards.
2. **Botões com Resposta Háptica:** Estados ativos com leve contração física (`active:scale-[0.98] transition-transform duration-100`).
3. **Like & Save com Animação de Mola (*Spring Physics*):** Ícone de coração que expande e pulsa levemente ao curtir, com contador numérico que sobe suavemente.
4. **Bottom Sheet Fluido no Mobile:** Nos smartphones, em vez de modais tradicionais centralizados que cobrem toda a tela, os formulários de "Nova Pista" e "Publicar Pertence" abrem como gavetas inferiores deslizantes, perfeitas para operação com uma única mão pelo campus.
5. **Comemoração de Devolução:** Ao confirmar a entrega presencial pelo PIN, a tela dispara uma celebração visual com efeito sutil de confetes e destaque da insígnia conquistada pelo aluno.

### 4.6 Comparativo Antes x Depois

| Elemento de UI | Design Atual (Protótipo Inicial) | Novo Padrão com `Leonxlnx/taste-skill` |
| :--- | :--- | :--- |
| **Botão de Ação Primária** | Amarelo brilhante chapado (`#FFDC5D`), texto preto, borda dura | Âmbar quente elegante (`#F59E0B`), micro-sombra direcional, ícone vetorial SVG e feedback tátil elástico |
| **Cards de Pertence** | Retângulos brancos planos, borda cinza `1px`, Boxicons soltos | Superfície suave `rounded-2xl`, tag de status com dot animado pulsante, avatar com anel de nível acadêmico e hover lift |
| **Exibição do PIN de Resgate** | Texto simples com badge comum | Modal blindado com dígitos individuais em caixas destacadas em fonte monoespaçada tabular e botão de cópia rápida |
| **Modal de Publicação** | Diálogo estático desktop com campos compactos | Fluxo em etapas (*wizard* visual) com pré-visualização em tempo real da foto enviada para o Cloudinary |
| **Feed Vazio (*Empty State*)** | Mensagem textual cinza fria: *"Nenhum item encontrado"* | Ilustração vetorial acolhedora, microcópia bem-humorada e botão de atalho para sugerir busca em outros blocos |

---

## 5. Roteiro Passo a Passo de Execução (Roadmap Incremental)

A implementação destas melhorias está organizada em **quatro fases sequenciais e seguras**, garantindo que o sistema continue funcional durante todo o ciclo de desenvolvimento:

```mermaid
gantt
    title Roteiro de Execução das Melhorias (Achei 2.0)
    dateFormat  YYYY-MM-DD
    section Fase 1
    Limpeza de Rotas e Segurança Básica     :done, f1, 2026-12-01, 7d
    Instalação e Setup da Taste-Skill       :done, f2, after f1, 3d
    section Fase 2
    Desacoplamento de Services & Repos      :active, f3, after f2, 10d
    Padronização de Respostas e Paginação   :f4, after f3, 5d
    section Fase 3
    Design Tokens e Estilização Tailwind    :f5, after f4, 7d
    Refatoração de Componentes (Cards/Header):f6, after f5, 8d
    section Fase 4
    Gamificação, Ranking e Testes E2E       :f7, after f6, 7d
    Apresentação e Validação Acadêmica      :f8, after f7, 4d
```

### 📌 Fase 1: Higienização de Dívidas Técnicas e Segurança (Sprint 1)
- [ ] **Consolidação de Rota:** Migrar integralmente `src/app/perfio/page.tsx` para `src/app/perfil/page.tsx` e deletar a pasta legada `perfio`.
- [ ] **Segurança no Express:** Instalar e configurar `express-rate-limit` e `helmet` no backend, adicionando limites estritos de tentativas no PIN e autenticação.
- [ ] **Instalação da Skill:** Executar `npx skills add Leonxlnx/taste-skill` e documentar as diretrizes de design no repositório.
- [ ] **Limpeza de Nomenclatura no Prisma:** Planejar a migração de `banerUrl` para `bannerUrl` com mapeamento no banco para evitar quebras.

### 📌 Fase 2: Refatoração da Camada de Domínio e Serviços (Sprint 2)
- [ ] **Criação da Camada de Serviços:** Extrair regras de negócio dos controladores `item.controller.ts` e `claim.controller.ts` para `ItemService` e `ClaimService`.
- [ ] **Ativação da Camada de Repositórios:** Implementar classes de acesso a dados em `src/repositories/` isolando o Prisma Client.
- [ ] **Padronização de Respostas da API:** Implementar envelope padronizado de resposta (`{ data, meta, error }`) e paginação transparente por cursor.
- [ ] **Soft Delete:** Adicionar `deletedAt` nos itens para rastreabilidade de histórico acadêmico.

### 📌 Fase 3: Modernização Visual e Design System com Taste-Skill (Sprint 3)
- [ ] **Setup de Tokens:** Atualizar `globals.css` com a nova paleta nobre (Deep Navy, Warm Amber, Slate Neutrals) e fontes tipográficas.
- [ ] **Migração de Ícones:** Substituir classes de Boxicons por ícones SVG do `lucide-react`.
- [ ] **Componentes UI de Alta Fidelidade:**
  - Redesenhar `Button.tsx` com variações refinadas e feedback elástico.
  - Redesenhar `ItemCard.tsx` com geometria orgânica, dot pulsante e transições suaves.
  - Criar componente de *Skeleton Shimmer* para feed e listagens.
  - Implementar componente `BottomSheet` para dispositivos móveis.
- [ ] **Modularização da Página de Perfil e Home:** Fragmentar os arquivos monolíticos em componentes especializados.

### 📌 Fase 4: Gamificação Avançada, Testes Ponta a Ponta e Demonstração Acadêmica (Sprint 4)
- [ ] **Aprimoramento do Pódio de Ranking:** Desenvolver visual de pódio 3D/isométrico para os três principais guardiões do campus em `src/app/rank/page.tsx`.
- [ ] **Animação de Desbloqueio de Badges:** Adicionar feedback visual festivo quando o aluno desbloqueia uma nova insígnia.
- [ ] **Testes Automatizados:** Expandir os testes em `backend/tests/` com cobertura completa do ciclo de vida: *Criação de Item -> Pista -> Solicitação de Retirada -> Geração de PIN -> Baixa de Devolução -> Atribuição de Unopoints*.
- [ ] **Preparação de Demonstração Acadêmica:** Roteiro interativo de apresentação para a banca avaliadora com métricas de tempo de resposta e visual impecável.

---

## 6. Conclusão e Próximos Passos

O projeto **Achei** já possui um alicerce de engenharia extremamente sólido: modelagem de dados consistente no Prisma, integração eficiente com Cloudinary, lógica de negócio rica e mecanismos essenciais de segurança como o resgate verificado via PIN.

A execução das melhorias detalhadas neste documento — aliando a **reestruturação em camadas do backend** à **direção de arte e sofisticação visual proporcionada pela `Leonxlnx/taste-skill`** — transformará o Achei de um protótipo acadêmico funcional em uma **plataforma comunitária moderna, esteticamente impecável e de nível profissional de mercado**.

Essa evolução não apenas garantirá a nota máxima na avaliação acadêmica da faculdade, como também deixará a plataforma pronta para ser implantada e adotada como solução oficial no campus da Unochapecó.
