'use client';

import React from 'react';
import Link from 'next/link';

interface MobileBottomNavProps {
  onOpenPublishModal: () => void;
  onSearchClick?: () => void;
  isSearchActive?: boolean;
  activeTab?: string;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  onOpenPublishModal,
  onSearchClick,
  isSearchActive = false,
  activeTab = 'feed',
}) => {
  function handleFocusSearch() {
    if (onSearchClick) {
      onSearchClick();
      return;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const searchInput = document.getElementById('mobile-feed-search') as HTMLInputElement | null;
    if (searchInput) {
      setTimeout(() => {
        searchInput.focus({ preventScroll: true });
      }, 150);
    }
  }

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-brand-gray px-4 py-1.5 flex items-center justify-between z-40 shadow-lg">
      <Link
        href="/"
        className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 ${activeTab === 'feed' ? 'text-brand-blue font-bold' : 'text-slate-500 hover:text-brand-blue'}`}
      >
        <i className="bx bx-home-alt-2 text-xl"></i>
        <span className="text-[10px]">Feed</span>
      </Link>

      <button
        type="button"
        onClick={handleFocusSearch}
        className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
          isSearchActive ? 'text-brand-blue font-bold' : 'text-slate-500 hover:text-brand-blue'
        }`}
      >
        <i className="bx bx-search text-xl"></i>
        <span className="text-[10px]">Buscar</span>
      </button>

      {/* Botão Central Flutuante Publicar */}
      <button
        type="button"
        onClick={onOpenPublishModal}
        className="min-w-[44px] min-h-[44px] w-11 h-11 -mt-5 rounded-full bg-brand-yellow text-brand-dark flex items-center justify-center text-2xl font-bold shadow-md hover:scale-105 active:scale-95 transition-transform cursor-pointer"
        title="Publicar Item"
        aria-label="Publicar Item"
      >
        <i className="bx bx-plus"></i>
      </button>

      <Link
        href="/rank"
        className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 ${activeTab === 'rank' ? 'text-brand-blue font-bold' : 'text-slate-500 hover:text-brand-blue'}`}
      >
        <i className="bx bx-trophy text-xl text-brand-yellow"></i>
        <span className="text-[10px]">Ranking</span>
      </Link>

      <Link
        href="/perfil"
        className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 ${activeTab === 'profile' ? 'text-brand-blue font-bold' : 'text-slate-500 hover:text-brand-blue'}`}
      >
        <i className="bx bx-user text-xl"></i>
        <span className="text-[10px]">Perfil</span>
      </Link>
    </nav>
  );
};
