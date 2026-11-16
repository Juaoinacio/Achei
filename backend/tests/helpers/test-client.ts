import './setup-env';
import supertest from 'supertest';
import { app } from '../../src/server';
import { prisma } from '../../src/config/prisma';
import { generateToken, getTokenExpirationDate } from '../../src/utils/jwt';
import { UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

process.env.NODE_ENV = 'test';

export const request = supertest(app);
export { app, prisma };

export interface TestUserContext {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  reputationScore: number;
  token: string;
  authHeader: string;
}

export async function createAuthenticatedUser(options: {
  name?: string;
  email?: string;
  role?: UserRole;
  reputationScore?: number;
  academicCourse?: string;
  academicPeriod?: number;
} = {}): Promise<TestUserContext> {
  const uniqueId = Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
  const email = options.email || `test-${uniqueId}@unochapeco.edu.br`;
  const name = options.name || `Test User ${uniqueId}`;
  const passwordHash = await bcrypt.hash('testpass123', 6);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role: options.role || UserRole.STUDENT,
      isVerified: true,
      reputationScore: options.reputationScore ?? 0,
      academicCourse: options.academicCourse || 'Ciência da Computação',
      academicPeriod: options.academicPeriod || 5,
    },
  });

  const token = generateToken({
    id: user.id,
    email: user.email,
    role: user.role,
  });

  await prisma.userSession.create({
    data: {
      userId: user.id,
      token,
      isActive: true,
      expiresAt: getTokenExpirationDate(),
    },
  });

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    reputationScore: user.reputationScore,
    token,
    authHeader: `Bearer ${token}`,
  };
}

export async function getReferenceData() {
  const [blocks, categories] = await Promise.all([
    prisma.campusBlock.findMany({ select: { id: true, name: true, campus: true }, orderBy: { name: 'asc' } }),
    prisma.category.findMany({ select: { id: true, name: true, slug: true, iconName: true }, orderBy: { name: 'asc' } }),
  ]);

  if (!blocks.length || !categories.length) {
    throw new Error('Reference seed data (blocks/categories) is missing. Run npm run prisma:seed first.');
  }

  return {
    block: blocks[0],
    category: categories[0],
    blocks,
    categories,
  };
}

export async function cleanupTestData() {
  // 1. Clean items starting with [TEST]
  const testItems = await prisma.item.findMany({
    where: { title: { startsWith: '[TEST]' } },
    select: { id: true },
  });
  const itemIds = testItems.map((i) => i.id);
  if (itemIds.length > 0) {
    await prisma.handoffPin.deleteMany({ where: { claim: { itemId: { in: itemIds } } } });
    await prisma.claim.deleteMany({ where: { itemId: { in: itemIds } } });
    await prisma.hint.deleteMany({ where: { itemId: { in: itemIds } } });
    await prisma.itemLike.deleteMany({ where: { itemId: { in: itemIds } } });
    await prisma.savedItem.deleteMany({ where: { itemId: { in: itemIds } } });
    await prisma.item.deleteMany({ where: { id: { in: itemIds } } });
  }

  // 2. Clean users starting with test-
  const testUsers = await prisma.user.findMany({
    where: { email: { startsWith: 'test-' } },
    select: { id: true },
  });
  const userIds = testUsers.map((u) => u.id);

  if (userIds.length > 0) {
    await prisma.handoffPin.deleteMany({
      where: {
        claim: {
          OR: [
            { claimantId: { in: userIds } },
            { item: { authorId: { in: userIds } } },
          ],
        },
      },
    });

    await prisma.claim.deleteMany({
      where: {
        OR: [
          { claimantId: { in: userIds } },
          { item: { authorId: { in: userIds } } },
        ],
      },
    });

    await prisma.hint.deleteMany({
      where: {
        OR: [
          { authorId: { in: userIds } },
          { item: { authorId: { in: userIds } } },
        ],
      },
    });

    await prisma.itemLike.deleteMany({
      where: {
        OR: [
          { userId: { in: userIds } },
          { item: { authorId: { in: userIds } } },
        ],
      },
    });

    await prisma.savedItem.deleteMany({
      where: {
        OR: [
          { userId: { in: userIds } },
          { item: { authorId: { in: userIds } } },
        ],
      },
    });

    await prisma.item.deleteMany({
      where: {
        authorId: { in: userIds },
      },
    });

    await prisma.notification.deleteMany({
      where: {
        userId: { in: userIds },
      },
    });

    await prisma.userSession.deleteMany({
      where: {
        userId: { in: userIds },
      },
    });

    await prisma.userBadge.deleteMany({
      where: {
        userId: { in: userIds },
      },
    });

    await prisma.user.deleteMany({
      where: {
        id: { in: userIds },
      },
    });
  }
}
