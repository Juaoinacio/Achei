import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { UserRole } from '@prisma/client';

export class BadgeController {
  async listBadges(_req: Request, res: Response): Promise<void> {
    const badges = await prisma.badge.findMany({
      orderBy: { thresholdPoints: 'asc' },
      select: {
        id: true,
        name: true,
        title: true,
        description: true,
        icon: true,
        thresholdPoints: true,
        _count: {
          select: { userBadges: true },
        },
      },
    });

    res.json(badges);
  }

  async getLeaderboard(req: Request, res: Response): Promise<void> {
    const rawLimit = req.query.limit as string | undefined;
    const rawPeriod = req.query.period as string | undefined;
    const rawCategory = req.query.category as string | undefined;

    const limitNum = Math.min(100, Math.max(1, parseInt(rawLimit || '10', 10) || 10));
    const period: 'month' | 'semester' | 'all' =
      rawPeriod === 'month' || rawPeriod === 'semester' || rawPeriod === 'all'
        ? rawPeriod
        : 'all';
    const category: 'returned' | 'found' | 'lost' =
      rawCategory === 'returned' || rawCategory === 'found' || rawCategory === 'lost'
        ? rawCategory
        : 'returned';

    const now = new Date();
    let startDate: Date | undefined;
    if (period === 'month') {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (period === 'semester') {
      const semesterStartMonth = now.getMonth() < 6 ? 0 : 6;
      startDate = new Date(now.getFullYear(), semesterStartMonth, 1);
    }

    const [users, returnedGroup, foundGroup, lostGroup, helpfulHintsGroup] = await Promise.all([
      prisma.user.findMany({
        where: {
          role: {
            notIn: [UserRole.ADMIN, UserRole.STAFF_PORTARIA],
          },
        },
        select: {
          id: true,
          name: true,
          avatarUrl: true,
          academicCourse: true,
          reputationScore: true,
          role: true,
          badges: {
            include: { badge: true },
          },
        },
      }),
      prisma.item.groupBy({
        by: ['authorId'],
        where: {
          type: 'FOUND',
          status: 'RETURNED',
          ...(startDate
            ? {
                OR: [
                  { resolvedAt: { gte: startDate } },
                  { resolvedAt: null, updatedAt: { gte: startDate } },
                ],
              }
            : {}),
        },
        _count: { _all: true },
      }),
      prisma.item.groupBy({
        by: ['authorId'],
        where: {
          type: 'FOUND',
          ...(startDate ? { createdAt: { gte: startDate } } : {}),
        },
        _count: { _all: true },
      }),
      prisma.item.groupBy({
        by: ['authorId'],
        where: {
          type: 'LOST',
          ...(startDate ? { createdAt: { gte: startDate } } : {}),
        },
        _count: { _all: true },
      }),
      prisma.hint.groupBy({
        by: ['authorId'],
        where: {
          isHelpful: true,
          ...(startDate ? { createdAt: { gte: startDate } } : {}),
        },
        _count: { _all: true },
      }),
    ]);

    const returnedMap = new Map(returnedGroup.map((g) => [g.authorId, g._count._all]));
    const foundMap = new Map(foundGroup.map((g) => [g.authorId, g._count._all]));
    const lostMap = new Map(lostGroup.map((g) => [g.authorId, g._count._all]));
    const hintsMap = new Map(helpfulHintsGroup.map((g) => [g.authorId, g._count._all]));

    const enriched = users.map((user) => {
      const returnedItemsCount = returnedMap.get(user.id) ?? 0;
      const foundItemsCount = foundMap.get(user.id) ?? 0;
      const lostItemsCount = lostMap.get(user.id) ?? 0;
      const helpfulHintsCount = hintsMap.get(user.id) ?? 0;
      const periodScore =
        period === 'all'
          ? user.reputationScore
          : returnedItemsCount * 20 + foundItemsCount * 5 + helpfulHintsCount * 3;

      return {
        ...user,
        periodScore,
        returnedItemsCount,
        foundItemsCount,
        lostItemsCount,
        helpfulHintsCount,
      };
    });

    enriched.sort((a, b) => {
      if (category === 'lost') {
        return b.lostItemsCount - a.lostItemsCount || a.name.localeCompare(b.name);
      }
      if (category === 'found') {
        return (
          b.foundItemsCount - a.foundItemsCount ||
          b.returnedItemsCount - a.returnedItemsCount ||
          b.periodScore - a.periodScore ||
          a.name.localeCompare(b.name)
        );
      }
      if (rawCategory === 'returned') {
        return (
          b.returnedItemsCount - a.returnedItemsCount ||
          b.periodScore - a.periodScore ||
          b.reputationScore - a.reputationScore ||
          a.name.localeCompare(b.name)
        );
      }
      return (
        b.reputationScore - a.reputationScore ||
        b.returnedItemsCount - a.returnedItemsCount ||
        a.name.localeCompare(b.name)
      );
    });

    const formattedLeaders = enriched.slice(0, limitNum).map((user, index) => ({
      rank: index + 1,
      ...user,
    }));

    res.json(formattedLeaders);
  }
}
