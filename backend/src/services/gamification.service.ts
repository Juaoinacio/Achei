import { prisma } from '../config/prisma';
import { Prisma, NotificationType } from '@prisma/client';

export class GamificationService {
  /**
   * Evaluates user reputationScore against Badge thresholdPoints and awards
   * any eligible badges that have not yet been granted.
   * Safe for concurrent calls and idempotent due to userId_badgeId upsert.
   */
  async checkAndAwardBadges(
    userId: string,
    tx?: Prisma.TransactionClient
  ): Promise<{ awardedBadges: string[] }> {
    const client = tx || prisma;

    const user = await client.user.findUnique({
      where: { id: userId },
      select: { id: true, reputationScore: true },
    });

    if (!user) {
      return { awardedBadges: [] };
    }

    // Find all badges the user qualifies for
    const eligibleBadges = await client.badge.findMany({
      where: {
        thresholdPoints: { lte: user.reputationScore },
      },
      orderBy: { thresholdPoints: 'asc' },
    });

    if (eligibleBadges.length === 0) {
      return { awardedBadges: [] };
    }

    // Find already awarded badges
    const existingUserBadges = await client.userBadge.findMany({
      where: { userId },
      select: { badgeId: true },
    });

    const ownedBadgeIds = new Set(existingUserBadges.map((ub) => ub.badgeId));
    const badgesToAward = eligibleBadges.filter((b) => !ownedBadgeIds.has(b.id));

    const awardedBadgeNames: string[] = [];

    for (const badge of badgesToAward) {
      await client.userBadge.upsert({
        where: {
          userId_badgeId: {
            userId,
            badgeId: badge.id,
          },
        },
        update: {},
        create: {
          userId,
          badgeId: badge.id,
        },
      });

      awardedBadgeNames.push(badge.name);

      // Create notification for badge unlock
      try {
        await client.notification.create({
          data: {
            userId,
            type: NotificationType.BADGE_EARNED,
            title: 'Nova Insígnia Desbloqueada! 🏅',
            message: `Parabéns! Você alcançou ${badge.thresholdPoints} Unopoints e conquistou a medalha "${badge.title}".`,
            referenceId: badge.id,
          },
        });
      } catch (err) {
        // Log error without aborting transaction
        console.error(`[GamificationService] Failed to create badge notification for user ${userId}:`, err);
      }
    }

    return { awardedBadges: awardedBadgeNames };
  }

  /**
   * Adds reputationScore (Unopoints) to a user and automatically evaluates badges.
   */
  async addPoints(
    userId: string,
    points: number,
    tx?: Prisma.TransactionClient
  ): Promise<{ newScore: number; awardedBadges: string[] }> {
    const client = tx || prisma;

    const updatedUser = await client.user.update({
      where: { id: userId },
      data: { reputationScore: { increment: points } },
      select: { id: true, reputationScore: true },
    });

    const { awardedBadges } = await this.checkAndAwardBadges(userId, tx);

    return {
      newScore: updatedUser.reputationScore,
      awardedBadges,
    };
  }

  /**
   * Retrieves all earned badges for a user with full badge metadata.
   */
  async getBadgesForUser(userId: string) {
    return prisma.userBadge.findMany({
      where: { userId },
      include: { badge: true },
      orderBy: { awardedAt: 'desc' },
    });
  }

  /**
   * Retrieves the full badge catalog sorted by threshold points.
   */
  async getBadgeCatalog() {
    return prisma.badge.findMany({
      orderBy: { thresholdPoints: 'asc' },
    });
  }
}

export const gamificationService = new GamificationService();
