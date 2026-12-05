import { Request, Response } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { AppError } from '../middlewares/error.middleware';
import { ClaimStatus, NotificationType, ItemStatus } from '@prisma/client';
import { gamificationService } from '../services/gamification.service';
import { notifyAdminsAndStaff } from '../utils/notification.util';
import { addBusinessDays, expireStaleApprovedClaims } from '../utils/claimExpiration.util';

export function generateSecurePin(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export async function hashPin(pin: string): Promise<string> {
  return await bcrypt.hash(pin, 10);
}

export async function verifyPin(rawPin: string, hashedOrPlainPin: string): Promise<boolean> {
  if (!rawPin || !hashedOrPlainPin) return false;
  // Retrocompatibilidade se existir PIN plano no banco
  if (hashedOrPlainPin.length === 6 && /^\d{6}$/.test(hashedOrPlainPin)) {
    const rawBuf = Buffer.from(rawPin);
    const storedBuf = Buffer.from(hashedOrPlainPin);
    if (rawBuf.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(rawBuf, storedBuf);
  }
  return await bcrypt.compare(rawPin, hashedOrPlainPin);
}

const createClaimSchema = z.object({
  secretDetails: z.string().min(5, 'Informe detalhes confidenciais para comprovar posse (ex: marcas, papel de parede, chaveiro).'),
});

const reviewClaimSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED'] as const),
});

const confirmDeliverySchema = z.object({
  code: z.string().length(6, 'O código PIN de confirmação deve ter exatamente 6 dígitos.'),
});

export class ClaimController {
  async createClaim(req: Request, res: Response): Promise<void> {
    const itemId = req.params.itemId as string;
    const userId = req.user!.id;
    const userRole = req.user!.role;
    const { secretDetails } = createClaimSchema.parse(req.body);

    if (userRole === 'ADMIN' || userRole === 'STAFF_PORTARIA') {
      throw new AppError('Contas administrativas ou de portaria não podem reivindicar itens como proprietários.', 403);
    }

    const item = await prisma.item.findUnique({
      where: { id: itemId },
    });

    if (!item) {
      throw new AppError('Item não encontrado.', 404);
    }

    if (item.authorId === userId) {
      throw new AppError('Você não pode solicitar a retirada do seu próprio item cadastrado.', 400);
    }

    if (item.status === 'RETURNED' || item.status === 'CANCELLED') {
      throw new AppError('Este item já foi finalizado ou devolvido.', 400);
    }

    // Expira automaticamente aprovações cujo prazo de 3 dias úteis já passou
    await expireStaleApprovedClaims(itemId);

    const alreadyApprovedClaim = await prisma.claim.findFirst({
      where: {
        itemId,
        status: ClaimStatus.APPROVED,
      },
      select: { id: true },
    });

    if (alreadyApprovedClaim) {
      throw new AppError(
        'Este item já possui uma reivindicação aprovada e está aguardando retirada.',
        409,
        'ITEM_ALREADY_CLAIMED'
      );
    }

    const existingClaim = await prisma.claim.findFirst({
      where: {
        itemId,
        claimantId: userId,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (existingClaim) {
      if (existingClaim.status === 'REJECTED') {
        throw new AppError(
          'Sua reivindicação anterior para este item foi recusada. Caso o pertence seja realmente seu, procure a portaria ou um responsável pelo sistema.',
          409,
          'CLAIM_REJECTED'
        );
      }
      throw new AppError('Você já enviou uma solicitação de reivindicação para este item.', 409, 'DUPLICATE_CLAIM');
    }

    const claim = await prisma.claim.create({
      data: {
        itemId,
        claimantId: userId,
        secretDetails: secretDetails.trim(),
        status: ClaimStatus.PENDING,
      },
      include: {
        item: {
          select: { title: true, authorId: true },
        },
      },
    });

    // Notify item author
    await prisma.notification.create({
      data: {
        userId: item.authorId,
        type: NotificationType.CLAIM_REQUEST,
        title: 'Nova solicitação de recuperação!',
        message: `Um usuário solicitou a posse do item "${item.title}". Revise os detalhes comprovatórios.`,
        referenceId: claim.id,
      },
    });

    // Notify ADMIN / STAFF_PORTARIA
    await notifyAdminsAndStaff({
      type: NotificationType.CLAIM_REQUEST,
      title: 'Nova reivindicação registrada',
      message: `Um usuário reivindicou o item "${item.title}"${item.isUnderStaffCustody ? ' (sob custódia da Portaria)' : ''}.`,
      referenceId: claim.id,
      excludeUserIds: [item.authorId, userId],
    });

    res.status(201).json({
      message: 'Solicitação de retirada enviada com sucesso! Aguarde a análise dos detalhes.',
      claim,
    });
  }

  async listByItem(req: Request, res: Response): Promise<void> {
    const itemId = req.params.itemId as string;
    const userId = req.user!.id;
    const userRole = req.user!.role;

    const item = await prisma.item.findUnique({ where: { id: itemId } });

    if (!item) {
      throw new AppError('Item não encontrado.', 404);
    }

    const isStaffOrAdmin = userRole === 'ADMIN' || userRole === 'STAFF_PORTARIA';
    if (item.isUnderStaffCustody) {
      if (!isStaffOrAdmin) {
        throw new AppError('Este item está sob guarda da Portaria. Apenas a portaria ou administradores podem gerenciar reivindicações.', 403);
      }
    } else if (item.authorId !== userId && !isStaffOrAdmin) {
      throw new AppError('Apenas o autor do post ou a portaria pode ver todas as reivindicações.', 403);
    }

    // Expira automaticamente aprovações cujo prazo de 3 dias úteis já passou
    await expireStaleApprovedClaims(itemId);

    // SEC-03 & SEC-06: Remoção de 'code' e 'securityCode' da projeção para evitar vazamento
    const claims = await prisma.claim.findMany({
      where: { itemId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        itemId: true,
        claimantId: true,
        status: true,
        secretDetails: true,
        confirmedAt: true,
        createdAt: true,
        updatedAt: true,
        claimant: {
          select: {
            id: true,
            name: true,
            ...(isStaffOrAdmin ? { email: true } : {}),
            academicCourse: true,
            avatarUrl: true,
          },
        },
        handoffPin: {
          select: {
            id: true,
            expiresAt: true,
            isUsed: true,
            attempts: true,
            maxAttempts: true,
          },
        },
      },
    });

    res.json(claims);
  }

  async getById(req: Request, res: Response): Promise<void> {
    const id = req.params.id as string;
    const userId = req.user!.id;
    const userRole = req.user!.role;
    const isStaffOrAdmin = userRole === 'ADMIN' || userRole === 'STAFF_PORTARIA';

    // SEC-03 & SEC-06: Projeção segura sem 'code' ou 'securityCode'
    const claim = await prisma.claim.findUnique({
      where: { id },
      select: {
        id: true,
        itemId: true,
        claimantId: true,
        status: true,
        secretDetails: true,
        confirmedAt: true,
        createdAt: true,
        updatedAt: true,
        item: {
          include: {
            category: true,
            block: true,
            author: { select: { id: true, name: true } },
          },
        },
        claimant: {
          select: {
            id: true,
            name: true,
            ...(isStaffOrAdmin ? { email: true } : {}),
            academicCourse: true,
            avatarUrl: true,
          },
        },
        handoffPin: {
          select: {
            id: true,
            expiresAt: true,
            isUsed: true,
            attempts: true,
            maxAttempts: true,
          },
        },
      },
    });

    if (!claim) {
      throw new AppError('Solicitação não encontrada.', 404);
    }

    const isClaimant = claim.claimantId === userId;
    const isItemAuthor = claim.item.authorId === userId;
    const isPrivileged = userRole === 'ADMIN' || userRole === 'STAFF_PORTARIA';

    if (!isClaimant && !isItemAuthor && !isPrivileged) {
      throw new AppError('Acesso negado para visualizar esta solicitação.', 403);
    }

    res.json(claim);
  }

  async reviewClaim(req: Request, res: Response): Promise<void> {
    const id = req.params.id as string;
    const userId = req.user!.id;
    const userRole = req.user!.role;
    const { status } = reviewClaimSchema.parse(req.body);

    const claim = await prisma.claim.findUnique({
      where: { id },
      include: { item: true, handoffPin: true },
    });

    if (!claim) {
      throw new AppError('Solicitação não encontrada.', 404);
    }

    const isStaffOrAdmin = userRole === 'ADMIN' || userRole === 'STAFF_PORTARIA';
    if (claim.item.isUnderStaffCustody) {
      if (!isStaffOrAdmin) {
        throw new AppError('Este item foi entregue na Portaria. Apenas a portaria ou administradores podem aprovar ou rejeitar reivindicações.', 403);
      }
    } else if (claim.item.authorId !== userId && !isStaffOrAdmin) {
      throw new AppError('Apenas o autor do item ou a portaria pode aprovar ou rejeitar reivindicações.', 403);
    }

    if (claim.status === 'CONFIRMED') {
      throw new AppError('Esta solicitação já foi concluída e confirmada.', 400);
    }

    // Expira automaticamente aprovações cujo prazo de 3 dias úteis já passou
    await expireStaleApprovedClaims(claim.itemId);

    if (status === 'APPROVED') {
      // SEC-03: Geração com crypto.randomInt seguro
      const generatedPinCode = generateSecurePin();
      const hashedPin = await hashPin(generatedPinCode);

      // Válido por 3 dias úteis (ignorando sábados e domingos)
      const expiresAt = addBusinessDays(new Date(), 3);

      await prisma.$transaction(async (tx) => {
        // Garante atomicamente que nunca exista mais de 1 PIN ativo por item
        const anotherApprovedClaim = await tx.claim.findFirst({
          where: {
            itemId: claim.itemId,
            status: ClaimStatus.APPROVED,
            id: { not: claim.id },
          },
          select: { id: true },
        });

        if (anotherApprovedClaim) {
          throw new AppError(
            'Já existe uma reivindicação aprovada com PIN ativo aguardando retirada para este item (prazo de 3 dias úteis).',
            409,
            'ACTIVE_PIN_EXISTS'
          );
        }

        if (claim.handoffPin) {
          await tx.handoffPin.update({
            where: { claimId: claim.id },
            data: {
              code: hashedPin,
              expiresAt,
              attempts: 0,
              isUsed: false,
            },
          });
        } else {
          await tx.handoffPin.create({
            data: {
              claimId: claim.id,
              code: hashedPin,
              expiresAt,
              attempts: 0,
              maxAttempts: 3,
              isUsed: false,
            },
          });
        }

        // Atualiza status da claim sem persistir o PIN em texto claro
        await tx.claim.update({
          where: { id },
          data: {
            status: ClaimStatus.APPROVED,
            securityCode: null,
          },
        });

        // Notifica exclusivamente o solicitante (claimant) com o PIN
        await tx.notification.create({
          data: {
            userId: claim.claimantId,
            type: NotificationType.CLAIM_REQUEST,
            title: 'Sua solicitação de retirada foi aprovada! 🔐',
            message: `Sua posse do item "${claim.item.title}" foi aprovada! Use o código PIN ${generatedPinCode} para retirar seu pertence em até 3 dias úteis (exceto sábados e domingos). Guarde este código com segurança.`,
            referenceId: claim.itemId,
          },
        });
      });
    } else {
      // REJECTED
      await prisma.claim.update({
        where: { id },
        data: {
          status: ClaimStatus.REJECTED,
          securityCode: null,
        },
      });

      await prisma.notification.create({
        data: {
          userId: claim.claimantId,
          type: NotificationType.CLAIM_REQUEST,
          title: 'Solicitação de retirada recusada',
          message: `Os detalhes informados para o item "${claim.item.title}" não foram validados pelo responsável.`,
          referenceId: claim.itemId,
        },
      });

      // Notify ADMIN / STAFF_PORTARIA sobre recusa (para eventual contestação)
      await notifyAdminsAndStaff({
        type: NotificationType.CLAIM_REQUEST,
        title: 'Reivindicação recusada',
        message: `Uma solicitação para o item "${claim.item.title}" foi recusada. Disponível para acompanhamento caso haja contestação.`,
        referenceId: claim.itemId,
        excludeUserIds: [userId, claim.claimantId],
      });
    }

    const updatedClaim = await prisma.claim.findUnique({
      where: { id },
      select: {
        id: true,
        itemId: true,
        claimantId: true,
        status: true,
        secretDetails: true,
        confirmedAt: true,
        createdAt: true,
        updatedAt: true,
        handoffPin: {
          select: {
            id: true,
            expiresAt: true,
            isUsed: true,
            attempts: true,
            maxAttempts: true,
          },
        },
      },
    });

    res.json({
      message: status === 'APPROVED' ? 'Solicitação aprovada! O PIN de 6 dígitos foi enviado exclusivamente ao solicitante.' : 'Solicitação rejeitada.',
      claim: updatedClaim,
    });
  }

  async confirmDelivery(req: Request, res: Response): Promise<void> {
    const id = req.params.id as string;
    const userId = req.user!.id;
    const userRole = req.user!.role;
    const { code } = confirmDeliverySchema.parse(req.body);

    const claim = await prisma.claim.findUnique({
      where: { id },
      include: {
        item: true,
        handoffPin: true,
      },
    });

    if (!claim) {
      throw new AppError('Solicitação não encontrada.', 404);
    }

    const isStaffOrAdmin = userRole === 'ADMIN' || userRole === 'STAFF_PORTARIA';
    if (claim.item.isUnderStaffCustody) {
      if (!isStaffOrAdmin) {
        throw new AppError('Este item está sob guarda da Portaria. Apenas a portaria ou administradores podem validar o PIN de retirada.', 403);
      }
    } else if (claim.item.authorId !== userId && !isStaffOrAdmin) {
      throw new AppError('Apenas o autor do item ou a portaria pode validar a entrega física por PIN.', 403);
    }

    if (claim.status === 'CONFIRMED') {
      throw new AppError('Esta entrega já foi confirmada anteriormente.', 400);
    }

    if (!claim.handoffPin) {
      throw new AppError('Nenhum código PIN foi gerado para esta solicitação.', 400, 'INVALID_PIN');
    }

    if (claim.handoffPin.isUsed) {
      throw new AppError('Este código PIN de entrega já foi utilizado.', 400, 'INVALID_PIN');
    }

    if (claim.handoffPin.expiresAt < new Date()) {
      await expireStaleApprovedClaims(claim.itemId);
      throw new AppError('O prazo de 3 dias úteis para retirada expirou e este código PIN foi invalidado.', 400, 'EXPIRED_PIN');
    }

    if (claim.handoffPin.attempts >= claim.handoffPin.maxAttempts) {
      throw new AppError('Número máximo de tentativas incorretas excedido para este PIN.', 400, 'PIN_ATTEMPTS_EXCEEDED');
    }

    // Validação segura com verificação de hash do PIN
    const isPinValid = await verifyPin(code.trim(), claim.handoffPin.code);

    if (!isPinValid) {
      await prisma.handoffPin.update({
        where: { id: claim.handoffPin.id },
        data: { attempts: { increment: 1 } },
      });

      const remainingAttempts = claim.handoffPin.maxAttempts - (claim.handoffPin.attempts + 1);
      throw new AppError(
        `Código PIN incorreto. Tentativas restantes: ${Math.max(0, remainingAttempts)}.`,
        400,
        'INVALID_PIN'
      );
    }

    // PIN MATCHED! Execute final handoff transaction
    const pinId = claim.handoffPin.id;
    await prisma.$transaction(async (tx) => {
      await tx.handoffPin.update({
        where: { id: pinId },
        data: { isUsed: true },
      });

      await tx.claim.update({
        where: { id: claim.id },
        data: {
          status: ClaimStatus.CONFIRMED,
          confirmedAt: new Date(),
        },
      });

      await tx.item.update({
        where: { id: claim.itemId },
        data: {
          status: ItemStatus.RETURNED,
          resolvedAt: new Date(),
          resolvedById: userId,
        },
      });

      // Award 20 Unopoints to the item author who found and returned the item (even when handed over via Portaria)
      await gamificationService.addPoints(claim.item.authorId, 20, tx);

      // Award 5 Unopoints to claimant for successful retrieval
      await gamificationService.addPoints(claim.claimantId, 5, tx);
    });

    // Notificação ao solicitante
    await prisma.notification.create({
      data: {
        userId: claim.claimantId,
        type: NotificationType.ITEM_FOUND,
        title: 'Devolução Concluída! 🎉',
        message: `A entrega do item "${claim.item.title}" foi confirmada com sucesso no Achei Unochapecó.`,
        referenceId: claim.itemId,
      },
    });

    // Notify ADMIN / STAFF_PORTARIA sobre devolução concluída por PIN
    await notifyAdminsAndStaff({
      type: NotificationType.ITEM_FOUND,
      title: 'Devolução confirmada por PIN',
      message: `A entrega física do item "${claim.item.title}" foi validada por PIN e marcada como devolvida.`,
      referenceId: claim.itemId,
      excludeUserIds: [userId, claim.claimantId],
    });

    res.json({
      message: 'PIN de 6 dígitos verificado com sucesso! Entrega concluída e item marcado como DEVOLVIDO.',
      confirmedAt: new Date(),
    });
  }
}
