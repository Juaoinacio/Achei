import { ClaimStatus, NotificationType } from '@prisma/client';
import { prisma } from '../config/prisma';
import { notifyAdminsAndStaff } from './notification.util';

/**
 * Soma N dias úteis (ignorando sábados e domingos) a partir de uma data.
 */
export function addBusinessDays(startDate: Date, businessDays: number): Date {
  const result = new Date(startDate.getTime());
  let added = 0;

  while (added < businessDays) {
    result.setDate(result.getDate() + 1);
    const dayOfWeek = result.getDay(); // 0 = Domingo, 6 = Sábado
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      added++;
    }
  }

  return result;
}

/**
 * Invalida automaticamente reivindicações APPROVED cujo PIN já expirou
 * (após 3 dias úteis sem retirada), marcando o PIN como usado e a claim como REJECTED
 * para que o registro não seja apagado e as demais reivindicações pendentes voltem à fila.
 */
export async function expireStaleApprovedClaims(itemId?: string): Promise<number> {
  const now = new Date();

  const expiredClaims = await prisma.claim.findMany({
    where: {
      ...(itemId ? { itemId } : {}),
      status: ClaimStatus.APPROVED,
      handoffPin: {
        isUsed: false,
        expiresAt: { lt: now },
      },
    },
    include: {
      item: {
        select: { id: true, title: true, authorId: true, isUnderStaffCustody: true },
      },
      handoffPin: {
        select: { id: true },
      },
    },
  });

  if (expiredClaims.length === 0) return 0;

  for (const claim of expiredClaims) {
    await prisma.$transaction(async (tx) => {
      if (claim.handoffPin) {
        await tx.handoffPin.update({
          where: { id: claim.handoffPin.id },
          data: { isUsed: true },
        });
      }

      await tx.claim.update({
        where: { id: claim.id },
        data: { status: ClaimStatus.REJECTED },
      });
    });

    // Notifica o solicitante que perdeu o prazo
    await prisma.notification.create({
      data: {
        userId: claim.claimantId,
        type: NotificationType.CLAIM_REQUEST,
        title: 'Prazo de retirada expirado',
        message: `O prazo de 3 dias úteis para retirar o item "${claim.item.title}" expirou e seu PIN foi invalidado.`,
        referenceId: claim.item.id,
      },
    });

    // Notifica o responsável (autor ou portaria/admin) que a fila foi reaberta
    if (!claim.item.isUnderStaffCustody) {
      await prisma.notification.create({
        data: {
          userId: claim.item.authorId,
          type: NotificationType.CLAIM_REQUEST,
          title: 'Retirada expirada — fila reaberta',
          message: `O solicitante não retirou o item "${claim.item.title}" em 3 dias úteis. O PIN foi invalidado e as outras reivindicações voltaram a ficar disponíveis.`,
          referenceId: claim.item.id,
        },
      });
    }

    await notifyAdminsAndStaff({
      type: NotificationType.CLAIM_REQUEST,
      title: 'Retirada expirada — fila reaberta',
      message: `O prazo de 3 dias úteis para retirada do item "${claim.item.title}" expirou. O PIN foi invalidado e a fila de reivindicações foi reaberta.`,
      referenceId: claim.item.id,
      excludeUserIds: [claim.claimantId, ...(claim.item.isUnderStaffCustody ? [] : [claim.item.authorId])],
    });
  }

  return expiredClaims.length;
}
