import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { UserRole } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../middlewares/error.middleware';

const createStaffSchema = z.object({
  name: z.string().min(3, 'O nome deve ter no mínimo 3 caracteres.').max(120),
  email: z.string().email('E-mail inválido.'),
  password: z.string().min(6, 'A senha deve ter no mínimo 6 caracteres.').max(100),
  role: z.enum(['STAFF_PORTARIA', 'ADMIN']),
  academicCourse: z.string().max(120).optional(),
  workLocation: z.string().max(120).nullable().optional(),
});

const updateUserRoleSchema = z.object({
  role: z.enum(['STUDENT', 'STAFF_PORTARIA', 'ADMIN']),
  workLocation: z.string().max(120).nullable().optional(),
});

export class AdminController {
  async getStats(req: Request, res: Response): Promise<void> {
    if (req.user?.role !== 'ADMIN' && req.user?.role !== 'STAFF_PORTARIA') {
      throw new AppError('Acesso restrito à equipe da Portaria e Administradores.', 403);
    }

    const [
      activeItems,
      custodyItems,
      returnedItems,
      pendingClaims,
      approvedClaims,
      totalUsers,
      staffCount,
      totalBlocks,
      totalCategories,
    ] = await Promise.all([
      prisma.item.count({ where: { status: 'ACTIVE' } }),
      prisma.item.count({ where: { status: 'ACTIVE', isUnderStaffCustody: true } }),
      prisma.item.count({ where: { status: 'RETURNED' } }),
      prisma.claim.count({ where: { status: 'PENDING' } }),
      prisma.claim.count({ where: { status: 'APPROVED' } }),
      prisma.user.count(),
      prisma.user.count({ where: { role: { in: [UserRole.ADMIN, UserRole.STAFF_PORTARIA] } } }),
      prisma.campusBlock.count(),
      prisma.category.count(),
    ]);

    res.json({
      activeItems,
      custodyItems,
      returnedItems,
      pendingClaims,
      approvedClaims,
      totalUsers,
      staffCount,
      totalBlocks,
      totalCategories,
    });
  }

  async listUsers(req: Request, res: Response): Promise<void> {
    if (req.user?.role !== 'ADMIN') {
      throw new AppError('Apenas administradores podem gerenciar usuários.', 403);
    }

    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const role = typeof req.query.role === 'string' ? req.query.role : 'ALL';

    const where: any = {};
    if (role !== 'ALL' && ['STUDENT', 'STAFF_PORTARIA', 'ADMIN'].includes(role)) {
      where.role = role;
    }
    if (q) {
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
      ];
    }

    const users = await prisma.user.findMany({
      where,
      orderBy: [{ role: 'desc' }, { name: 'asc' }],
      take: 100,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        academicCourse: true,
        workLocation: true,
        avatarUrl: true,
        isVerified: true,
        reputationScore: true,
        createdAt: true,
        _count: {
          select: { items: true, claims: true },
        },
      },
    });

    res.json(users);
  }

  async createStaff(req: Request, res: Response): Promise<void> {
    if (req.user?.role !== 'ADMIN') {
      throw new AppError('Apenas administradores podem cadastrar membros da equipe.', 403);
    }

    const data = createStaffSchema.parse(req.body);
    const emailNormalized = data.email.toLowerCase().trim();

    const existing = await prisma.user.findUnique({ where: { email: emailNormalized } });
    if (existing) {
      throw new AppError('Já existe um usuário cadastrado com este e-mail.', 409);
    }

    const passwordHash = await bcrypt.hash(data.password, 10);

    const user = await prisma.user.create({
      data: {
        name: data.name.trim(),
        email: emailNormalized,
        passwordHash,
        role: data.role as UserRole,
        academicCourse:
          data.academicCourse?.trim() ||
          (data.role === 'ADMIN' ? 'Administração do Sistema' : 'Central de Achados - Portaria'),
        workLocation: data.workLocation?.trim() || null,
        isVerified: true,
        reputationScore: 0,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        academicCourse: true,
        workLocation: true,
        avatarUrl: true,
        isVerified: true,
        reputationScore: true,
        createdAt: true,
      },
    });

    res.status(201).json({
      message: 'Membro da equipe cadastrado com sucesso!',
      user,
    });
  }

  async updateUserRole(req: Request, res: Response): Promise<void> {
    if (req.user?.role !== 'ADMIN') {
      throw new AppError('Apenas administradores podem alterar permissões.', 403);
    }

    const id = req.params.id as string;
    const data = updateUserRoleSchema.parse(req.body);

    if (id === req.user.id && data.role !== 'ADMIN') {
      throw new AppError('Você não pode remover sua própria permissão de administrador.', 400);
    }

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) {
      throw new AppError('Usuário não encontrado.', 404);
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        role: data.role as UserRole,
        ...(data.workLocation !== undefined
          ? { workLocation: data.workLocation ? data.workLocation.trim() : null }
          : {}),
        ...(data.role !== 'STUDENT' ? { isVerified: true } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        academicCourse: true,
        workLocation: true,
        avatarUrl: true,
        isVerified: true,
        reputationScore: true,
        createdAt: true,
      },
    });

    // Se o papel foi alterado, revoga sessões ativas do usuário alvo para evitar privilégio obsoleto
    if (target.role !== data.role) {
      await prisma.userSession.updateMany({
        where: { userId: id, isActive: true },
        data: { isActive: false },
      });
    }

    res.json({
      message: 'Permissões do usuário atualizadas com sucesso!',
      user: updated,
    });
  }
}
