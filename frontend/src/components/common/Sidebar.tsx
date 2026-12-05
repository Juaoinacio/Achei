'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'motion/react';
import { CampusBlock, Category, UserSummary } from '../../types';
import { getCurrentUser } from '../../services/api';
import { Card } from '../ui';

interface SidebarProps {
  blocks: CampusBlock[];
  categories: Category[];
  selectedBlockIds: string[];
  selectedCategoryIds: string[];
  onToggleBlock: (blockId: string) => void;
  onToggleCategory: (categoryId: string) => void;
  onClearBlocks: () => void;
  onClearCategories: () => void;
  onClearAllFilters: () => void;
  activeNavTab: string;
  onSelectNavTab: (tab: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  blocks,
  categories,
  selectedBlockIds,
  selectedCategoryIds,
  onToggleBlock,
  onToggleCategory,
  onClearBlocks,
  onClearCategories,
  onClearAllFilters,
  activeNavTab,
  onSelectNavTab,
}) => {
  const [openDropdown, setOpenDropdown] = useState<'blocks' | 'categories' | null>(null);
  const [blockSearch, setBlockSearch] = useState('');
  const [categorySearch, setCategorySearch] = useState('');
  const [currentUser, setCurrentUser] = useState<UserSummary | null>(null);
  const filtersRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCurrentUser(getCurrentUser());
  }, []);

  const isStaffOrAdmin =
    currentUser?.role === 'ADMIN' || currentUser?.role === 'STAFF_PORTARIA';

  // Fecha qualquer combobox ao clicar fora
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (filtersRef.current && !filtersRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const hasAnyFilter = selectedBlockIds.length > 0 || selectedCategoryIds.length > 0;

  const selectedBlocks = blocks.filter((b) => selectedBlockIds.includes(b.id));
  const blockLabel =
    selectedBlocks.length === 0
      ? 'Todos os Blocos'
      : selectedBlocks.length === 1
      ? selectedBlocks[0].name
      : `${selectedBlocks.length} blocos selecionados`;

  const selectedCategories = categories.filter((c) => selectedCategoryIds.includes(c.id));
  const categoryLabel =
    selectedCategories.length === 0
      ? 'Todas as Categorias'
      : selectedCategories.length === 1
      ? selectedCategories[0].name
      : `${selectedCategories.length} categorias selecionadas`;

  const filteredBlocks = blocks.filter(
    (b) =>
      b.name.toLowerCase().includes(blockSearch.toLowerCase()) ||
      (b.description && b.description.toLowerCase().includes(blockSearch.toLowerCase()))
  );

  const filteredCategories = categories.filter((c) =>
    c.name.toLowerCase().includes(categorySearch.toLowerCase())
  );

  return (
    <aside
      className={`desktop-sidebar hidden lg:block lg:col-span-3 sticky top-[80px] space-y-5 self-start max-h-[calc(100vh-6rem)] custom-scrollbar pr-1 ${
        openDropdown ? 'z-40 overflow-visible' : 'z-10 overflow-y-auto'
      }`}
    >
      {/* Menu Principal de Navegação */}
      <Card className="p-3 space-y-1">
        <button
          onClick={() => onSelectNavTab('feed')}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer text-left ${
            activeNavTab === 'feed'
              ? 'bg-brand-blue text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-50 hover:text-brand-blue font-medium'
          }`}
        >
          <i className="bx bx-home-alt-2 text-lg"></i>
          <span>Feed Principal</span>
        </button>

        <button
          onClick={() => onSelectNavTab('my-items')}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors cursor-pointer text-left ${
            activeNavTab === 'my-items'
              ? 'bg-brand-blue text-white shadow-xs font-semibold'
              : 'text-slate-600 hover:bg-slate-50 hover:text-brand-blue font-medium'
          }`}
        >
          <i className="bx bx-user text-lg"></i>
          <span>Minhas Publicações</span>
        </button>

        <button
          onClick={() => onSelectNavTab('saved')}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors cursor-pointer text-left ${
            activeNavTab === 'saved'
              ? 'bg-brand-blue text-white shadow-xs font-semibold'
              : 'text-slate-600 hover:bg-slate-50 hover:text-brand-blue font-medium'
          }`}
        >
          <i className="bx bx-bookmark text-lg"></i>
          <span>Itens Salvos</span>
        </button>

        <button
          onClick={() => onSelectNavTab('returned')}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors cursor-pointer text-left ${
            activeNavTab === 'returned'
              ? 'bg-brand-blue text-white shadow-xs font-semibold'
              : 'text-slate-600 hover:bg-slate-50 hover:text-brand-blue font-medium'
          }`}
        >
          <i className={`bx bx-check-shield text-lg ${activeNavTab === 'returned' ? 'text-white' : 'text-brand-blue'}`}></i>
          <span>Devolvidos com Sucesso</span>
        </button>

        <Link
          href="/rank"
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-600 hover:bg-slate-50 hover:text-brand-blue font-medium text-sm transition-colors"
        >
          <i className="bx bx-trophy text-lg text-brand-yellow"></i>
          <span>Ranking Comunitário</span>
        </Link>

        {isStaffOrAdmin && (
          <Link
            href="/admin"
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-purple-50 text-purple-800 hover:bg-purple-100 font-bold text-sm transition-colors border border-purple-200/70 mt-1"
          >
            <i className="bx bx-shield-quarter text-lg text-purple-700"></i>
            <span>{currentUser?.role === 'ADMIN' ? 'Painel Admin' : 'Painel Portaria'}</span>
          </Link>
        )}
      </Card>

      {/* Card Unificado de Filtros (Blocos + Categorias com Seleção Múltipla) */}
      <div ref={filtersRef}>
        <Card className={`p-4 space-y-3 relative ${openDropdown ? 'z-40 overflow-visible' : 'z-10'}`}>
          <div className="flex items-center justify-between border-b border-brand-gray pb-2">
            <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <i className="bx bx-filter-alt text-brand-blue text-sm"></i>
              Filtros
            </h3>
            {hasAnyFilter && (
              <button
                type="button"
                onClick={onClearAllFilters}
                className="text-[11px] text-brand-blue font-semibold hover:underline cursor-pointer"
              >
                Limpar
              </button>
            )}
          </div>

          {/* 1. Combobox Multi-Select: Blocos */}
          <div className={`space-y-1.5 relative ${openDropdown === 'blocks' ? 'z-50' : 'z-20'}`}>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Blocos
            </span>
            <button
              type="button"
              onClick={() => setOpenDropdown(openDropdown === 'blocks' ? null : 'blocks')}
              className={`w-full flex items-center justify-between px-3 py-2.5 bg-slate-50 hover:bg-slate-100 border rounded-xl text-xs font-medium text-brand-dark transition-all focus:outline-none focus:ring-2 focus:ring-brand-blue cursor-pointer ${
                selectedBlockIds.length > 0 ? 'border-brand-blue/50 bg-blue-50/40' : 'border-brand-gray'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <i className="bx bx-buildings text-brand-blue text-sm shrink-0"></i>
                <span className="font-semibold truncate">{blockLabel}</span>
              </span>
              <i
                className={`bx bx-chevron-down text-slate-400 text-base transition-transform shrink-0 ${
                  openDropdown === 'blocks' ? 'rotate-180' : ''
                }`}
              ></i>
            </button>

            <AnimatePresence>
              {openDropdown === 'blocks' && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.98 }}
                  transition={{ duration: 0.15, ease: [0.2, 0.8, 0.2, 1] }}
                  className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-brand-gray rounded-xl shadow-2xl z-50 p-2 space-y-1.5 origin-top"
                >
                <div className="relative">
                  <i className="bx bx-search absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                  <input
                    type="text"
                    value={blockSearch}
                    onChange={(e) => setBlockSearch(e.target.value)}
                    placeholder="Pesquisar bloco ou local..."
                    className="w-full pl-7 pr-3 py-1.5 bg-slate-50 border border-brand-gray rounded-lg text-xs text-brand-dark placeholder-slate-400 focus:bg-white focus:border-brand-blue focus:outline-none transition-colors"
                  />
                </div>

                <div className="max-h-48 overflow-y-auto custom-scrollbar space-y-0.5 text-xs">
                  <div
                    onClick={onClearBlocks}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors ${
                      selectedBlockIds.length === 0
                        ? 'bg-blue-50 font-bold text-brand-blue'
                        : 'hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <i
                        className={`bx bx-check text-brand-blue text-sm ${
                          selectedBlockIds.length === 0 ? 'opacity-100' : 'opacity-0'
                        }`}
                      ></i>
                      <span>Todos os Blocos</span>
                    </span>
                  </div>

                  {filteredBlocks.map((block) => {
                    const isSelected = selectedBlockIds.includes(block.id);
                    return (
                      <div
                        key={block.id}
                        onClick={() => onToggleBlock(block.id)}
                        className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-blue-50 font-bold text-brand-blue'
                            : 'hover:bg-slate-100 text-slate-700'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <i
                            className={`bx ${
                              isSelected ? 'bxs-check-square text-brand-blue' : 'bx-square text-slate-300'
                            } text-base shrink-0`}
                          ></i>
                          <span className="truncate">{block.name}</span>
                        </span>
                        {block._count?.items !== undefined && (
                          <span className="text-[10px] text-slate-400 font-mono ml-2 shrink-0">
                            {block._count.items}
                          </span>
                        )}
                      </div>
                    );
                  })}

                  {filteredBlocks.length === 0 && (
                    <p className="text-center py-3 text-slate-400 text-xs">Nenhum bloco encontrado.</p>
                  )}
                </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Chips dos blocos selecionados */}
            {selectedBlocks.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                <AnimatePresence initial={false}>
                  {selectedBlocks.map((b) => (
                    <motion.button
                      key={b.id}
                      layout
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      transition={{ duration: 0.15 }}
                      type="button"
                      onClick={() => onToggleBlock(b.id)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-brand-blueLight text-brand-blue border border-brand-blue/20 text-[11px] font-semibold hover:bg-blue-100 transition-colors cursor-pointer"
                      title={`Remover filtro ${b.name}`}
                    >
                      <span className="truncate max-w-[140px]">{b.name}</span>
                      <i className="bx bx-x text-xs"></i>
                    </motion.button>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* 2. Combobox Multi-Select: Categorias */}
          {categories.length > 0 && (
            <div className={`space-y-1.5 relative ${openDropdown === 'categories' ? 'z-50' : 'z-10'}`}>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Categorias
              </span>
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === 'categories' ? null : 'categories')}
                className={`w-full flex items-center justify-between px-3 py-2.5 bg-slate-50 hover:bg-slate-100 border rounded-xl text-xs font-medium text-brand-dark transition-all focus:outline-none focus:ring-2 focus:ring-brand-blue cursor-pointer ${
                  selectedCategoryIds.length > 0 ? 'border-brand-blue/50 bg-blue-50/40' : 'border-brand-gray'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <i className="bx bx-category-alt text-brand-blue text-sm shrink-0"></i>
                  <span className="font-semibold truncate">{categoryLabel}</span>
                </span>
                <i
                  className={`bx bx-chevron-down text-slate-400 text-base transition-transform shrink-0 ${
                    openDropdown === 'categories' ? 'rotate-180' : ''
                  }`}
                ></i>
              </button>

              <AnimatePresence>
                {openDropdown === 'categories' && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.98 }}
                    transition={{ duration: 0.15, ease: [0.2, 0.8, 0.2, 1] }}
                    className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-brand-gray rounded-xl shadow-2xl z-50 p-2 space-y-1.5 origin-top"
                  >
                  <div className="relative">
                    <i className="bx bx-search absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                    <input
                      type="text"
                      value={categorySearch}
                      onChange={(e) => setCategorySearch(e.target.value)}
                      placeholder="Pesquisar categoria..."
                      className="w-full pl-7 pr-3 py-1.5 bg-slate-50 border border-brand-gray rounded-lg text-xs text-brand-dark placeholder-slate-400 focus:bg-white focus:border-brand-blue focus:outline-none transition-colors"
                    />
                  </div>

                  <div className="max-h-48 overflow-y-auto custom-scrollbar space-y-0.5 text-xs">
                    <div
                      onClick={onClearCategories}
                      className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors ${
                        selectedCategoryIds.length === 0
                          ? 'bg-blue-50 font-bold text-brand-blue'
                          : 'hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <i
                          className={`bx bx-check text-brand-blue text-sm ${
                            selectedCategoryIds.length === 0 ? 'opacity-100' : 'opacity-0'
                          }`}
                        ></i>
                        <span>Todas as Categorias</span>
                      </span>
                    </div>

                    {filteredCategories.map((cat) => {
                      const isSelected = selectedCategoryIds.includes(cat.id);
                      return (
                        <div
                          key={cat.id}
                          onClick={() => onToggleCategory(cat.id)}
                          className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-blue-50 font-bold text-brand-blue'
                              : 'hover:bg-slate-100 text-slate-700'
                          }`}
                        >
                          <span className="flex items-center gap-2 truncate">
                            <i
                              className={`bx ${
                                isSelected ? 'bxs-check-square text-brand-blue' : 'bx-square text-slate-300'
                              } text-base shrink-0`}
                            ></i>
                            <i className={`bx ${cat.iconName || 'bx-tag'} text-xs text-slate-400 shrink-0`}></i>
                            <span className="truncate">{cat.name}</span>
                          </span>
                          {cat._count?.items !== undefined && (
                            <span className="text-[10px] text-slate-400 font-mono ml-2 shrink-0">
                              {cat._count.items}
                            </span>
                          )}
                        </div>
                      );
                    })}

                    {filteredCategories.length === 0 && (
                      <p className="text-center py-3 text-slate-400 text-xs">Nenhuma categoria encontrada.</p>
                    )}
                  </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Chips das categorias selecionadas */}
              {selectedCategories.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  <AnimatePresence initial={false}>
                    {selectedCategories.map((c) => (
                      <motion.button
                        key={c.id}
                        layout
                        initial={{ opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.85 }}
                        transition={{ duration: 0.15 }}
                        type="button"
                        onClick={() => onToggleCategory(c.id)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-brand-blueLight text-brand-blue border border-brand-blue/20 text-[11px] font-semibold hover:bg-blue-100 transition-colors cursor-pointer"
                        title={`Remover filtro ${c.name}`}
                      >
                        <span className="truncate max-w-[140px]">{c.name}</span>
                        <i className="bx bx-x text-xs"></i>
                      </motion.button>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </aside>
  );
};
