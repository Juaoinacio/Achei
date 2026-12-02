'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { Item, UserSummary } from '../../types';
import { toggleItemLike, toggleItemSave, getCurrentUser } from '../../services/api';
import { Button, Badge, Card, Avatar } from '../ui';

interface ItemCardProps {
  item: Item;
  onOpenClaimModal: (item: Item) => void;
  onOpenHintModal: (item: Item) => void;
  onOpenPinModal: (item: Item) => void;
  onOpenEditModal?: (item: Item) => void;
  onOpenDetailModal?: (item: Item, autoFocusComment?: boolean) => void;
  onSocialUpdated?: (itemId: string, patch: { isLiked?: boolean; isSaved?: boolean; likesCount?: number }) => void;
}

export const ItemCard: React.FC<ItemCardProps> = ({
  item,
  onOpenClaimModal,
  onOpenHintModal,
  onOpenPinModal,
  onOpenEditModal,
  onOpenDetailModal,
  onSocialUpdated,
}) => {
  const [currentUser, setCurrentUser] = useState<UserSummary | null>(null);

  useEffect(() => {
    setCurrentUser(getCurrentUser());
  }, []);
  const isAuthor = currentUser && item && currentUser.id === item.authorId;
  const isStaffOrAdmin = currentUser?.role === 'STAFF_PORTARIA' || currentUser?.role === 'ADMIN';
  const canManageClaims = Boolean(
    item.isUnderStaffCustody ? isStaffOrAdmin : isAuthor || isStaffOrAdmin
  );
  const canEditItem = Boolean(
    item.status !== 'RETURNED' &&
      (item.isUnderStaffCustody ? isStaffOrAdmin : isAuthor || currentUser?.role === 'ADMIN')
  );
  const canValidatePin = Boolean(canManageClaims && item.activeClaimStatus === 'APPROVED');
  const claimsCount = item._count?.claims ?? 0;
  const [liked, setLiked] = useState(item.isLiked ?? false);
  const [likeCount, setLikeCount] = useState(item._count?.likes ?? 0);
  const [saved, setSaved] = useState(item.isSaved ?? false);
  const [loadingLike, setLoadingLike] = useState(false);
  const [loadingSave, setLoadingSave] = useState(false);

  const likedRef = useRef(liked);
  const likeCountRef = useRef(likeCount);
  const savedRef = useRef(saved);

  // Mantém curtida e salvamento sincronizados quando as props do item mudam (ex: atualizado pelo modal)
  useEffect(() => {
    const nextLiked = item.isLiked ?? false;
    const nextLikes = item._count?.likes ?? 0;
    const nextSaved = item.isSaved ?? false;
    likedRef.current = nextLiked;
    likeCountRef.current = nextLikes;
    savedRef.current = nextSaved;
    setLiked(nextLiked);
    setLikeCount(nextLikes);
    setSaved(nextSaved);
  }, [item.isLiked, item._count?.likes, item.isSaved]);

  function getSyncedItem(): Item {
    return {
      ...item,
      isLiked: likedRef.current,
      isSaved: savedRef.current,
      _count: {
        hints: item._count?.hints ?? 0,
        claims: item._count?.claims ?? 0,
        likes: likeCountRef.current,
      },
    };
  }

  async function handleToggleLike(e: React.MouseEvent) {
    e.stopPropagation();
    if (loadingLike || isAuthor) return;
    if (!currentUser) {
      if (typeof window !== 'undefined') {
        window.location.href = '/login?redirect=/';
      }
      return;
    }
    setLoadingLike(true);
    const prevLiked = likedRef.current;
    const prevCount = likeCountRef.current;
    const nextLiked = !prevLiked;
    const nextCount = nextLiked ? prevCount + 1 : Math.max(0, prevCount - 1);
    likedRef.current = nextLiked;
    likeCountRef.current = nextCount;
    setLiked(nextLiked);
    setLikeCount(nextCount);
    onSocialUpdated?.(item.id, { isLiked: nextLiked, likesCount: nextCount });

    try {
      const res = await toggleItemLike(item.id);
      likedRef.current = res.liked;
      likeCountRef.current = res.totalLikes;
      setLiked(res.liked);
      setLikeCount(res.totalLikes);
      onSocialUpdated?.(item.id, { isLiked: res.liked, likesCount: res.totalLikes });
    } catch {
      // Revert on failure
      likedRef.current = prevLiked;
      likeCountRef.current = prevCount;
      setLiked(prevLiked);
      setLikeCount(prevCount);
      onSocialUpdated?.(item.id, { isLiked: prevLiked, likesCount: prevCount });
    } finally {
      setLoadingLike(false);
    }
  }

  async function handleToggleSave(e: React.MouseEvent) {
    e.stopPropagation();
    if (loadingSave || isAuthor) return;
    if (!currentUser) {
      if (typeof window !== 'undefined') {
        window.location.href = '/login?redirect=/';
      }
      return;
    }
    setLoadingSave(true);
    const prevSaved = savedRef.current;
    const nextSaved = !prevSaved;
    savedRef.current = nextSaved;
    setSaved(nextSaved);
    onSocialUpdated?.(item.id, { isSaved: nextSaved });

    try {
      const res = await toggleItemSave(item.id);
      savedRef.current = res.saved;
      setSaved(res.saved);
      onSocialUpdated?.(item.id, { isSaved: res.saved });
    } catch {
      // Revert on failure
      savedRef.current = prevSaved;
      setSaved(prevSaved);
      onSocialUpdated?.(item.id, { isSaved: prevSaved });
    } finally {
      setLoadingSave(false);
    }
  }

  const isLost = item.type === 'LOST';
  const photoSrc = item.thumbnailUrl || item.imageUrl || item.photoUrl;

  const isMobileViewport = () =>
    typeof window !== 'undefined' && window.innerWidth < 1024;

  const handleCardClick = () => {
    // No celular (< 1024px), não abre o modal completo de detalhes ao tocar no card
    if (isMobileViewport()) return;
    if (onOpenDetailModal) {
      onOpenDetailModal(getSyncedItem());
    } else {
      onOpenHintModal(getSyncedItem());
    }
  };

  return (
    <Card hoverable className="space-y-3.5 transition-all duration-150 hover:-translate-y-0.5 hover:border-brand-blue/30 focus-within:ring-2 focus-within:ring-brand-blue/30">
      {/* Bloco Completo do Pertence - Abre Modal de Detalhes no Desktop */}
      <div
        role="button"
        tabIndex={0}
        onClick={handleCardClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleCardClick();
          }
        }}
        className="block space-y-3.5 group lg:cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue rounded-xl p-0.5"
        aria-label={`Ver detalhes do pertence: ${item.title}`}
      >
        {/* Cabeçalho do Card: Autor e Badges */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Avatar
              src={item.author?.avatarUrl}
              name={item.author?.name || 'Estudante'}
              size="md"
            />
            <div>
              <h4 className="font-bold text-xs sm:text-sm text-brand-dark leading-tight group-hover:text-brand-blue transition-colors">
                {item.author?.name || 'Estudante'}
              </h4>
              <p className="text-[11px] text-slate-500">
                {item.author?.academicCourse || 'Unochapecó'}
              </p>
            </div>
          </div>

          {/* Badges de Tipo & Custódia + Ação de Editar do Autor */}
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            {canEditItem && onOpenEditModal && (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onOpenEditModal(item);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    onOpenEditModal(item);
                  }
                }}
                className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-bold text-brand-blue hover:text-blue-800 bg-blue-50 hover:bg-blue-100/80 border border-blue-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
                title="Editar ou cancelar sua publicação"
              >
                <i className="bx bx-edit text-sm"></i>
                <span className="hidden sm:inline">Editar</span>
              </span>
            )}

            {/* Badges tipográficas puras em caixa alta, sem ícones internos */}
            {item.status === 'RETURNED' ? (
              <Badge variant="returned">
                {isLost ? 'RECUPERADO' : 'DEVOLVIDO'}
              </Badge>
            ) : isLost ? (
              <Badge variant="lost">
                PERDIDO
              </Badge>
            ) : (
              <Badge variant="found">
                ACHADO
              </Badge>
            )}

            {item.isUnderStaffCustody && (
              <Badge variant="portaria">
                PORTARIA
              </Badge>
            )}

            {item.hasReward && (
              <Badge variant="reward">
                RECOMPENSA
              </Badge>
            )}
          </div>
        </div>

        {/* Foto do Pertence (se houver) com Zoom 1.025x */}
        {photoSrc && (
          <div className="rounded-xl overflow-hidden bg-slate-100 max-h-72 border border-brand-gray">
            <img
              src={photoSrc}
              alt={item.title}
              className="w-full h-56 sm:h-64 object-cover group-hover:scale-[1.025] transition-transform duration-200 transform-gpu"
            />
          </div>
        )}

        {/* Título & Descrição */}
        <div className="space-y-1">
          <h3 className="font-extrabold text-sm sm:text-base text-brand-dark leading-snug group-hover:text-brand-blue transition-colors">
            {item.title}
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-3">
            {item.description}
          </p>
        </div>

        {/* Localização & Categoria */}
        <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 pt-1">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 text-brand-dark font-medium border border-brand-gray group-hover:bg-slate-100 transition-colors min-h-[36px] sm:min-h-0">
            <i className="bx bx-buildings text-brand-blue"></i>
            <strong>{item.block?.name || 'Campus Chapecó'}</strong>
            {item.specificLocation && <span className="text-slate-400">• {item.specificLocation}</span>}
          </span>

          {item.category && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 text-slate-600 border border-brand-gray group-hover:bg-slate-100 transition-colors min-h-[36px] sm:min-h-0">
              <i className={`bx ${item.category.iconName || 'bx-tag'} text-brand-lilac`}></i>
              {item.category.name}
            </span>
          )}
        </div>
      </div>

      {/* Ações de Rodapé: Curtir, Salvar, Pista e Reivindicação */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-brand-gray text-xs flex-wrap">
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Se for o autor ou admin/portaria, exibe apenas contador informativo das curtidas */}
          {isAuthor || isStaffOrAdmin ? (
            <span
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-50 border border-brand-gray text-slate-600"
              title="Curtidas recebidas da comunidade"
            >
              <i className={`bx ${likeCount > 0 ? 'bxs-heart text-rose-500' : 'bx-heart text-slate-400'} text-base sm:text-lg`}></i>
              <span className="text-xs sm:text-sm font-bold">{likeCount}</span>
            </span>
          ) : (
            <>
              {/* Botão Curtir com Heart Pop Spring [1, 1.3, 0.95, 1] */}
              <button
                onClick={handleToggleLike}
                disabled={loadingLike}
                className={`flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue disabled:opacity-50 ${
                  liked
                    ? 'bg-rose-50 border-rose-200 text-rose-600 font-bold'
                    : 'bg-slate-50 border-brand-gray text-slate-600 hover:bg-slate-100'
                }`}
                title={!currentUser ? 'Faça login para curtir' : 'Curtir publicação'}
                aria-label={liked ? 'Descurtir publicação' : 'Curtir publicação'}
              >
                <motion.i
                  animate={{ scale: liked ? [1, 1.3, 0.95, 1] : 1 }}
                  transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
                  className={`bx ${liked ? 'bxs-heart text-rose-500' : 'bx-heart'} text-base sm:text-lg`}
                />
                <span className="text-xs sm:text-sm font-bold">{likeCount}</span>
              </button>

              {/* Botão Salvar com preenchimento suave e atualização otimista */}
              <button
                onClick={handleToggleSave}
                disabled={loadingSave}
                className={`flex items-center justify-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg border transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue disabled:opacity-50 ${
                  saved
                    ? 'bg-blue-50 border-blue-200 text-brand-blue font-bold shadow-xs'
                    : 'bg-slate-50 border-brand-gray text-slate-600 hover:bg-slate-100'
                }`}
                title={!currentUser ? 'Faça login para salvar' : 'Salvar pertence'}
                aria-label={saved ? 'Remover dos salvos' : 'Salvar pertence'}
              >
                <i className={`bx ${saved ? 'bxs-bookmark text-brand-blue' : 'bx-bookmark'} text-base sm:text-lg transition-transform duration-150`}></i>
              </button>
            </>
          )}

          {/* Botão Comentários (abre modal só de comentários no celular e modal completo no desktop) */}
          <button
            onClick={() => {
              if (isMobileViewport() || !onOpenDetailModal) {
                onOpenHintModal(getSyncedItem());
              } else {
                onOpenDetailModal(getSyncedItem(), false);
              }
            }}
            className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-brand-gray text-slate-600 font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
            title="Ver item e comentários"
            aria-label={`Comentários (${item._count?.hints ?? 0})`}
          >
            <i className="bx bx-message-rounded-dots text-brand-blue text-base sm:text-lg"></i>
            <span className="text-xs sm:text-sm font-bold">{item._count?.hints ?? 0}</span>
          </button>
        </div>

        {/* Ação Principal: Reivindicar ou Informar Avistamento (Zero Verde) */}
        <div>
          {item.status === 'RETURNED' ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold text-brand-blue bg-brand-blueLight border border-brand-blue/30 min-h-[44px] sm:min-h-0">
              <i className="bx bx-check-double text-base"></i>
              <span>{isLost ? 'Resolvido' : 'Devolvido'}</span>
            </span>
          ) : isLost ? (
            !isAuthor && !isStaffOrAdmin ? (
              <Button
                variant="secondary"
                size="sm"
                leftIcon="bx-message-square-dots"
                onClick={() => {
                  if (!currentUser) {
                    if (typeof window !== 'undefined') {
                      window.location.href = '/login?redirect=/';
                    }
                    return;
                  }
                  if (isMobileViewport() || !onOpenDetailModal) {
                    onOpenHintModal(getSyncedItem());
                  } else {
                    onOpenDetailModal(getSyncedItem(), true);
                  }
                }}
              >
                Vi esse item!
              </Button>
            ) : null
          ) : (
            <div className="flex items-center gap-1.5">
              {!isAuthor && !isStaffOrAdmin && (
                item.myClaimStatus === 'PENDING' ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 min-h-[44px] sm:min-h-0">
                    <i className="bx bx-time-five text-sm"></i>
                    <span>Solicitação enviada</span>
                  </span>
                ) : item.myClaimStatus === 'APPROVED' ? (
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold text-brand-blue bg-brand-blueLight border border-brand-blue/30 min-h-[44px] sm:min-h-0"
                    title="Confira seu código PIN no sininho de notificações para retirar o item"
                  >
                    <i className="bx bx-key text-sm"></i>
                    <span>Aprovada (ver PIN)</span>
                  </span>
                ) : item.myClaimStatus === 'REJECTED' ? (
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold text-red-700 bg-red-50 border border-red-200 min-h-[44px] sm:min-h-0"
                    title="Sua solicitação foi recusada. Caso o item seja realmente seu, procure a portaria ou um responsável pelo sistema."
                  >
                    <i className="bx bx-x-circle text-sm"></i>
                    <span>Recusada</span>
                  </span>
                ) : item.hasApprovedClaim ? (
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold text-slate-600 bg-slate-100 border border-slate-200 min-h-[44px] sm:min-h-0"
                    title="Este item já teve uma reivindicação aprovada e está aguardando retirada."
                  >
                    <i className="bx bx-lock-alt text-sm"></i>
                    <span>Aguardando retirada</span>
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

              {canManageClaims && claimsCount > 0 && onOpenDetailModal && (
                item.activeClaimStatus === 'APPROVED' || item.hasApprovedClaim ? (
                  <button
                    onClick={() => onOpenDetailModal(getSyncedItem(), false)}
                    className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg bg-brand-blueLight hover:bg-blue-100 text-brand-blue border border-brand-blue/30 font-bold text-[11px] sm:text-xs whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
                    title="Reivindicação aprovada — clique para ver detalhes e prazo de retirada"
                  >
                    <i className="bx bx-check-circle text-sm shrink-0"></i>
                    <span>Aguardando retirada</span>
                  </button>
                ) : (
                  <button
                    onClick={() => onOpenDetailModal(getSyncedItem(), false)}
                    className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg bg-brand-blueLight hover:bg-blue-100 text-brand-blue border border-brand-blue/30 font-bold text-[11px] sm:text-xs whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
                    title="Ver reivindicações recebidas"
                  >
                    <i className="bx bx-user-check text-sm shrink-0"></i>
                    <span>Reivindicações</span>
                    <span className="px-1.5 py-0.5 rounded-full bg-brand-blue text-white text-[10px] leading-none font-bold">
                      {claimsCount}
                    </span>
                  </button>
                )
              )}

              {canValidatePin && (
                <button
                  onClick={() => {
                    if (!currentUser) {
                      if (typeof window !== 'undefined') {
                        window.location.href = '/login?redirect=/';
                      }
                      return;
                    }
                    onOpenPinModal(item);
                  }}
                  className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 font-bold text-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue flex items-center justify-center shrink-0"
                  title="Validar PIN de entrega"
                  aria-label="Validar PIN de entrega"
                >
                  <i className="bx bx-key text-sm"></i>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
};
