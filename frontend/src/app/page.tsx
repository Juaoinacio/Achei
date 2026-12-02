'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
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

export default function HomePage() {
  const router = useRouter();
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

  // Filtros Ativos
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBlockId, setSelectedBlockId] = useState('all');
  const [selectedCategoryId, setSelectedCategoryId] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'LOST' | 'FOUND'>('ALL');
  const [activeNavTab, setActiveNavTab] = useState('feed');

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
      const statusParam =
        activeNavTab === 'returned'
          ? 'RETURNED'
          : activeNavTab === 'my-items'
          ? 'ALL'
          : undefined;

      const res = await getFeedItems({
        blockId: selectedBlockId !== 'all' ? selectedBlockId : undefined,
        categoryId: selectedCategoryId !== 'all' ? selectedCategoryId : undefined,
        q: searchTerm.trim() ? searchTerm.trim() : undefined,
        status: statusParam,
        limit: 50,
      });

      let feedData = res.data;

      // Filtro local adicional caso a aba lateral seja "saved", "returned" ou "my-items"
      if (activeNavTab === 'saved') {
        feedData = feedData.filter((i) => i.isSaved);
      } else if (activeNavTab === 'returned') {
        feedData = feedData.filter((i) => i.status === 'RETURNED');
      } else if (activeNavTab === 'my-items' && currentUser) {
        feedData = feedData.filter((i) => i.authorId === currentUser.id);
      }

      setItems(feedData);
    } catch (err: unknown) {
      console.error('Erro ao buscar itens:', err);
      setError('Não foi possível conectar ao servidor da Unochapecó. Verifique se o backend está ativo.');
    } finally {
      setLoading(false);
    }
  }, [selectedBlockId, selectedCategoryId, searchTerm, activeNavTab, currentUser]);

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

      {/* 2. Busca Mobile Única (< 768px — sem duplicação no desktop) */}
      <div className="md:hidden bg-white border-b border-brand-gray px-4 py-2.5">
        <div className="relative w-full">
          <i className="bx bx-search text-slate-400 text-lg absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
          <input
            id="mobile-feed-search"
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar pertence, bloco ou local..."
            aria-label="Buscar pertences no feed"
            className="w-full min-h-[44px] pl-10 pr-10 py-2 bg-slate-50 border border-brand-gray rounded-xl text-sm text-brand-dark placeholder:text-slate-400 focus:bg-white focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 focus:outline-none transition-all"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              aria-label="Limpar busca"
              className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-brand-dark cursor-pointer"
            >
              <i className="bx bx-x text-lg"></i>
            </button>
          )}
        </div>
      </div>

      {/* 2b. Carrossel Horizontal de Blocos no Mobile */}
      <div className="lg:hidden bg-white border-b border-brand-gray px-4 py-2 overflow-x-auto no-scrollbar flex items-center gap-2 shadow-xs">
        <button
          onClick={() => setSelectedBlockId('all')}
          className={`shrink-0 px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer min-h-[44px] min-w-[44px] ${
            selectedBlockId === 'all'
              ? 'bg-brand-blue text-white shadow-xs'
              : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-brand-gray'
          }`}
        >
          Todos os Blocos
        </button>
        {blocks.map((block) => {
          const isSelected = selectedBlockId === block.id;
          return (
            <button
              key={block.id}
              onClick={() => setSelectedBlockId(block.id)}
              className={`shrink-0 px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer min-h-[44px] min-w-[44px] ${
                isSelected
                  ? 'bg-brand-blue text-white border-brand-blue font-bold shadow-xs'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-brand-gray'
              }`}
            >
              {block.name}
            </button>
          );
        })}
      </div>

      {/* 3. Container Principal com Grid de 3 Colunas */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Coluna Esquerda: Navegação e Combobox de Blocos */}
          <Sidebar
            blocks={blocks}
            selectedBlockId={selectedBlockId}
            onSelectBlock={(bId) => setSelectedBlockId(bId)}
            activeNavTab={activeNavTab}
            onSelectNavTab={(tab) => setActiveNavTab(tab)}
          />

          {/* Coluna Central: Feed Social de Pertences */}
          <section className="col-span-1 lg:col-span-6 space-y-4">
            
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

            {/* Filtro Rápido por Categorias */}
            {categories.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
                <button
                  onClick={() => setSelectedCategoryId('all')}
                  className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer min-h-[44px] min-w-[44px] sm:min-h-[36px] ${
                    selectedCategoryId === 'all'
                      ? 'bg-brand-blue text-white border-brand-blue font-bold'
                      : 'bg-white text-slate-600 border-brand-gray hover:bg-slate-50'
                  }`}
                >
                  Todas Categorias
                </button>
                {categories.map((cat) => {
                  const isSelected = selectedCategoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => setSelectedCategoryId(cat.id)}
                      className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors cursor-pointer min-h-[44px] min-w-[44px] sm:min-h-[36px] ${
                        isSelected
                          ? 'bg-brand-blue text-white border-brand-blue font-bold'
                          : 'bg-white text-slate-600 border-brand-gray hover:bg-slate-50'
                      }`}
                    >
                      <i className={`bx ${cat.iconName || 'bx-tag'} text-xs`}></i>
                      <span>{cat.name}</span>
                    </button>
                  );
                })}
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

            {/* Estado Vazio com Animação Bob Flutuante Suave */}
            {!loading && displayedItems.length === 0 && (
              <Card className="text-center p-8 space-y-3 animate-bob">
                <div className="w-12 h-12 rounded-full bg-blue-50 text-brand-blue flex items-center justify-center text-2xl mx-auto">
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
                {(searchTerm || selectedBlockId !== 'all' || selectedCategoryId !== 'all' || typeFilter !== 'ALL') && (
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon="bx-filter-alt"
                    onClick={() => {
                      setSearchTerm('');
                      setSelectedBlockId('all');
                      setSelectedCategoryId('all');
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
                    if (!currentUser) {
                      router.push('/login?redirect=/');
                      return;
                    }
                    setSelectedDetailItem(it);
                    setAutoFocusComment(true);
                    setIsDetailModalOpen(true);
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

      {/* 4. Navegação Inferior Mobile */}
      <MobileBottomNav
        onOpenPublishModal={handleOpenPublish}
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
