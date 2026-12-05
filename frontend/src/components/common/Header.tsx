'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import { Button, Avatar } from '../ui';
import {
  getCurrentUser,
  logoutUser,
  getAuthToken,
  getMyNotifications,
  markNotificationsAsRead,
  UserNotification,
} from '../../services/api';
import { UserSummary } from '../../types';

interface HeaderProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  onOpenPublishModal: () => void;
  userName?: string;
  userAvatar?: string;
}

export const Header: React.FC<HeaderProps> = ({
  searchTerm,
  onSearchChange,
  onOpenPublishModal,
  userName: propUserName,
  userAvatar: propUserAvatar,
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<UserSummary | null>(null);
  const [isLogged, setIsLogged] = useState(false);

  useEffect(() => {
    const token = getAuthToken();
    const currentUser = getCurrentUser();
    if (token && currentUser) {
      setUser(currentUser);
      setIsLogged(true);
    }
  }, []);
  const [showNotifications, setShowNotifications] = useState(false);
  const [searchReadOnly, setSearchReadOnly] = useState(true);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  async function fetchNotifications() {
    if (!getAuthToken()) return;
    setLoadingNotifs(true);
    try {
      const data = await getMyNotifications();
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      // Silencia erro de rede na barra superior
    } finally {
      setLoadingNotifs(false);
    }
  }

  useEffect(() => {
    if (isLogged) {
      fetchNotifications();
    }
  }, [isLogged]);

  useEffect(() => {
    if (showNotifications && isLogged) {
      fetchNotifications();
    }
  }, [showNotifications, isLogged]);

  async function handleMarkAllRead() {
    try {
      await markNotificationsAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Ignora falha
    }
  }

  async function handleMarkOneRead(id: string) {
    try {
      await markNotificationsAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Ignora falha
    }
  }

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    }
    if (showNotifications) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showNotifications]);

  async function handleLogout() {
    await logoutUser();
    setIsLogged(false);
    setUser(null);
    router.push('/login');
  }

  const displayName = propUserName || user?.name;
  const displayAvatar = propUserAvatar || user?.avatarUrl;

  return (
    <header className="bg-brand-blue text-white sticky top-0 z-40 shadow-sm border-b border-brand-blueHover">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2.5 group">
            <span className="w-9 h-9 bg-brand-yellow text-brand-dark rounded-lg flex items-center justify-center font-extrabold text-xl shadow-sm transition-transform group-hover:scale-105">
              <i className="bx bx-search"></i>
            </span>
            <div className="flex flex-col">
              <span className="text-xl font-extrabold tracking-tight leading-none text-white">Achei</span>
              <span className="text-[10px] font-semibold text-brand-yellow uppercase tracking-wider">Unochapecó</span>
            </div>
          </Link>
        </div>

        <div className="hidden md:flex flex-1 max-w-lg mx-4">
          <div className="relative w-full">
            <i className="bx bx-search text-slate-300 text-lg absolute left-3.5 top-2.5"></i>
            <input 
              type="text"
              name="item-search-query"
              autoComplete="new-password"
              autoCorrect="off"
              spellCheck={false}
              readOnly={searchReadOnly}
              onFocus={() => setSearchReadOnly(false)}
              onBlur={() => setSearchReadOnly(true)}
              data-lpignore="true"
              data-form-type="other"
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && pathname !== '/' && searchTerm.trim()) {
                  e.preventDefault();
                  router.push(`/?q=${encodeURIComponent(searchTerm.trim())}`);
                }
              }}
              placeholder="Buscar por pertence (ex: garrafa, fone), bloco ou local..." 
              className="w-full pl-10 pr-10 py-2 bg-white/10 hover:bg-white/15 focus:bg-white text-white focus:text-brand-dark placeholder:text-slate-300 focus:placeholder:text-slate-400 rounded-lg text-sm border border-white/20 focus:border-white focus:outline-none transition-all"
            />
            {searchTerm ? (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Limpar busca"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md flex items-center justify-center text-slate-300 hover:text-slate-600 cursor-pointer"
              >
                <i className="bx bx-x text-lg"></i>
              </button>
            ) : (
              <span className="absolute right-3 top-2 px-1.5 py-0.5 bg-white/20 text-white text-[10px] font-mono rounded">/</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {isLogged ? (
            <>
              {(user?.role === 'ADMIN' || user?.role === 'STAFF_PORTARIA') && (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold text-white bg-white/15 hover:bg-white/25 border border-white/20 transition-colors"
                  title={user.role === 'ADMIN' ? 'Painel Administrativo' : 'Painel da Portaria'}
                >
                  <i className="bx bx-shield-quarter text-base text-brand-yellow"></i>
                  <span className="hidden md:inline">
                    {user.role === 'ADMIN' ? 'Admin' : 'Portaria'}
                  </span>
                </Link>
              )}

              <div className="hidden lg:block">
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon="bx-plus"
                  onClick={onOpenPublishModal}
                >
                  Publicar Item
                </Button>
              </div>

              {/* Notificações com Popover Funcional Limpo */}
              <div className="relative" ref={notifRef}>
                <button
                  onClick={() => setShowNotifications(!showNotifications)}
                  className="relative w-9 h-9 rounded-lg hover:bg-brand-blueHover flex items-center justify-center text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow"
                  title="Notificações e Alertas"
                  aria-label="Abrir notificações"
                  aria-expanded={showNotifications}
                >
                  <i className="bx bx-bell text-xl"></i>
                  <AnimatePresence>
                    {unreadCount > 0 && (
                      <motion.span
                        key={unreadCount}
                        initial={{ scale: 0.6, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.6, opacity: 0 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 25 }}
                        className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-brand-yellow text-brand-dark text-[10px] font-black flex items-center justify-center shadow-xs"
                      >
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </button>

                <AnimatePresence>
                  {showNotifications && (
                    <motion.div
                      initial={{ opacity: 0, y: -8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.96 }}
                      transition={{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
                      className="absolute right-0 mt-2 w-[min(20rem,calc(100vw-1.5rem))] sm:w-96 bg-white rounded-2xl shadow-xl border border-brand-gray overflow-hidden z-50 text-brand-dark origin-top-right"
                    >
                    <div className="p-3.5 border-b border-brand-gray flex items-center justify-between bg-slate-50">
                      <div className="flex items-center gap-2">
                        <i className="bx bx-bell text-brand-blue text-base"></i>
                        <span className="font-bold text-xs">Notificações</span>
                        {unreadCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-brand-blue text-white text-[10px] font-bold">
                            {unreadCount}
                          </span>
                        )}
                      </div>
                      {unreadCount > 0 && (
                        <button
                          onClick={handleMarkAllRead}
                          className="text-[11px] font-semibold text-brand-blue hover:underline cursor-pointer"
                        >
                          Marcar todas como lidas
                        </button>
                      )}
                    </div>

                    {loadingNotifs && notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                        <i className="bx bx-loader-alt bx-spin text-brand-blue text-base"></i>
                        <span>Carregando notificações...</span>
                      </div>
                    ) : notifications.length === 0 ? (
                      <div className="p-6 text-center space-y-2">
                        <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto text-xl">
                          <i className="bx bx-bell-off"></i>
                        </div>
                        <p className="font-bold text-xs text-brand-dark">Você está em dia!</p>
                        <p className="text-[11px] text-slate-500 leading-relaxed max-w-[220px] mx-auto">
                          Novas notificações aparecerão aqui quando alguém comentar ou reivindicar um pertence seu.
                        </p>
                      </div>
                    ) : (
                      <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 custom-scrollbar">
                        {notifications.map((notif) => (
                          <div
                            key={notif.id}
                            className={`p-3.5 transition-colors ${
                              notif.isRead ? 'bg-white' : 'bg-blue-50/50'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="font-bold text-xs text-slate-800 leading-snug">
                                {notif.title}
                              </p>
                              {!notif.isRead && (
                                <span className="w-2 h-2 rounded-full bg-brand-blue shrink-0 mt-1" />
                              )}
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed mt-1 break-words">
                              {notif.message}
                            </p>
                            <div className="flex items-center justify-between gap-2 mt-1.5">
                              <p className="text-[10px] text-slate-400">
                                {new Date(notif.createdAt).toLocaleString('pt-BR', {
                                  day: '2-digit',
                                  month: '2-digit',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </p>
                              {!notif.isRead && (
                                <button
                                  type="button"
                                  onClick={() => handleMarkOneRead(notif.id)}
                                  className="text-[10px] font-semibold text-brand-blue hover:underline flex items-center gap-0.5 cursor-pointer"
                                  title="Marcar esta notificação como lida"
                                >
                                  <i className="bx bx-check text-xs"></i>
                                  <span>Marcar como lida</span>
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Link de Perfil canônico (/perfil) */}
              <Link href="/perfil" className="flex items-center gap-2 pl-2 border-l border-white/15 cursor-pointer hover:opacity-90 transition-opacity">
                <Avatar src={displayAvatar || undefined} name={displayName || 'Estudante'} size="sm" />
                <span className="hidden xl:inline text-xs font-semibold text-white">{displayName || 'Estudante'}</span>
              </Link>

              {/* Botão de Logout com 1 Clique */}
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold text-white bg-brand-blueHover hover:bg-[#0F224D] transition-colors cursor-pointer border-0 shadow-xs"
                title="Desconectar e Sair da Conta"
              >
                <i className="bx bx-log-out text-base text-brand-yellow"></i>
                <span className="hidden sm:inline">Sair</span>
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link href="/login">
                <Button variant="primary" size="sm" leftIcon="bx-log-in">
                  Entrar
                </Button>
              </Link>
              <Link
                href="/register"
                className="hidden sm:inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg text-white bg-brand-blueHover hover:bg-[#0F224D] transition-all select-none active:scale-95 cursor-pointer border-0 shadow-xs"
              >
                Cadastrar
              </Link>
            </div>
          )}
        </div>

      </div>
    </header>
  );
};
