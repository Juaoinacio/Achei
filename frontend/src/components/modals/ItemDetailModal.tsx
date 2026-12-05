'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Item, Hint, Claim } from '../../types';
import {
  getItemHints,
  getItemClaims,
  reviewClaim,
  submitHint,
  markHintHelpful,
  toggleItemLike,
  toggleItemSave,
  getCurrentUser,
} from '../../services/api';
import { Avatar, Badge, Button, Toast } from '../ui';
import { lockBodyScroll, unlockBodyScroll } from '../../utils/bodyScrollLock';

interface ItemDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: Item | null;
  onItemUpdated?: () => void;
  onSocialUpdated?: (itemId: string, patch: { isLiked?: boolean; isSaved?: boolean; likesCount?: number }) => void;
  onOpenClaimModal?: (item: Item) => void;
  onOpenPinModal?: (item: Item) => void;
  onOpenEditModal?: (item: Item) => void;
  autoFocusComment?: boolean;
}

function formatRelativeTime(dateString: string): string {
  try {
    const now = new Date();
    const date = new Date(dateString);
    const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diffSec < 60) return 'agora';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `há ${diffMin} min`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `há ${diffHours} h`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `há ${diffDays} d`;
    const diffWeeks = Math.floor(diffDays / 7);
    if (diffWeeks < 4) return `há ${diffWeeks} sem`;
    return date.toLocaleDateString('pt-BR');
  } catch {
    return 'recentemente';
  }
}

export const ItemDetailModal: React.FC<ItemDetailModalProps> = ({
  isOpen,
  onClose,
  item,
  onItemUpdated,
  onSocialUpdated,
  onOpenClaimModal,
  onOpenPinModal,
  onOpenEditModal,
  autoFocusComment = false,
}) => {
  const [hints, setHints] = useState<Hint[]>([]);
  const [loadingHints, setLoadingHints] = useState(false);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [saved, setSaved] = useState(false);
  const [loadingLike, setLoadingLike] = useState(false);
  const [loadingSave, setLoadingSave] = useState(false);

  const [newComment, setNewComment] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [markingHelpfulId, setMarkingHelpfulId] = useState<string | null>(null);
  const [commentError, setCommentError] = useState('');
  const [claims, setClaims] = useState<Claim[]>([]);
  const [loadingClaims, setLoadingClaims] = useState(false);
  const [reviewingClaimId, setReviewingClaimId] = useState<string | null>(null);
  const [generatedPin, setGeneratedPin] = useState<{ claimId: string; pin: string } | null>(null);
  const [claimFeedback, setClaimFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [claimsExpanded, setClaimsExpanded] = useState(false);

  const commentInputRef = useRef<HTMLInputElement>(null);
  const currentUser = getCurrentUser();
  const isAuthor = currentUser && item && currentUser.id === item.authorId;
  const isStaffOrAdmin = currentUser?.role === 'STAFF_PORTARIA' || currentUser?.role === 'ADMIN';
  const canManageClaims = Boolean(
    item?.isUnderStaffCustody ? isStaffOrAdmin : isAuthor || isStaffOrAdmin
  );
  const canEditItem = Boolean(
    item &&
      item.status !== 'RETURNED' &&
      (item.isUnderStaffCustody ? isStaffOrAdmin : isAuthor || currentUser?.role === 'ADMIN')
  );
  const hasApprovedClaim =
    item?.activeClaimStatus === 'APPROVED' || claims.some((c) => c.status === 'APPROVED');
  const canValidatePin = Boolean(canManageClaims && hasApprovedClaim);
  const isLost = item?.type === 'LOST';

  // Sincroniza dados ao abrir o modal
  useEffect(() => {
    if (!isOpen || !item) {
      return;
    }

    const timer = setTimeout(() => {
      setLiked(item.isLiked ?? false);
      setLikeCount(item._count?.likes ?? 0);
      setSaved(item.isSaved ?? false);

      if (item.hints && item.hints.length > 0) {
        const sorted = [...item.hints].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setHints(sorted);
      }
    }, 0);

    let isMounted = true;
    async function loadHints() {
      setLoadingHints(true);
      try {
        const data = await getItemHints(item!.id);
        const sorted = [...data].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        if (isMounted) {
          setHints(sorted);
        }
      } catch (err: unknown) {
        console.error('Erro ao carregar comentários:', err);
      } finally {
        if (isMounted) {
          setLoadingHints(false);
        }
      }
    }

    loadHints();

    async function loadClaims() {
      if (!canManageClaims || item!.type === 'LOST') {
        setClaims([]);
        return;
      }
      setLoadingClaims(true);
      try {
        const data = await getItemClaims(item!.id);
        if (isMounted) {
          setClaims(data);
        }
      } catch {
        if (isMounted) {
          setClaims([]);
        }
      } finally {
        if (isMounted) {
          setLoadingClaims(false);
        }
      }
    }

    setGeneratedPin(null);
    setClaimFeedback(null);
    setClaimsExpanded(false);
    loadClaims();

    if (autoFocusComment) {
      setTimeout(() => {
        commentInputRef.current?.focus();
      }, 200);
    }

    return () => {
      clearTimeout(timer);
      isMounted = false;
    };
  }, [isOpen, item?.id, autoFocusComment, canManageClaims]);

  async function handleReviewClaim(claimId: string, status: 'APPROVED' | 'REJECTED') {
    if (reviewingClaimId) return;
    setReviewingClaimId(claimId);
    try {
      const res = await reviewClaim(claimId, status);
      setClaims((prev) =>
        prev.map((c) =>
          c.id === claimId
            ? { ...c, status, handoffPin: res.claim?.handoffPin ?? c.handoffPin }
            : c
        )
      );
      if (status === 'APPROVED') {
        setGeneratedPin({ claimId, pin: '' });
      }
      setClaimFeedback({
        message:
          status === 'APPROVED'
            ? 'Solicitação aprovada! PIN de entrega gerado com sucesso.'
            : 'Solicitação rejeitada.',
        type: 'success',
      });
      if (onItemUpdated) onItemUpdated();
    } catch (err: unknown) {
      const error = err as Error;
      setClaimFeedback({
        message: error.message || 'Erro ao analisar reivindicação.',
        type: 'error',
      });
    } finally {
      setReviewingClaimId(null);
    }
  }

  // Bloqueio de scroll do body e tecla Escape
  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    lockBodyScroll();
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      unlockBodyScroll();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  async function handleToggleLike() {
    if (!item || loadingLike || isAuthor) return;
    if (!currentUser) {
      if (typeof window !== 'undefined') {
        window.location.href = '/login?redirect=/';
      }
      return;
    }
    setLoadingLike(true);
    const prevLiked = liked;
    const prevCount = likeCount;
    const nextLiked = !prevLiked;
    const nextCount = nextLiked ? prevCount + 1 : Math.max(0, prevCount - 1);
    setLiked(nextLiked);
    setLikeCount(nextCount);
    onSocialUpdated?.(item.id, { isLiked: nextLiked, likesCount: nextCount });

    try {
      const res = await toggleItemLike(item.id);
      setLiked(res.liked);
      setLikeCount(res.totalLikes);
      if (onSocialUpdated) {
        onSocialUpdated(item.id, { isLiked: res.liked, likesCount: res.totalLikes });
      } else if (onItemUpdated) {
        onItemUpdated();
      }
    } catch {
      setLiked(prevLiked);
      setLikeCount(prevCount);
      onSocialUpdated?.(item.id, { isLiked: prevLiked, likesCount: prevCount });
    } finally {
      setLoadingLike(false);
    }
  }

  async function handleToggleSave() {
    if (!item || loadingSave || isAuthor) return;
    if (!currentUser) {
      if (typeof window !== 'undefined') {
        window.location.href = '/login?redirect=/';
      }
      return;
    }
    setLoadingSave(true);
    const prevSaved = saved;
    const nextSaved = !prevSaved;
    setSaved(nextSaved);
    onSocialUpdated?.(item.id, { isSaved: nextSaved });

    try {
      const res = await toggleItemSave(item.id);
      setSaved(res.saved);
      if (onSocialUpdated) {
        onSocialUpdated(item.id, { isSaved: res.saved });
      } else if (onItemUpdated) {
        onItemUpdated();
      }
    } catch {
      setSaved(prevSaved);
      onSocialUpdated?.(item.id, { isSaved: prevSaved });
    } finally {
      setLoadingSave(false);
    }
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!item || !newComment.trim() || submittingComment) return;
    if (!currentUser) {
      if (typeof window !== 'undefined') {
        window.location.href = '/login?redirect=/';
      }
      return;
    }

    if (newComment.trim().length < 5) {
      setCommentError('O comentário deve conter no mínimo 5 caracteres.');
      return;
    }

    setSubmittingComment(true);
    setCommentError('');

    try {
      const res = await submitHint(item.id, newComment.trim());
      const createdHint = res?.hint;
      if (createdHint) {
        setHints((prev) => [createdHint, ...prev]);
      } else {
        const refreshed = await getItemHints(item.id);
        const sorted = [...refreshed].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setHints(sorted);
      }
      setNewComment('');
      if (onItemUpdated) onItemUpdated();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao publicar comentário.';
      setCommentError(msg);
    } finally {
      setSubmittingComment(false);
    }
  }

  async function handleMarkHelpful(hintId: string) {
    if (markingHelpfulId || !currentUser) return;
    setMarkingHelpfulId(hintId);
    try {
      await markHintHelpful(hintId);
      setHints((prev) =>
        prev.map((h) => (h.id === hintId ? { ...h, isHelpful: true } : h))
      );
      if (onItemUpdated) onItemUpdated();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao marcar comentário como útil.';
      setCommentError(msg);
    } finally {
      setMarkingHelpfulId(null);
    }
  }

  return (
    <AnimatePresence>
      {isOpen && item && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6"
          role="dialog"
          aria-modal="true"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 bg-brand-dark/80 backdrop-blur-xs"
            onClick={onClose}
          />

          {/* Toast Flutuante com Timer e Animação Suave */}
          {commentError && (
            <Toast
              message={commentError}
              type="error"
              onClose={() => setCommentError('')}
            />
          )}

          {/* Modal Container responsivo com max-h-[85vh] elástico para notebooks */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
            className="relative bg-white rounded-2xl w-full max-w-5xl max-h-[85vh] h-[85vh] shadow-2xl overflow-hidden z-10 flex flex-col lg:grid lg:grid-cols-12 border-0 transform-gpu"
          >
        
        {/* Botão Fechar Mobile Flutuante */}
        <button
          onClick={onClose}
          className="lg:hidden absolute top-3 right-3 z-30 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-brand-dark shadow-sm flex items-center justify-center transition-colors cursor-pointer border border-slate-200"
          title="Fechar"
        >
          <i className="bx bx-x text-xl"></i>
        </button>

        {/* ==================================================== */}
        {/* COLUNA ESQUERDA (Visual da Imagem) - Fundo Claro     */}
        {/* ==================================================== */}
        <div className="lg:col-span-7 bg-slate-100/90 relative flex flex-col items-center justify-center p-4 sm:p-6 overflow-hidden h-[260px] sm:h-[320px] lg:h-full lg:border-r border-b lg:border-b-0 border-slate-200/80">
          {/* Imagem em alta resolução (prioriza photoUrl/imageUrl antes de thumbnailUrl) ou Placeholder */}
          {(item.photoUrl || item.imageUrl || item.thumbnailUrl) ? (
            <div className="w-full h-full flex items-center justify-center p-2 overflow-hidden">
              <img
                src={item.photoUrl || item.imageUrl || item.thumbnailUrl || ''}
                alt={item.title}
                className="max-w-full max-h-full object-contain rounded-xl shadow-xs"
              />
            </div>
          ) : (
            <div className="w-full py-12 flex flex-col items-center justify-center text-center text-slate-500 space-y-2.5">
              <div className="w-16 h-16 rounded-2xl bg-white text-brand-blue border border-brand-gray shadow-xs flex items-center justify-center text-3xl">
                <i className={`bx ${item.category?.iconName || 'bx-cube'}`}></i>
              </div>
              <div>
                <span className="text-xs uppercase tracking-wider text-slate-400 font-bold block">
                  {item.category?.name || 'Pertence'}
                </span>
                <p className="text-xs font-semibold text-slate-600">
                  Sem foto anexada pelo autor
                </p>
              </div>
            </div>
          )}
        </div>

        {/* ==================================================== */}
        {/* COLUNA DIREITA (Autor, Detalhes & Comentários) - 5 cols */}
        {/* ==================================================== */}
        <div className="lg:col-span-5 flex flex-col h-full bg-white divide-y divide-brand-gray min-h-0 overflow-hidden">
          {/* 1. Perfil do Autor */}
          <div className="p-3.5 sm:p-4 flex items-center justify-between gap-3 bg-slate-50/70 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar
                src={item.author?.avatarUrl}
                name={item.author?.name || 'Estudante'}
                size="md"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h4 className="font-extrabold text-xs sm:text-sm text-brand-dark truncate">
                    {item.author?.name || 'Estudante'}
                  </h4>
                  {item.author?.role === 'STAFF_PORTARIA' && (
                    <span className="bg-purple-100 text-purple-700 text-[10px] font-bold px-1.5 py-0.5 rounded-md">
                      Portaria
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 truncate">
                  {item.author?.academicCourse || 'Comunidade Unochapecó'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {canEditItem && onOpenEditModal && (
                <button
                  onClick={() => {
                    onClose();
                    onOpenEditModal(item);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 hover:bg-blue-100 text-brand-blue border border-blue-200 text-xs font-bold transition-colors cursor-pointer"
                  title="Editar ou cancelar sua publicação"
                >
                  <i className="bx bx-edit text-sm"></i>
                  <span>Editar</span>
                </button>
              )}

              {/* Unopoints do Autor */}
              <div
                className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-xs font-extrabold"
                title="Unopoints (pontos de reputação comunitária)"
              >
                <i className="bx bxs-star text-amber-500 text-xs"></i>
                <span>{item.author?.reputationScore ?? 0}</span>
              </div>

              {/* Botão Fechar Modal */}
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-brand-dark flex items-center justify-center transition-colors cursor-pointer ml-1"
                title="Fechar"
                aria-label="Fechar modal"
              >
                <i className="bx bx-x text-2xl"></i>
              </button>
            </div>
          </div>

          {/* 2. Cabeçalho Travado: Detalhes do Pertence (Título, Status, Localização) */}
          <div className="p-3.5 sm:p-4 shrink-0 bg-white space-y-2 border-b border-brand-gray relative z-20">
            {/* Metadados: Categoria • Tempo Relativo */}
            <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
              {item.category && (
                <>
                  <span className="font-bold text-brand-blue">
                    {item.category.name}
                  </span>
                  <span>•</span>
                </>
              )}
              <span>Publicado {formatRelativeTime(item.createdAt)}</span>
            </div>

            <div className="flex items-start justify-between gap-3">
              <h3 className="font-extrabold text-sm sm:text-base text-brand-dark leading-snug flex-1">
                {item.title}
              </h3>

              {/* Badges de Tipo e Status */}
              <div className="flex items-center gap-1.5 flex-wrap justify-end shrink-0">
                {item.status === 'RETURNED' ? (
                  <Badge variant="returned" size="sm">
                    {isLost ? 'RECUPERADO' : 'DEVOLVIDO'}
                  </Badge>
                ) : isLost ? (
                  <Badge variant="lost" size="sm">
                    PERDIDO
                  </Badge>
                ) : (
                  <Badge variant="found" size="sm">
                    ACHADO
                  </Badge>
                )}

                {item.isUnderStaffCustody && (
                  <Badge variant="portaria" size="sm" icon="bx-shield-quarter">
                    PORTARIA
                  </Badge>
                )}

                {item.hasReward && (
                  <Badge variant="reward" size="sm" icon="bx-gift">
                    RECOMPENSA
                  </Badge>
                )}
              </div>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
              {item.description}
            </p>

            {/* Localização */}
            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 text-brand-dark text-xs font-semibold border border-slate-200">
                <i className="bx bx-buildings text-brand-blue"></i>
                <span>{item.block?.name || 'Campus Unochapecó'}</span>
                {item.specificLocation && (
                  <span className="text-slate-500">• {item.specificLocation}</span>
                )}
              </span>

              {item.custodyLocation && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-purple-100 text-purple-800 text-xs font-bold border border-purple-200">
                  <i className="bx bx-map-pin"></i>
                  <span>Guarda: {item.custodyLocation}</span>
                </span>
              )}
            </div>

            {/* Banner de Item Concluído/Resolvido (Zero Verde) */}
            {item.status === 'RETURNED' && (
              <div className="mt-2.5 p-2.5 bg-brand-blueLight border border-brand-blue/30 rounded-xl flex items-center gap-2 text-xs text-brand-blue font-medium">
                <i className="bx bx-check-double text-lg text-brand-blue shrink-0"></i>
                <span>
                  Este pertence foi marcado como <strong>{isLost ? 'recuperado pelo dono' : 'devolvido'}</strong> e o caso está encerrado com sucesso.
                </span>
              </div>
            )}

            {/* Seção de Reivindicações Recebidas (Sanfona fechada por padrão; oculta após devolução) */}
            {canManageClaims && !isLost && item.status !== 'RETURNED' && claims.some((c) => c.status !== 'REJECTED') && (() => {
              const activeClaimsList = claims.filter((c) => c.status !== 'REJECTED');
              const approvedOrConfirmedClaim = activeClaimsList.find(
                (c) => c.status === 'APPROVED' || c.status === 'CONFIRMED'
              );
              const visibleClaims = approvedOrConfirmedClaim ? [approvedOrConfirmedClaim] : activeClaimsList;
              const pausedPendingCount = approvedOrConfirmedClaim
                ? activeClaimsList.filter((c) => c.status === 'PENDING').length
                : 0;

              return (
              <div className="mt-3 bg-slate-50 border border-brand-gray rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setClaimsExpanded((prev) => !prev)}
                  className="w-full px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-100/80 transition-colors cursor-pointer text-left"
                  aria-expanded={claimsExpanded}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <i
                      className={`bx ${
                        approvedOrConfirmedClaim ? 'bx-check-circle' : 'bx-user-check'
                      } text-brand-blue text-sm shrink-0`}
                    ></i>
                    <span className="font-bold text-xs uppercase tracking-wider text-slate-700 truncate">
                      {approvedOrConfirmedClaim
                        ? 'Reivindicação Aprovada'
                        : `Reivindicações Recebidas (${activeClaimsList.length})`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] text-slate-400 hidden sm:inline">
                      {claimsExpanded ? 'Ocultar' : 'Ver detalhes'}
                    </span>
                    <i
                      className={`bx bx-chevron-down text-slate-500 text-lg transition-transform duration-200 ${
                        claimsExpanded ? 'rotate-180' : ''
                      }`}
                    ></i>
                  </div>
                </button>

                <AnimatePresence initial={false}>
                  {claimsExpanded && (
                    <motion.div
                      key="claims-accordion-content"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="px-3 pb-3 pt-1 border-t border-slate-200/80 space-y-2.5">
                {claimFeedback && (
                  <div
                    className={`p-2 rounded-lg text-xs font-medium border ${
                      claimFeedback.type === 'success'
                        ? 'bg-brand-blueLight border-brand-blue/30 text-brand-blue'
                        : 'bg-red-50 border-red-200 text-red-700'
                    }`}
                  >
                    {claimFeedback.message}
                  </div>
                )}

                {loadingClaims ? (
                  <div className="py-3 flex items-center justify-center text-slate-400 gap-2 text-xs">
                    <i className="bx bx-loader-alt bx-spin text-brand-blue"></i>
                    <span>Carregando reivindicações...</span>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-72 overflow-y-auto custom-scrollbar pr-1">
                    {visibleClaims.map((claim) => {
                      const statusLabel =
                        claim.status === 'PENDING'
                          ? 'Pendente'
                          : claim.status === 'APPROVED'
                          ? 'Aprovada'
                          : claim.status === 'CONFIRMED'
                          ? 'Confirmada'
                          : 'Rejeitada';
                      const statusStyle =
                        claim.status === 'PENDING'
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : claim.status === 'APPROVED' || claim.status === 'CONFIRMED'
                          ? 'bg-brand-blueLight text-brand-blue border-brand-blue/30'
                          : 'bg-slate-100 text-slate-500 border-slate-200';

                      return (
                        <div
                          key={claim.id}
                          className="p-2.5 bg-white border border-slate-200 rounded-xl space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <Avatar
                                src={claim.claimant?.avatarUrl}
                                name={claim.claimant?.name || 'Usuário'}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-800 truncate">
                                  {claim.claimant?.name || 'Usuário'}
                                </p>
                                <p className="text-[11px] text-slate-400 truncate">
                                  {claim.claimant?.academicCourse || 'Unochapecó'} •{' '}
                                  {formatRelativeTime(claim.createdAt)}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-bold border ${statusStyle}`}
                            >
                              {statusLabel}
                            </span>
                          </div>

                          {claim.secretDetails && (() => {
                            const meetingMatch = claim.secretDetails.match(
                              /\s*\[Ponto de Encontro Sugerido:\s*([^\]]+)\]\s*$/
                            );
                            const cleanDetails = meetingMatch
                              ? claim.secretDetails.replace(meetingMatch[0], '').trim()
                              : claim.secretDetails.trim();
                            const suggestedMeeting = meetingMatch ? meetingMatch[1].trim() : null;

                            return (
                              <div className="space-y-1.5">
                                <div className="p-2.5 bg-slate-50 border border-slate-200/80 rounded-lg text-xs text-slate-700 leading-relaxed">
                                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                                    Descrição secreta enviada
                                  </span>
                                  {cleanDetails}
                                </div>
                                {suggestedMeeting && (
                                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-blue-50/70 border border-blue-100 rounded-lg text-xs text-slate-700">
                                    <i className="bx bx-map-pin text-brand-blue text-sm shrink-0"></i>
                                    <span>
                                      <strong className="font-semibold text-slate-800">Ponto de encontro:</strong>{' '}
                                      {suggestedMeeting}
                                    </span>
                                  </div>
                                )}
                              </div>
                            );
                          })()}

                          {generatedPin && generatedPin.claimId === claim.id && (
                            <div className="p-2.5 bg-brand-blueLight border border-brand-blue/30 rounded-lg text-xs text-brand-blue">
                              <p className="font-semibold">
                                Solicitação aprovada! O PIN de 6 dígitos foi enviado ao solicitante.
                              </p>
                              <p className="text-[11px] text-slate-600 mt-0.5">
                                Na entrega física, peça o código ao solicitante e clique em <strong>Validar PIN</strong>.
                              </p>
                            </div>
                          )}

                          {claim.status === 'APPROVED' && claim.handoffPin?.expiresAt && (
                            <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-800">
                              <i className="bx bx-time-five text-sm shrink-0"></i>
                              <span>
                                Prazo de retirada (3 dias úteis): até{' '}
                                <strong>
                                  {new Date(claim.handoffPin.expiresAt).toLocaleString('pt-BR', {
                                    day: '2-digit',
                                    month: '2-digit',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </strong>
                              </span>
                            </div>
                          )}

                          {claim.status === 'PENDING' && item.status !== 'RETURNED' && (
                            <div className="flex items-center justify-end gap-2 pt-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={reviewingClaimId === claim.id}
                                onClick={() => handleReviewClaim(claim.id, 'REJECTED')}
                                className="text-slate-600 hover:text-red-600 hover:bg-red-50"
                              >
                                Rejeitar
                              </Button>
                              <Button
                                variant="primary"
                                size="sm"
                                leftIcon="bx-check"
                                isLoading={reviewingClaimId === claim.id}
                                onClick={() => handleReviewClaim(claim.id, 'APPROVED')}
                              >
                                Aprovar e gerar PIN
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {pausedPendingCount > 0 && (
                      <div className="p-2.5 bg-slate-100/80 border border-slate-200 rounded-lg text-[11px] text-slate-600 flex items-start gap-2">
                        <i className="bx bx-pause-circle text-slate-500 text-base shrink-0 mt-0.5"></i>
                        <span>
                          Outras <strong>{pausedPendingCount}</strong>{' '}
                          {pausedPendingCount === 1 ? 'reivindicação está' : 'reivindicações estão'} em espera. Caso o item não seja retirado em até <strong>3 dias úteis</strong> (exceto sábados e domingos), o PIN expira automaticamente e elas voltam a aparecer.
                        </span>
                      </div>
                    )}
                  </div>
                )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              );
            })()}
          </div>

          {/* 3. Cabeçalho Fixo dos Comentários */}
          <div className="px-3.5 sm:px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between shrink-0 z-10">
            <h5 className="font-bold text-xs uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <i className="bx bx-message-rounded-dots text-brand-blue"></i>
              <span>Comentários {hints.length}</span>
            </h5>
            <span className="text-[11px] text-slate-400">
              Ajude com pistas e detalhes
            </span>
          </div>

          {/* 4. Área Exclusiva de Rolagem dos Comentários */}
          <div className="flex-1 min-h-0 p-3.5 sm:p-4 overflow-y-auto space-y-3 custom-scrollbar">

              {loadingHints ? (
                <div className="py-6 flex items-center justify-center text-slate-400 gap-2 text-xs">
                  <i className="bx bx-loader-alt bx-spin text-brand-blue text-base"></i>
                  <span>Carregando comentários...</span>
                </div>
              ) : hints.length === 0 ? (
                <div className="py-6 text-center px-4 space-y-1.5">
                  <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center text-lg mx-auto">
                    <i className="bx bx-message-rounded-dots"></i>
                  </div>
                  <p className="text-xs text-slate-500 font-medium">
                    Nenhum comentário ainda. Seja o primeiro a ajudar!
                  </p>
                </div>
              ) : (
                hints.map((hint) => (
                  <div key={hint.id} className="flex items-start gap-2.5">
                    <Avatar
                      src={hint.author?.avatarUrl}
                      name={hint.author?.name || 'Estudante'}
                      size="sm"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="bg-slate-50 border border-slate-100 rounded-xl p-2.5 space-y-1">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="font-bold text-xs text-brand-dark">
                            {hint.author?.name || 'Estudante'}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {formatRelativeTime(hint.createdAt)}
                          </span>
                        </div>

                        <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap break-words">
                          {hint.content}
                        </p>

                        {hint.isHelpful && (
                          <div className="pt-0.5">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-300 text-[10px] font-bold">
                              ⭐ Comentário Útil
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Autor pode marcar comentários úteis (exceto os próprios) */}
                      {isAuthor && !hint.isHelpful && hint.authorId !== currentUser?.id && (
                        <div className="mt-1 pl-1">
                          <button
                            onClick={() => handleMarkHelpful(hint.id)}
                            disabled={markingHelpfulId === hint.id}
                            className="text-[11px] font-semibold text-brand-blue hover:text-blue-700 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            {markingHelpfulId === hint.id ? (
                              <i className="bx bx-loader-alt bx-spin"></i>
                            ) : (
                              <i className="bx bx-star"></i>
                            )}
                            <span>Marcar como útil (+3 Unopoints)</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

          {/* 5. Rodapé Fixo com Ações & Envio de Comentário */}
          <div className="p-3 sm:p-3.5 bg-white border-t border-slate-200 space-y-2.5 shrink-0 z-20 relative shadow-[0_-4px_12px_rgba(0,0,0,0.05)]">
            {/* Ações Sociais e Reivindicação */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                {isAuthor || isStaffOrAdmin ? (
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 text-xs font-bold"
                    title="Curtidas recebidas da comunidade"
                  >
                    <i className={`bx ${likeCount > 0 ? 'bxs-heart text-rose-500' : 'bx-heart text-slate-400'} text-sm`}></i>
                    <span>{likeCount}</span>
                  </span>
                ) : (
                  <>
                    {/* Curtir */}
                    <button
                      onClick={handleToggleLike}
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                        liked
                          ? 'bg-rose-50 border-rose-200 text-rose-600'
                          : 'bg-white border-brand-gray text-slate-600 hover:bg-slate-100'
                      }`}
                      title={!currentUser ? 'Faça login para curtir' : 'Curtir publicação'}
                    >
                      <i
                        className={`bx ${liked ? 'bxs-heart text-rose-500' : 'bx-heart'} text-sm`}
                      ></i>
                      <span>{likeCount}</span>
                    </button>

                    {/* Salvar */}
                    <button
                      onClick={handleToggleSave}
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                        saved
                          ? 'bg-blue-50 border-blue-200 text-brand-blue'
                          : 'bg-white border-brand-gray text-slate-600 hover:bg-slate-100'
                      }`}
                      title={!currentUser ? 'Faça login para salvar' : 'Salvar pertence'}
                    >
                      <i
                        className={`bx ${saved ? 'bxs-bookmark text-brand-blue' : 'bx-bookmark'} text-sm`}
                      ></i>
                      <span className="hidden sm:inline">Salvar</span>
                    </button>
                  </>
                )}
              </div>

              {/* Botões de Ação Principal */}
              <div className="flex items-center gap-1.5">
                {item.status === 'RETURNED' ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-brand-blue bg-brand-blueLight border border-brand-blue/30">
                    <i className="bx bx-check-double text-base"></i>
                    {isLost ? 'Pertence Recuperado' : 'Pertence Devolvido'}
                  </span>
                ) : (
                  <>
                    {!isLost && !isAuthor && !isStaffOrAdmin && onOpenClaimModal && (
                      item.myClaimStatus === 'PENDING' ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200">
                          <i className="bx bx-time-five text-sm"></i>
                          Solicitação enviada
                        </span>
                      ) : item.myClaimStatus === 'APPROVED' ? (
                        <span
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-brand-blue bg-brand-blueLight border border-brand-blue/30"
                          title="Confira seu código PIN no sininho de notificações"
                        >
                          <i className="bx bx-key text-sm"></i>
                          Aprovada (ver PIN)
                        </span>
                      ) : item.myClaimStatus === 'REJECTED' ? (
                        <span
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-red-700 bg-red-50 border border-red-200"
                          title="Sua reivindicação foi recusada. Caso o item seja realmente seu, procure a portaria ou um responsável pelo sistema."
                        >
                          <i className="bx bx-x-circle text-sm"></i>
                          Reivindicação recusada
                        </span>
                      ) : item.hasApprovedClaim ? (
                        <span
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 bg-slate-100 border border-slate-200"
                          title="Este item já teve uma reivindicação aprovada e está aguardando retirada."
                        >
                          <i className="bx bx-lock-alt text-sm"></i>
                          Aguardando retirada
                        </span>
                      ) : (
                        <Button
                          variant="primary"
                          size="sm"
                          leftIcon="bx-check-shield"
                          onClick={() => {
                            if (!currentUser) {
                              if (typeof window !== 'undefined') {
                                window.location.href = '/login?redirect=/';
                              }
                              return;
                            }
                            onOpenClaimModal(item);
                          }}
                        >
                          É meu!
                        </Button>
                      )
                    )}

                    {!isLost && canValidatePin && onOpenPinModal && (
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon="bx-key"
                        onClick={() => {
                          if (!currentUser) {
                            if (typeof window !== 'undefined') {
                              window.location.href = '/login?redirect=/';
                            }
                            return;
                          }
                          onOpenPinModal(item);
                        }}
                        className="bg-purple-50 text-purple-800 border-purple-200 hover:bg-purple-100 font-bold"
                      >
                        Validar PIN
                      </Button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Input de Comentário ou Banner para Visitante */}
            {currentUser ? (
              <form onSubmit={handleAddComment} className="flex items-center gap-2 pt-0.5">
                <input
                  ref={commentInputRef}
                  type="text"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Deixe um comentário com pistas..."
                  className="flex-1 px-3 py-1.5 bg-white border border-brand-gray rounded-xl text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-blue focus:border-transparent transition-all"
                  disabled={submittingComment}
                  maxLength={500}
                />
                <Button
                  type="submit"
                  variant="secondary"
                  size="sm"
                  isLoading={submittingComment}
                  disabled={!newComment.trim() || submittingComment}
                  className="shrink-0 font-bold"
                >
                  Publicar
                </Button>
              </form>
            ) : (
              <div className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <i className="bx bx-lock-alt text-brand-blue text-base"></i>
                  <span>Faça login para curtir, salvar ou adicionar comentários.</span>
                </div>
                <a
                  href="/login?redirect=/"
                  className="px-3 py-1.5 bg-brand-blue text-white rounded-lg font-bold text-xs hover:bg-brand-dark transition-colors inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <i className="bx bx-log-in text-sm"></i>
                  <span>Entrar</span>
                </a>
              </div>
            )}
          </div>
        </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
