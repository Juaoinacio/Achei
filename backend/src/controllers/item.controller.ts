import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { AppError } from '../middlewares/error.middleware';
import { ItemType, ItemStatus, NotificationType, Prisma } from '@prisma/client';
import { gamificationService } from '../services/gamification.service';
import { CloudinaryService } from '../services/cloudinary.service';
import { notifyAdminsAndStaff } from '../utils/notification.util';
import { expireStaleApprovedClaims } from '../utils/claimExpiration.util';

const createItemSchema = z.object({
  title: z.string().min(3, 'O título deve ter no mínimo 3 caracteres.'),
  description: z.string().min(3, 'A descrição deve ter no mínimo 3 caracteres.'),
  type: z.nativeEnum(ItemType, { message: 'Tipo inválido. Deve ser LOST ou FOUND.' }),
  categoryId: z.string().uuid('ID de categoria inválido.'),
  blockId: z.string().uuid('ID de bloco inválido.'),
  specificLocation: z.string().nullable().optional().or(z.literal('')).transform((v) => (v ? v : undefined)),
  photoUrl: z.string().url('URL da foto inválida.').nullable().optional().or(z.literal('')).transform((v) => (v ? v : undefined)),
  hasReward: z.boolean().optional(),
  isUnderStaffCustody: z.boolean().optional(),
  custodyLocation: z.string().nullable().optional().or(z.literal('')).transform((v) => (v ? v : undefined)),
});

const updateItemSchema = z.object({
  title: z.string().min(3, 'O título deve ter no mínimo 3 caracteres.').optional(),
  description: z.string().min(3, 'A descrição deve ter no mínimo 3 caracteres.').optional(),
  categoryId: z.string().uuid('ID de categoria inválido.').optional(),
  blockId: z.string().uuid('ID de bloco inválido.').optional(),
  specificLocation: z.string().nullable().optional().or(z.literal('')).transform((v) => (v ? v : undefined)),
  photoUrl: z.string().url('URL da foto inválida.').nullable().optional().or(z.literal('')).transform((v) => (v ? v : undefined)),
  hasReward: z.boolean().optional(),
  isUnderStaffCustody: z.boolean().optional(),
  custodyLocation: z.string().nullable().optional().or(z.literal('')).transform((v) => (v ? v : undefined)),
});

export class ItemController {
  async listFeed(req: Request, res: Response): Promise<void> {
    const {
      type,
      blockId,
      categoryId,
      categorySlug,
      q,
      isCustody,
      hasReward,
      status,
      page = '1',
      limit = '12',
      cursor,
      view,
    } = req.query;

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit as string, 10) || 12));
    const isCompact = view === 'compact';
    const cursorId = typeof cursor === 'string' && cursor.trim().length > 0 ? cursor.trim() : undefined;

    const where: any = {};

    if (status && status !== 'ALL') {
      where.status = status as ItemStatus;
    } else if (status === undefined) {
      where.status = ItemStatus.ACTIVE;
    }

    if (type && (type === ItemType.LOST || type === ItemType.FOUND)) {
      where.type = type;
    }

    if (blockId && blockId !== 'all' && typeof blockId === 'string' && blockId.trim() !== '') {
      where.blockId = blockId.trim();
    }

    if (categoryId) {
      where.categoryId = categoryId as string;
    } else if (categorySlug) {
      where.category = { slug: categorySlug as string };
    }

    if (isCustody !== undefined) {
      where.isUnderStaffCustody = isCustody === 'true';
    }

    if (hasReward !== undefined) {
      where.hasReward = hasReward === 'true';
    }

    if (q && typeof q === 'string' && q.trim().length > 0) {
      const searchTerm = q.trim();
      where.OR = [
        { title: { contains: searchTerm, mode: 'insensitive' } },
        { description: { contains: searchTerm, mode: 'insensitive' } },
        { specificLocation: { contains: searchTerm, mode: 'insensitive' } },
      ];
    }

    // Configuração de paginação por Cursor ou Offset com limite + 1 para detecção de hasMore
    const findArgs: any = {
      where,
      take: limitNum + 1,
      orderBy: { createdAt: 'desc' },
      include: {
        category: true,
        block: true,
        author: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
            role: true,
          },
        },
        _count: {
          select: {
            hints: true,
            likes: true,
            claims: true,
          },
        },
      },
    };

    if (cursorId) {
      findArgs.cursor = { id: cursorId };
      findArgs.skip = 1;
    } else {
      findArgs.skip = (pageNum - 1) * limitNum;
    }

    type ItemWithRelations = Prisma.ItemGetPayload<{
      include: {
        category: true;
        block: true;
        author: {
          select: {
            id: true;
            name: true;
            avatarUrl: true;
            role: true;
          };
        };
        _count: {
          select: {
            hints: true;
            likes: true;
            claims: true;
          };
        };
      };
    }>;

    const [total, rawItems] = await Promise.all([
      prisma.item.count({ where }),
      prisma.item.findMany(findArgs) as Promise<ItemWithRelations[]>,
    ]);

    let hasMore = false;
    let nextCursor: string | null = null;

    if (rawItems.length > limitNum) {
      hasMore = true;
      rawItems.pop(); // Remove o item extra buscado para probe
    }

    if (rawItems.length > 0 && hasMore) {
      nextCursor = rawItems[rawItems.length - 1].id;
    }

    // Verifica curtidas, itens salvos e claims ativas autorizadas do usuário autenticado
    let userLikes = new Set<string>();
    let userSaves = new Set<string>();
    const activeClaimMap = new Map<string, { id: string; status: 'PENDING' | 'APPROVED' }>();
    const myClaimStatusMap = new Map<string, 'PENDING' | 'APPROVED' | 'REJECTED' | 'CONFIRMED'>();
    const approvedClaimItemIds = new Set<string>();

    const allItemIds = rawItems.map((i) => i.id);
    if (allItemIds.length > 0) {
      await expireStaleApprovedClaims();
      const approvedClaims = await prisma.claim.findMany({
        where: {
          itemId: { in: allItemIds },
          status: 'APPROVED',
        },
        select: { itemId: true },
      });
      for (const c of approvedClaims) {
        approvedClaimItemIds.add(c.itemId);
      }
    }

    if (req.user) {
      const itemIds = rawItems.map((i) => i.id);
      const isStaffOrAdmin = req.user.role === 'ADMIN' || req.user.role === 'STAFF_PORTARIA';

      // Claims ativas (PENDING ou APPROVED):
      // STAFF/ADMIN vê para qualquer item
      // Usuário comum vê se for o autor do item OU se for o solicitante da claim
      const claimWhere: any = {
        itemId: { in: itemIds },
        status: { in: ['PENDING', 'APPROVED'] },
      };

      if (!isStaffOrAdmin) {
        claimWhere.OR = [
          { claimantId: req.user.id },
          { item: { authorId: req.user.id } },
        ];
      }

      const [likes, saves, activeClaims, myClaims] = await Promise.all([
        prisma.itemLike.findMany({
          where: { userId: req.user.id, itemId: { in: itemIds } },
          select: { itemId: true },
        }),
        prisma.savedItem.findMany({
          where: { userId: req.user.id, itemId: { in: itemIds } },
          select: { itemId: true },
        }),
        prisma.claim.findMany({
          where: claimWhere,
          select: {
            id: true,
            itemId: true,
            status: true,
            claimantId: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.claim.findMany({
          where: {
            itemId: { in: itemIds },
            claimantId: req.user.id,
          },
          select: {
            itemId: true,
            status: true,
          },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      userLikes = new Set(likes.map((l) => l.itemId));
      userSaves = new Set(saves.map((s) => s.itemId));

      // Popula activeClaimMap priorizando APPROVED sobre PENDING se houver mais de uma
      for (const claim of activeClaims) {
        const existing = activeClaimMap.get(claim.itemId);
        if (!existing || (existing.status === 'PENDING' && claim.status === 'APPROVED')) {
          activeClaimMap.set(claim.itemId, {
            id: claim.id,
            status: claim.status as 'PENDING' | 'APPROVED',
          });
        }
      }

      for (const claim of myClaims) {
        if (!myClaimStatusMap.has(claim.itemId)) {
          myClaimStatusMap.set(
            claim.itemId,
            claim.status as 'PENDING' | 'APPROVED' | 'REJECTED' | 'CONFIRMED'
          );
        }
      }
    }

    // Formata itens derivando thumbnailUrl e suportando view=compact
    const formattedItems = rawItems.map((item) => {
      const isLiked = userLikes.has(item.id);
      const isSaved = userSaves.has(item.id);
      const activeClaim = activeClaimMap.get(item.id);
      const activeClaimId = activeClaim ? activeClaim.id : null;
      const activeClaimStatus = activeClaim ? activeClaim.status : null;
      const myClaimStatus = myClaimStatusMap.get(item.id) ?? null;
      const hasApprovedClaim = approvedClaimItemIds.has(item.id);
      const thumbnailUrl = CloudinaryService.getThumbnailUrl(item.photoUrl);
      const optimizedPhotoUrl = CloudinaryService.getOptimizedImageUrl(item.photoUrl) || item.photoUrl;

      if (isCompact) {
        return {
          id: item.id,
          title: item.title,
          type: item.type,
          status: item.status,
          photoUrl: optimizedPhotoUrl,
          thumbnailUrl,
          hasReward: item.hasReward,
          isUnderStaffCustody: item.isUnderStaffCustody,
          activeClaimId,
          activeClaimStatus,
          myClaimStatus,
          hasApprovedClaim,
          authorId: item.authorId,
          categoryId: item.categoryId,
          blockId: item.blockId,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
          category: item.category,
          block: item.block,
          author: item.author,
          _count: item._count,
          isLiked,
          isSaved,
        };
      }

      return {
        ...item,
        photoUrl: optimizedPhotoUrl,
        thumbnailUrl,
        activeClaimId,
        activeClaimStatus,
        myClaimStatus,
        hasApprovedClaim,
        isLiked,
        isSaved,
      };
    });

    res.json({
      data: formattedItems,
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
        nextCursor,
        hasMore,
      },
    });
  }

  async getById(req: Request, res: Response): Promise<void> {
    const id = req.params.id as string;

    const item = await prisma.item.findUnique({
      where: { id },
      include: {
        category: true,
        block: true,
        author: {
          select: {
            id: true,
            name: true,
            // SEC-08 (LGPD): email: true removido para evitar exposição pública
            academicCourse: true,
            avatarUrl: true,
            role: true,
            reputationScore: true,
          },
        },
        resolvedBy: {
          select: {
            id: true,
            name: true,
          },
        },
        hints: {
          orderBy: { createdAt: 'desc' },
          include: {
            author: {
              select: {
                id: true,
                name: true,
                avatarUrl: true,
              },
            },
          },
        },
        _count: {
          select: {
            likes: true,
            hints: true,
            claims: true,
          },
        },
      },
    });

    if (!item) {
      throw new AppError('Item não encontrado.', 404);
    }

    let isLiked = false;
    let isSaved = false;
    let activeClaimId: string | null = null;
    let activeClaimStatus: 'PENDING' | 'APPROVED' | null = null;
    let myClaimStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CONFIRMED' | null = null;
    await expireStaleApprovedClaims(id);
    const approvedClaimForItem = await prisma.claim.findFirst({
      where: { itemId: id, status: 'APPROVED' },
      select: { id: true },
    });
    const hasApprovedClaim = !!approvedClaimForItem;

    if (req.user) {
      const isStaffOrAdmin = req.user.role === 'ADMIN' || req.user.role === 'STAFF_PORTARIA';
      const isAuthor = item.authorId === req.user.id;

      const claimWhere: any = {
        itemId: id,
        status: { in: ['PENDING', 'APPROVED'] },
      };

      if (!isStaffOrAdmin && !isAuthor) {
        claimWhere.claimantId = req.user.id;
      }

      const [like, save, activeClaims, myClaim] = await Promise.all([
        prisma.itemLike.findUnique({
          where: { userId_itemId: { userId: req.user.id, itemId: id } },
        }),
        prisma.savedItem.findUnique({
          where: { userId_itemId: { userId: req.user.id, itemId: id } },
        }),
        prisma.claim.findMany({
          where: claimWhere,
          select: { id: true, status: true, claimantId: true },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.claim.findFirst({
          where: { itemId: id, claimantId: req.user.id },
          select: { status: true },
          orderBy: { createdAt: 'desc' },
        }),
      ]);
      isLiked = !!like;
      isSaved = !!save;

      const targetClaim = activeClaims.find((c) => c.status === 'APPROVED') || activeClaims[0];
      if (targetClaim) {
        activeClaimId = targetClaim.id;
        activeClaimStatus = targetClaim.status as 'PENDING' | 'APPROVED';
      }
      if (myClaim) {
        myClaimStatus = myClaim.status as 'PENDING' | 'APPROVED' | 'REJECTED' | 'CONFIRMED';
      }
    }

    const thumbnailUrl = CloudinaryService.getThumbnailUrl(item.photoUrl);
    const optimizedPhotoUrl = CloudinaryService.getOptimizedImageUrl(item.photoUrl) || item.photoUrl;

    res.json({
      ...item,
      photoUrl: optimizedPhotoUrl,
      thumbnailUrl,
      activeClaimId,
      activeClaimStatus,
      myClaimStatus,
      hasApprovedClaim,
      isLiked,
      isSaved,
    });
  }

  async create(req: Request, res: Response): Promise<void> {
    const userId = req.user!.id;
    const userRole = req.user!.role;
    const isStaffOrAdmin = userRole === 'ADMIN' || userRole === 'STAFF_PORTARIA';
    const data = createItemSchema.parse(req.body);

    if (isStaffOrAdmin && data.type === ItemType.LOST) {
      throw new AppError('Contas de portaria ou administradores só podem cadastrar itens encontrados.', 403);
    }

    const [categoryExists, blockExists, authorRecord] = await Promise.all([
      prisma.category.findUnique({ where: { id: data.categoryId } }),
      prisma.campusBlock.findUnique({ where: { id: data.blockId } }),
      isStaffOrAdmin
        ? prisma.user.findUnique({ where: { id: userId }, select: { workLocation: true } })
        : Promise.resolve(null),
    ]);

    if (!categoryExists) {
      throw new AppError('A categoria informada não existe.', 400);
    }

    if (!blockExists) {
      throw new AppError('O bloco informado não existe.', 400);
    }

    const finalIsUnderStaffCustody = isStaffOrAdmin ? true : (data.isUnderStaffCustody ?? false);
    const finalCustodyLocation = isStaffOrAdmin
      ? (data.custodyLocation?.trim() || authorRecord?.workLocation?.trim() || 'Portaria Central')
      : (data.custodyLocation?.trim() || null);

    const item = await prisma.item.create({
      data: {
        title: data.title.trim(),
        description: data.description.trim(),
        type: data.type,
        categoryId: data.categoryId,
        blockId: data.blockId,
        specificLocation: data.specificLocation?.trim() || null,
        photoUrl: data.photoUrl || null,
        hasReward: data.hasReward ?? false,
        isUnderStaffCustody: finalIsUnderStaffCustody,
        custodyLocation: finalCustodyLocation,
        authorId: userId,
      },
      include: {
        category: true,
        block: true,
        author: {
          select: { id: true, name: true, avatarUrl: true },
        },
      },
    });

    // Award Unopoints: +5 points only for reporting a found item
    if (data.type === ItemType.FOUND) {
      await gamificationService.addPoints(userId, 5);
    }

    // Notifica ADMIN / STAFF_PORTARIA quando um item é entregue na Portaria / Central de Achados
    if (item.isUnderStaffCustody) {
      await notifyAdminsAndStaff({
        type: NotificationType.ITEM_FOUND,
        title: 'Novo item entregue na Portaria',
        message: `O item "${item.title}" foi cadastrado sob custódia da Portaria${item.custodyLocation ? ` (${item.custodyLocation})` : ''}.`,
        referenceId: item.id,
        excludeUserIds: [userId],
      });
    }

    res.status(201).json({
      message: 'Item publicado com sucesso!',
      item: {
        ...item,
        thumbnailUrl: CloudinaryService.getThumbnailUrl(item.photoUrl),
      },
    });
  }

  async update(req: Request, res: Response): Promise<void> {
    const id = req.params.id as string;
    const userId = req.user!.id;
    const userRole = req.user!.role;
    const data = updateItemSchema.parse(req.body);

    const item = await prisma.item.findUnique({ where: { id } });

    if (!item) {
      throw new AppError('Item não encontrado.', 404);
    }

    const isStaffOrAdmin = userRole === 'ADMIN' || userRole === 'STAFF_PORTARIA';
    if (item.isUnderStaffCustody) {
      if (!isStaffOrAdmin) {
        throw new AppError(
          'Este item está sob guarda da Portaria. Apenas a portaria ou administradores podem editá-lo.',
          403
        );
      }
    } else if (item.authorId !== userId && userRole !== 'ADMIN') {
      throw new AppError('Você não tem permissão para editar este item.', 403);
    }

    if (item.status === ItemStatus.RETURNED) {
      res.status(400).json({
        error: 'Itens devolvidos não podem ser alterados/excluídos',
        message: 'Itens devolvidos não podem ser alterados/excluídos',
      });
      return;
    }

    if (data.categoryId) {
      const categoryExists = await prisma.category.findUnique({ where: { id: data.categoryId } });
      if (!categoryExists) {
        throw new AppError('A categoria informada não existe.', 400);
      }
    }

    if (data.blockId) {
      const blockExists = await prisma.campusBlock.findUnique({ where: { id: data.blockId } });
      if (!blockExists) {
        throw new AppError('O bloco informado não existe.', 400);
      }
    }

    const updated = await prisma.item.update({
      where: { id },
      data: {
        ...data,
      },
      include: {
        category: true,
        block: true,
        author: {
          select: {
            id: true,
            name: true,
            // SEC-08 (LGPD): email omitido
            academicCourse: true,
            avatarUrl: true,
            role: true,
            reputationScore: true,
          },
        },
        _count: {
          select: {
            likes: true,
            hints: true,
            claims: true,
          },
        },
      },
    });

    res.json({
      message: 'Item atualizado com sucesso!',
      item: {
        ...updated,
        thumbnailUrl: CloudinaryService.getThumbnailUrl(updated.photoUrl),
      },
    });
  }

  async delete(req: Request, res: Response): Promise<void> {
    const id = req.params.id as string;
    const userId = req.user!.id;
    const userRole = req.user!.role;

    const item = await prisma.item.findUnique({ where: { id } });

    if (!item) {
      throw new AppError('Item não encontrado.', 404);
    }

    const isStaffOrAdmin = userRole === 'ADMIN' || userRole === 'STAFF_PORTARIA';
    if (item.isUnderStaffCustody) {
      if (!isStaffOrAdmin) {
        throw new AppError(
          'Este item está sob guarda da Portaria. Apenas a portaria ou administradores podem excluí-lo.',
          403
        );
      }
    } else if (item.authorId !== userId && userRole !== 'ADMIN') {
      throw new AppError('Você não tem permissão para excluir este item.', 403);
    }

    if (item.status === ItemStatus.RETURNED) {
      res.status(400).json({
        error: 'Itens devolvidos não podem ser alterados/excluídos',
        message: 'Itens devolvidos não podem ser alterados/excluídos',
      });
      return;
    }

    await prisma.item.delete({ where: { id } });

    res.json({ message: 'Item excluído com sucesso.' });
  }

  async markAsReturned(req: Request, res: Response): Promise<void> {
    const id = req.params.id as string;
    const userId = req.user!.id;
    const userRole = req.user!.role;

    const item = await prisma.item.findUnique({ where: { id } });

    if (!item) {
      throw new AppError('Item não encontrado.', 404);
    }

    const isStaffOrAdmin = userRole === 'ADMIN' || userRole === 'STAFF_PORTARIA';
    if (item.isUnderStaffCustody) {
      if (!isStaffOrAdmin) {
        throw new AppError(
          'Este item está sob guarda da Portaria. Apenas a portaria ou administradores podem concluir esta devolução.',
          403
        );
      }
    } else if (item.authorId !== userId && !isStaffOrAdmin) {
      throw new AppError('Apenas o autor do item ou a portaria pode concluir esta devolução.', 403);
    }

    if (item.status === ItemStatus.RETURNED || item.status === ItemStatus.CANCELLED) {
      throw new AppError('Este item já foi marcado como devolvido ou finalizado.', 400);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const updatedItem = await tx.item.update({
        where: { id },
        data: {
          status: ItemStatus.RETURNED,
          resolvedAt: new Date(),
          resolvedById: userId,
        },
        include: {
          category: true,
          block: true,
          author: {
            select: {
              id: true,
              name: true,
              // SEC-08 (LGPD): email omitido
              academicCourse: true,
              avatarUrl: true,
              role: true,
              reputationScore: true,
            },
          },
          resolvedBy: {
            select: {
              id: true,
              name: true,
            },
          },
          _count: {
            select: {
              likes: true,
              hints: true,
              claims: true,
            },
          },
        },
      });

      // Reward +15 Unopoints to author for successfully resolving the item (atomic)
      await gamificationService.addPoints(item.authorId, 15, tx);

      return updatedItem;
    });

    res.json({
      message: 'Item marcado como devolvido com sucesso!',
      item: {
        ...updated,
        thumbnailUrl: CloudinaryService.getThumbnailUrl(updated.photoUrl),
      },
    });
  }

  async toggleLike(req: Request, res: Response): Promise<void> {
    const id = req.params.id as string;
    const userId = req.user!.id;

    const itemExists = await prisma.item.findUnique({ where: { id } });
    if (!itemExists) {
      throw new AppError('Item não encontrado.', 404);
    }

    if (itemExists.authorId === userId) {
      throw new AppError('Você não pode curtir sua própria publicação.', 400);
    }

    const existingLike = await prisma.itemLike.findUnique({
      where: { userId_itemId: { userId, itemId: id } },
    });

    let liked = false;
    if (existingLike) {
      await prisma.itemLike.delete({
        where: { userId_itemId: { userId, itemId: id } },
      });
      liked = false;
    } else {
      await prisma.itemLike.create({
        data: { userId, itemId: id },
      });
      liked = true;
    }

    const totalLikes = await prisma.itemLike.count({ where: { itemId: id } });

    res.json({ liked, totalLikes });
  }

  async toggleSave(req: Request, res: Response): Promise<void> {
    const id = req.params.id as string;
    const userId = req.user!.id;

    const itemExists = await prisma.item.findUnique({ where: { id } });
    if (!itemExists) {
      throw new AppError('Item não encontrado.', 404);
    }

    if (itemExists.authorId === userId) {
      throw new AppError('Você não pode salvar sua própria publicação.', 400);
    }

    const existingSave = await prisma.savedItem.findUnique({
      where: { userId_itemId: { userId, itemId: id } },
    });

    let saved = false;
    if (existingSave) {
      await prisma.savedItem.delete({
        where: { userId_itemId: { userId, itemId: id } },
      });
      saved = false;
    } else {
      await prisma.savedItem.create({
        data: { userId, itemId: id },
      });
      saved = true;
    }

    res.json({ saved });
  }
}
