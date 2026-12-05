'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence, useDragControls } from 'motion/react';
import { CampusBlock, Category, Item, UserSummary } from '../types';
import { getCampusBlocks, getCategories, getFeedItems, getAuthToken, getCurrentUser, clearAuthSession } from '../services/api';
import { Header } from '../components/common/Header';
import { Sidebar } from '../components/common/Sidebar';
import { RightSidebar } from '../components/common/RightSidebar';
import { ItemCard } from '../components/common/ItemCard';
import { MobileBottomNav } from '../components/common/MobileBottomNav';
import { Button, Card } from '../components/ui';
import { PublishModal } from '../components/modals/PublishModal';
import { ClaimModal } from '../components/modals/ClaimModal';
import { HandoffPinModal } from '../components/modals/HandoffPinModal';
import { CommentsModal } from '../components/modals/CommentsModal';
import { EditItemModal } from '../components/modals/EditItemModal';
import { ItemDetailModal } from '../components/modals/ItemDetailModal';
import { lockBodyScroll, unlockBodyScroll } from '../utils/bodyScrollLock';

export default function HomePage() {
  const router = useRouter();
  const filterDragControls = useDragControls();
  const [currentUser, setCurrentUser] = useState<UserSummary | null>(null);

  useEffect(() => {
    const token = getAuthToken();
    const user = getCurrentUser();
    if (token && !user) {
      clearAuthSession();
      setCurrentUser(null);
    } else {
      setCurrentUser(user);
    }
  }, []);

  // Dados de Referência
  const [blocks, setBlocks] = useState<CampusBlock[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  // Feed & Itens
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filtros Ativos (suporte a múltiplos blocos e múltiplas categorias)
  const [searchTerm, setSearchTerm] = useState('');
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  // Lê parâmetro ?q= da URL quando o usuário pesquisa a partir de outra página (/perfil, /rank, /admin)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const qParam = params.get('q');
    if (qParam) {
      setSearchTerm(qParam);
    }
  }, []);

  // Bloqueia o scroll do fundo enquanto o Bottom Sheet de Filtros mobile estiver aberto
  useEffect(() => {
    if (!isMobileFiltersOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setIsMobileFiltersOpen(false);
    }
    lockBodyScroll();
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      unlockBodyScroll();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileFiltersOpen]);
  const [selectedBlockIds, setSelectedBlockIds] = useState<string[]>([]);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'LOST' | 'FOUND'>('ALL');
  const [activeNavTab, setActiveNavTab] = useState('feed');

  const handleToggleBlock = useCallback((blockId: string) => {
    setSelectedBlockIds((prev) =>
      prev.includes(blockId) ? prev.filter((id) => id !== blockId) : [...prev, blockId]
    );
  }, []);

  const handleToggleCategory = useCallback((categoryId: string) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(categoryId) ? prev.filter((id) => id !== categoryId) : [...prev, categoryId]
    );
  }, []);

  // Modais
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
  const [isClaimModalOpen, setIsClaimModalOpen] = useState(false);
  const [selectedClaimItem, setSelectedClaimItem] = useState<Item | null>(null);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [selectedPinItem, setSelectedPinItem] = useState<Item | null>(null);
  const [rankingRefreshKey, setRankingRefreshKey] = useState(0);
  const [isHintModalOpen, setIsHintModalOpen] = useState(false);
  const [selectedHintItem, setSelectedHintItem] = useState<Item | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedEditItem, setSelectedEditItem] = useState<Item | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedDetailItem, setSelectedDetailItem] = useState<Item | null>(null);
  const [autoFocusComment, setAutoFocusComment] = useState(false);

  // Carregar Blocos e Categorias no Mount
  useEffect(() => {
    async function loadMeta() {
      try {
        const [blocksData, catsData] = await Promise.all([
          getCampusBlocks().catch(() => []),
          getCategories().catch(() => []),
        ]);
        setBlocks(blocksData);
        setCategories(catsData);
      } catch (e) {
        console.error('Erro ao carregar blocos/categorias:', e);
      }
    }
    loadMeta();
  }, []);

  // Carregar Itens da API baseado nos filtros de busca, bloco e categoria
  const fetchItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const statusParam = activeNavTab === 'returned' ? 'RETURNED' : 'ACTIVE';

      const res = await getFeedItems({
        blockId: selectedBlockIds.length === 1 ? selectedBlockIds[0] : undefined,
        categoryId: selectedCategoryIds.length === 1 ? selectedCategoryIds[0] : undefined,
        q: searchTerm.trim() ? searchTerm.trim() : undefined,
        status: statusParam,
        limit: 50,
      });

      let feedData = res.data;

      if (selectedBlockIds.length > 1) {
        feedData = feedData.filter((i) => selectedBlockIds.includes(i.blockId));
      }
      if (selectedCategoryIds.length > 1) {
        feedData = feedData.filter((i) => selectedCategoryIds.includes(i.categoryId));
      }

      // Filtro local adicional caso a aba lateral seja "saved", "returned" ou "my-items"
      if (activeNavTab === 'returned') {
        feedData = feedData.filter((i) => i.status === 'RETURNED');
      } else {
        feedData = feedData.filter((i) => i.status === 'ACTIVE');
        if (activeNavTab === 'saved') {
          feedData = feedData.filter((i) => i.isSaved);
        } else if (activeNavTab === 'my-items' && currentUser) {
          feedData = feedData.filter((i) => i.authorId === currentUser.id);
        }
      }

      setItems(feedData);
    } catch (err: unknown) {
      console.error('Erro ao buscar itens:', err);
      setError('Não foi possível conectar ao servidor da Unochapecó. Verifique se o backend está ativo.');
    } finally {
      setLoading(false);
    }
  }, [selectedBlockIds, selectedCategoryIds, searchTerm, activeNavTab, currentUser]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchItems();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchItems]);

  // Contagens para os botões de filtro
  const totalCount = items.length;
  const lostCount = items.filter((i) => i.type === 'LOST').length;
  const foundCount = items.filter((i) => i.type === 'FOUND').length;

  // Itens exibidos de acordo com a aba selecionada (Todos / Perdidos / Achados)
  const displayedItems = items.filter((item) => {
    if (typeFilter === 'ALL') return true;
    return item.type === typeFilter;
  });

  const handleSocialUpdated = useCallback(
    (itemId: string, patch: { isLiked?: boolean; isSaved?: boolean; likesCount?: number }) => {
      const applyPatch = (it: Item): Item => {
        if (it.id !== itemId) return it;
        return {
          ...it,
          ...(patch.isLiked !== undefined ? { isLiked: patch.isLiked } : {}),
          ...(patch.isSaved !== undefined ? { isSaved: patch.isSaved } : {}),
          ...(patch.likesCount !== undefined
            ? {
                _count: {
                  hints: it._count?.hints ?? 0,
                  claims: it._count?.claims ?? 0,
                  likes: patch.likesCount,
                },
              }
            : {}),
        };
      };

      setItems((prev) => prev.map(applyPatch));
      setSelectedDetailItem((prev) => (prev ? applyPatch(prev) : prev));
    },
    []
  );

  const handleOpenPublish = () => {
    if (!currentUser) {
      router.push('/login?redirect=/');
    } else {
      setIsPublishModalOpen(true);
    }
  };

  const handleOpenClaim = (it: Item) => {
    if (!currentUser) {
      router.push('/login?redirect=/');
      return;
    }
    setSelectedClaimItem(it);
    setIsClaimModalOpen(true);
  };

  const tabs = [
    { key: 'ALL', label: `Todos (${totalCount})` },
    { key: 'LOST', label: `Perdidos (${lostCount})` },
    { key: 'FOUND', label: `Achados (${foundCount})` },
  ] as const;

  return (
    <div className="bg-brand-bg text-brand-dark font-sans min-h-screen pb-20 lg:pb-12 selection:bg-brand-yellow selection:text-brand-dark">
      
      {/* 1. Header Oficial Unochapecó */}
      <Header
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        onOpenPublishModal={handleOpenPublish}
        userName={currentUser?.name}
        userAvatar={currentUser?.avatarUrl || undefined}
      />

      {/* 2. Container Principal com Grid de 3 Colunas */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Coluna Esquerda: Navegação e Filtros (Blocos + Categorias) */}
          <Sidebar
            blocks={blocks}
            categories={categories}
            selectedBlockIds={selectedBlockIds}
            selectedCategoryIds={selectedCategoryIds}
            onToggleBlock={handleToggleBlock}
            onToggleCategory={handleToggleCategory}
            onClearBlocks={() => setSelectedBlockIds([])}
            onClearCategories={() => setSelectedCategoryIds([])}
            onClearAllFilters={() => {
              setSelectedBlockIds([]);
              setSelectedCategoryIds([]);
            }}
            activeNavTab={activeNavTab}
            onSelectNavTab={(tab) => setActiveNavTab(tab)}
          />

          {/* Coluna Central: Feed Social de Pertences */}
          <section className="col-span-1 lg:col-span-9 xl:col-span-6 space-y-4">
            
            {/* Abas Segmentadas de Filtro com Indicador Deslizante (layoutId="activeTabIndicator", 240ms) */}
            <div className="flex items-center justify-between bg-white border border-brand-gray rounded-custom p-1.5 shadow-xs">
              <div className="flex items-center gap-1 w-full sm:w-auto relative">
                {tabs.map((tab) => {
                  const isActive = typeFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      onClick={() => setTypeFilter(tab.key)}
                      className={`relative flex-1 sm:flex-initial px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer min-h-[44px] min-w-[44px] sm:min-h-[40px] z-10 ${
                        isActive ? 'text-white' : 'text-slate-600 hover:text-brand-dark'
                      }`}
                    >
                      {isActive && (
                        <motion.div
                          layoutId="activeTabIndicator"
                          className="absolute inset-0 bg-brand-blue rounded-lg -z-10 shadow-xs"
                          transition={{
                            duration: 0.24,
                            ease: [0.2, 0.8, 0.2, 1],
                          }}
                        />
                      )}
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Botão de Atualizar / Recarregar */}
              <div className="hidden sm:flex items-center gap-2 pr-2">
                <button
                  onClick={() => fetchItems()}
                  className="text-slate-400 hover:text-brand-blue text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  title="Recarregar feed"
                >
                  <i className="bx bx-refresh text-base"></i>
                  <span>Atualizar</span>
                </button>
              </div>
            </div>

            {/* Chips dos filtros e busca ativos no celular (exibidos apenas quando há filtro ativo) */}
            {(searchTerm.trim() || selectedBlockIds.length > 0 || selectedCategoryIds.length > 0) && (
              <div className="lg:hidden flex flex-wrap items-center gap-1.5">
                {searchTerm.trim() && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold cursor-pointer"
                  >
                    <i className="bx bx-search text-xs"></i>
                    <span className="max-w-[140px] truncate">&quot;{searchTerm.trim()}&quot;</span>
                    <i className="bx bx-x text-xs"></i>
                  </button>
                )}
                {blocks
                  .filter((b) => selectedBlockIds.includes(b.id))
                  .map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => handleToggleBlock(b.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand-blueLight text-brand-blue border border-brand-blue/20 text-[11px] font-semibold cursor-pointer"
                    >
                      <i className="bx bx-buildings text-xs"></i>
                      <span>{b.name}</span>
                      <i className="bx bx-x text-xs"></i>
                    </button>
                  ))}
                {categories
                  .filter((c) => selectedCategoryIds.includes(c.id))
                  .map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleToggleCategory(c.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 border border-purple-200 text-[11px] font-semibold cursor-pointer"
                    >
                      <i className={`bx ${c.iconName || 'bx-tag'} text-xs`}></i>
                      <span>{c.name}</span>
                      <i className="bx bx-x text-xs"></i>
                    </button>
                  ))}
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setSelectedBlockIds([]);
                    setSelectedCategoryIds([]);
                  }}
                  className="text-[11px] font-bold text-brand-blue hover:underline ml-1 cursor-pointer"
                >
                  Limpar
                </button>
              </div>
            )}

            {/* Mensagem de Erro */}
            {error && (
              <div className="bg-rose-50 border border-rose-200 rounded-custom p-4 text-xs text-rose-700 flex items-start justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-2">
                  <i className="bx bx-error-circle text-lg shrink-0"></i>
                  <span>{error}</span>
                </div>
                <button
                  onClick={() => fetchItems()}
                  className="text-xs font-bold text-rose-800 underline hover:no-underline shrink-0 cursor-pointer"
                >
                  Tentar Novamente
                </button>
              </div>
            )}

            {/* Wave Shimmer Loading Skeletons (Eliminando flicker e CLS) */}
            {loading && items.length === 0 && (
              <div className="space-y-4">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="bg-white border border-brand-gray rounded-custom p-5 space-y-3 animate-shimmer relative overflow-hidden"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-slate-200"></div>
                        <div className="space-y-1">
                          <div className="w-28 h-3.5 bg-slate-200 rounded"></div>
                          <div className="w-20 h-2.5 bg-slate-100 rounded"></div>
                        </div>
                      </div>
                      <div className="w-16 h-5 bg-slate-200 rounded-full"></div>
                    </div>
                    <div className="w-3/4 h-4 bg-slate-200 rounded"></div>
                    <div className="w-full h-3 bg-slate-100 rounded"></div>
                    <div className="w-2/3 h-3 bg-slate-100 rounded"></div>
                  </div>
                ))}
              </div>
            )}

            {/* Estado Vazio com Animação Bob Flutuante Suave no Ícone */}
            {!loading && displayedItems.length === 0 && (
              <Card className="text-center p-8 space-y-3">
                <div className="w-12 h-12 rounded-full bg-blue-50 text-brand-blue flex items-center justify-center text-2xl mx-auto animate-bob">
                  <i className="bx bx-search-alt"></i>
                </div>
                <h3 className="font-bold text-sm text-brand-dark">Nenhum pertence encontrado</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  {typeFilter === 'LOST'
                    ? 'Nenhum pertence perdido cadastrado com os filtros selecionados.'
                    : typeFilter === 'FOUND'
                    ? 'Nenhum pertence achado cadastrado com os filtros selecionados.'
                    : searchTerm
                    ? `Nenhum resultado corresponde à busca "${searchTerm}". Tente outros termos ou limpe o filtro.`
                    : 'Não há publicações cadastradas com os filtros selecionados no momento.'}
                </p>
                {(searchTerm || selectedBlockIds.length > 0 || selectedCategoryIds.length > 0 || typeFilter !== 'ALL') && (
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon="bx-filter-alt"
                    onClick={() => {
                      setSearchTerm('');
                      setSelectedBlockIds([]);
                      setSelectedCategoryIds([]);
                      setTypeFilter('ALL');
                    }}
                  >
                    Limpar Filtros
                  </Button>
                )}
              </Card>
            )}

            {/* Lista dos Itens do Feed com Entrada em Stagger Leve (0.04s) */}
            {displayedItems.map((item, index) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.22,
                  delay: Math.min(index * 0.04, 0.4),
                  ease: [0.2, 0.8, 0.2, 1],
                }}
                className="transform-gpu"
              >
                <ItemCard
                  item={item}
                  onOpenDetailModal={(it, focus) => {
                    setSelectedDetailItem(it);
                    setAutoFocusComment(focus ?? false);
                    setIsDetailModalOpen(true);
                  }}
                  onSocialUpdated={handleSocialUpdated}
                  onOpenClaimModal={handleOpenClaim}
                  onOpenHintModal={(it) => {
                    setSelectedHintItem(it);
                    setIsHintModalOpen(true);
                  }}
                  onOpenPinModal={(it) => {
                    if (!currentUser) {
                      router.push('/login?redirect=/');
                      return;
                    }
                    setSelectedPinItem(it);
                    setIsPinModalOpen(true);
                  }}
                  onOpenEditModal={(it) => {
                    setSelectedEditItem(it);
                    setIsEditModalOpen(true);
                  }}
                />
              </motion.div>
            ))}

          </section>

          {/* Coluna Direita: Status da Portaria e Ranking Comunitário */}
          <RightSidebar refreshKey={rankingRefreshKey} />

        </div>
      </main>

      {/* 4. Bottom Sheet Mobile de Filtros (Blocos + Categorias) */}
      <AnimatePresence>
        {isMobileFiltersOpen && (
          <div
            className="lg:hidden fixed inset-0 z-[60] flex items-end justify-center"
            role="dialog"
            aria-modal="true"
            aria-label="Filtros do feed"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-brand-dark/70 backdrop-blur-xs"
              onClick={() => setIsMobileFiltersOpen(false)}
            />

            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 340 }}
              drag="y"
              dragControls={filterDragControls}
              dragListener={false}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.4 }}
              onDragEnd={(_e, info) => {
                if (info.offset.y > 100 || info.velocity.y > 500) {
                  setIsMobileFiltersOpen(false);
                }
              }}
              className="relative bg-white rounded-t-3xl w-full shadow-2xl z-10 flex flex-col max-h-[82dvh] overflow-hidden"
            >
              {/* Alça superior (arrastável sem conflitar com o scroll interno) */}
              <div
                onPointerDown={(e) => filterDragControls.start(e)}
                className="pt-3 pb-2 flex justify-center bg-slate-50 shrink-0 cursor-grab active:cursor-grabbing touch-none"
                aria-label="Arrastar para fechar"
              >
                <div className="w-10 h-1.5 rounded-full bg-slate-300" />
              </div>

              {/* Cabeçalho */}
              <div className="px-4 py-3 border-b border-brand-gray bg-slate-50 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <i className="bx bx-search-alt text-brand-blue text-lg"></i>
                  <h3 className="font-extrabold text-sm text-brand-dark">Buscar e Filtrar</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMobileFiltersOpen(false)}
                  className="w-8 h-8 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-brand-dark flex items-center justify-center cursor-pointer"
                  aria-label="Fechar busca e filtros"
                >
                  <i className="bx bx-x text-xl"></i>
                </button>
              </div>

              {/* Conteúdo Rolável: Busca + Blocos + Categorias */}
              <div className="flex-1 overflow-y-auto p-4 space-y-5 custom-scrollbar">
                {/* Seção 0: Campo de Pesquisa */}
                <div className="space-y-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <i className="bx bx-search text-brand-blue text-sm"></i>
                    Pesquisar Pertence
                  </span>
                  <div className="relative">
                    <i className="bx bx-search text-slate-400 text-lg absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
                    <input
                      id="mobile-sheet-search"
                      type="text"
                      autoComplete="off"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Ex: garrafa, fone, carteira, sala..."
                      aria-label="Pesquisar pertences"
                      className="w-full min-h-[42px] pl-10 pr-10 py-2 bg-slate-50 border border-brand-gray rounded-xl text-sm text-brand-dark placeholder:text-slate-400 focus:bg-white focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 focus:outline-none transition-all"
                    />
                    {searchTerm && (
                      <button
                        type="button"
                        onClick={() => setSearchTerm('')}
                        aria-label="Limpar pesquisa"
                        className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-400 hover:text-brand-dark cursor-pointer rounded-lg"
                      >
                        <i className="bx bx-x text-xl"></i>
                      </button>
                    )}
                  </div>
                </div>

                {/* Seção 1: Blocos */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <i className="bx bx-buildings text-brand-blue text-sm"></i>
                      Blocos do Campus
                    </span>
                    {selectedBlockIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedBlockIds([])}
                        className="text-[11px] font-semibold text-brand-blue hover:underline cursor-pointer"
                      >
                        Limpar ({selectedBlockIds.length})
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {blocks.map((block) => {
                      const isSelected = selectedBlockIds.includes(block.id);
                      return (
                        <button
                          key={block.id}
                          type="button"
                          onClick={() => handleToggleBlock(block.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-brand-blue text-white border-brand-blue shadow-xs'
                              : 'bg-slate-50 text-slate-700 border-brand-gray hover:bg-slate-100'
                          }`}
                        >
                          {isSelected && <i className="bx bx-check text-sm"></i>}
                          <span>{block.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Seção 2: Categorias */}
                {categories.length > 0 && (
                  <div className="space-y-2.5 pt-3 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <i className="bx bx-category-alt text-brand-blue text-sm"></i>
                        Categorias
                      </span>
                      {selectedCategoryIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedCategoryIds([])}
                          className="text-[11px] font-semibold text-brand-blue hover:underline cursor-pointer"
                        >
                          Limpar ({selectedCategoryIds.length})
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {categories.map((cat) => {
                        const isSelected = selectedCategoryIds.includes(cat.id);
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => handleToggleCategory(cat.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-brand-blue text-white border-brand-blue shadow-xs'
                                : 'bg-slate-50 text-slate-700 border-brand-gray hover:bg-slate-100'
                            }`}
                          >
                            <i className={`bx ${cat.iconName || 'bx-tag'} text-sm`}></i>
                            <span>{cat.name}</span>
                            {isSelected && <i className="bx bx-check text-sm"></i>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Rodapé Fixo */}
              <div className="p-4 border-t border-brand-gray bg-slate-50 flex items-center justify-between gap-3 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearchTerm('');
                    setSelectedBlockIds([]);
                    setSelectedCategoryIds([]);
                  }}
                >
                  Limpar Tudo
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  className="flex-1"
                  onClick={() => setIsMobileFiltersOpen(false)}
                >
                  Ver Resultados ({displayedItems.length})
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 5. Navegação Inferior Mobile */}
      <MobileBottomNav
        onOpenPublishModal={handleOpenPublish}
        isSearchActive={
          isMobileFiltersOpen ||
          searchTerm.trim().length > 0 ||
          selectedBlockIds.length > 0 ||
          selectedCategoryIds.length > 0
        }
        onSearchClick={() => {
          setIsMobileFiltersOpen(true);
          setTimeout(() => {
            const input = document.getElementById('mobile-sheet-search') as HTMLInputElement | null;
            input?.focus({ preventScroll: true });
          }, 260);
        }}
        activeTab="feed"
      />

      {/* 5. Modais do Sistema */}
      <PublishModal
        isOpen={isPublishModalOpen}
        onClose={() => setIsPublishModalOpen(false)}
        onSuccess={() => fetchItems()}
        blocks={blocks}
        categories={categories}
      />

      <ClaimModal
        isOpen={isClaimModalOpen}
        onClose={() => {
          setIsClaimModalOpen(false);
          setSelectedClaimItem(null);
        }}
        onSuccess={() => fetchItems()}
        item={selectedClaimItem}
      />

      <HandoffPinModal
        isOpen={isPinModalOpen}
        onClose={() => {
          setIsPinModalOpen(false);
          setSelectedPinItem(null);
        }}
        onSuccess={() => {
          fetchItems();
          setRankingRefreshKey((prev) => prev + 1);
          if (isDetailModalOpen) {
            setIsDetailModalOpen(false);
            setSelectedDetailItem(null);
          }
        }}
        item={selectedPinItem}
      />

      <CommentsModal
        isOpen={isHintModalOpen}
        onClose={() => {
          setIsHintModalOpen(false);
          setSelectedHintItem(null);
        }}
        onItemUpdated={() => fetchItems()}
        item={selectedHintItem}
      />

      <EditItemModal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setSelectedEditItem(null);
        }}
        onSuccess={(updatedItem) => {
          fetchItems();
          if (updatedItem && selectedDetailItem && selectedDetailItem.id === updatedItem.id) {
            setSelectedDetailItem(updatedItem);
          }
        }}
        onDeleteSuccess={() => {
          setIsEditModalOpen(false);
          setSelectedEditItem(null);
          if (isDetailModalOpen) {
            setIsDetailModalOpen(false);
            setSelectedDetailItem(null);
          }
          fetchItems();
        }}
        item={selectedEditItem}
        blocks={blocks}
        categories={categories}
      />

      <ItemDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => {
          setIsDetailModalOpen(false);
          setSelectedDetailItem(null);
          setAutoFocusComment(false);
        }}
        item={selectedDetailItem}
        onItemUpdated={() => fetchItems()}
        onSocialUpdated={handleSocialUpdated}
        onOpenClaimModal={handleOpenClaim}
        onOpenPinModal={(it) => {
          setSelectedPinItem(it);
          setIsPinModalOpen(true);
        }}
        onOpenEditModal={(it) => {
          setSelectedEditItem(it);
          setIsEditModalOpen(true);
        }}
        autoFocusComment={autoFocusComment}
      />

    </div>
  );
}
