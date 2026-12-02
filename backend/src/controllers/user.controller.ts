import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { AppError } from '../middlewares/error.middleware';
import { gamificationService } from '../services/gamification.service';

const updateProfileSchema = z.object({
  name: z.string().min(3).optional(),
  academicCourse: z.string().nullable().optional(),
  academicPeriod: z.number().int().min(1).max(12).nullable().optional(),
  workLocation: z.string().max(120).nullable().optional(),
  avatarUrl: z.string().url().nullable().optional(),
  banerUrl: z.string().url().nullable().optional(),
  bannerUrl: z.string().url().nullable().optional(),
  frequentedBlockIds: z.array(z.string()).optional(),
});

export class UserController {
  async getMyProfile(req: Request, res: Response): Promise<void> {
    const userId = req.user!.id;

    // Ensure all eligible badges are awarded before returning profile
    await gamificationService.checkAndAwardBadges(userId);

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        academicCourse: true,
        academicPeriod: true,
        workLocation: true,
        avatarUrl: true,
        banerUrl: true,
        isVerified: true,
        reputationScore: true,
        createdAt: true,
        frequentedBlocks: {
          select: { id: true, name: true, campus: true },
        },
        badges: {
          include: { badge: true },
          orderBy: { awardedAt: 'desc' },
        },
        _count: {
          select: {
            items: true,
            hints: true,
            savedItems: true,
            notifications: {
              where: { isRead: false },
            },
          },
        },
      },
    });

    if (!user) {
      throw new AppError('Usuário não encontrado.', 404);
    }

    res.json({
      ...user,
      bannerUrl: user.banerUrl,
    });
  }

  async updateProfile(req: Request, res: Response): Promise<void> {
    const userId = req.user!.id;
    const data = updateProfileSchema.parse(req.body);

    const updateData: any = {};
    if (data.name !== undefined) updateData.name = data.name.trim();
    if (data.academicCourse !== undefined) updateData.academicCourse = data.academicCourse;
    if (data.academicPeriod !== undefined) updateData.academicPeriod = data.academicPeriod;
    if (data.workLocation !== undefined) {
      updateData.workLocation = data.workLocation ? data.workLocation.trim() : null;
    }
    if (data.avatarUrl !== undefined) updateData.avatarUrl = data.avatarUrl;
    
    const banner = data.banerUrl !== undefined ? data.banerUrl : data.bannerUrl;
    if (banner !== undefined) updateData.banerUrl = banner;

    if (data.frequentedBlockIds !== undefined) {
      updateData.frequentedBlocks = {
        set: data.frequentedBlockIds.map((id) => ({ id })),
      };
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        academicCourse: true,
        academicPeriod: true,
        workLocation: true,
        avatarUrl: true,
        banerUrl: true,
        isVerified: true,
        reputationScore: true,
        frequentedBlocks: {
          select: { id: true, name: true },
        },
      },
    });

    res.json({
      message: 'Perfil atualizado com sucesso!',
      user: {
        ...updatedUser,
        bannerUrl: updatedUser.banerUrl,
      },
    });
  }

  async getPublicProfile(req: Request, res: Response): Promise<void> {
    const id = req.params.id as string;

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        academicCourse: true,
        academicPeriod: true,
        workLocation: true,
        avatarUrl: true,
        banerUrl: true,
        reputationScore: true,
        createdAt: true,
        badges: {
          include: { badge: true },
        },
        items: {
          where: { status: 'ACTIVE' },
          take: 6,
          orderBy: { createdAt: 'desc' },
          include: {
            category: true,
            block: true,
          },
        },
        _count: {
          select: {
            items: true,
            hints: true,
          },
        },
      },
    });

    if (!user) {
      throw new AppError('Usuário não encontrado.', 404);
    }

    res.json(user);
  }

  async getMyItems(req: Request, res: Response): Promise<void> {
    const userId = req.user!.id;
    const { status } = req.query;

    const items = await prisma.item.findMany({
      where: {
        authorId: userId,
        status: status ? (status as any) : undefined,
      },
      orderBy: { createdAt: 'desc' },
      include: {
        category: true,
        block: true,
        author: {
          select: {
            id: true,
            name: true,
            email: true,
            academicCourse: true,
            academicPeriod: true,
            avatarUrl: true,
            role: true,
            reputationScore: true,
          },
        },
        _count: {
          select: { hints: true, likes: true, claims: true },
        },
      },
    });

    res.json(items);
  }

  async getMySavedItems(req: Request, res: Response): Promise<void> {
    const userId = req.user!.id;

    const saved = await prisma.savedItem.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        item: {
          include: {
            category: true,
            block: true,
            author: {
              select: {
                id: true,
                name: true,
                academicCourse: true,
                academicPeriod: true,
                avatarUrl: true,
                role: true,
                reputationScore: true,
              },
            },
            _count: {
              select: { hints: true, likes: true },
            },
          },
        },
      },
    });

    res.json(saved.map((s) => s.item));
  }

  async getMyNotifications(req: Request, res: Response): Promise<void> {
    const userId = req.user!.id;

    const notifications = await prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });

    const unreadCount = notifications.filter((n) => !n.isRead).length;

    res.json({
      notifications,
      unreadCount,
    });
  }

  async markNotificationsAsRead(req: Request, res: Response): Promise<void> {
    const userId = req.user!.id;
    const notificationId = typeof req.body?.id === 'string' ? req.body.id : undefined;

    if (notificationId) {
      await prisma.notification.updateMany({
        where: { id: notificationId, userId },
        data: { isRead: true },
      });
    } else {
      await prisma.notification.updateMany({
        where: { userId, isRead: false },
        data: { isRead: true },
      });
    }

    res.json({ message: 'Notificações marcadas como lidas.' });
  }
}
