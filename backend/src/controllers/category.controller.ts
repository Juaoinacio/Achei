import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { AppError } from '../middlewares/error.middleware';

const categorySchema = z.object({
  name: z.string().min(2, 'O nome da categoria deve ter no mínimo 2 caracteres.').max(60),
  iconName: z.string().min(2).max(50).optional(),
});

function toSlug(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export class CategoryController {
  async listAll(_req: Request, res: Response): Promise<void> {
    const categories = await prisma.category.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        iconName: true,
        _count: {
          select: {
            items: {
              where: { status: 'ACTIVE' },
            },
          },
        },
      },
    });

    res.json(categories);
  }

  async getBySlug(req: Request, res: Response): Promise<void> {
    const slug = req.params.slug as string;

    const category = await prisma.category.findUnique({
      where: { slug },
      include: {
        items: {
          where: { status: 'ACTIVE' },
          take: 10,
          orderBy: { createdAt: 'desc' },
          include: {
            block: true,
            author: {
              select: {
                id: true,
                name: true,
                avatarUrl: true,
              },
            },
          },
        },
      },
    });

    if (!category) {
      throw new AppError('Categoria não encontrada.', 404);
    }

    res.json(category);
  }

  async create(req: Request, res: Response): Promise<void> {
    if (req.user?.role !== 'ADMIN') {
      throw new AppError('Apenas administradores podem cadastrar categorias.', 403);
    }

    const data = categorySchema.parse(req.body);
    const nameTrimmed = data.name.trim();
    const slug = toSlug(nameTrimmed);

    const existing = await prisma.category.findFirst({
      where: {
        OR: [
          { slug },
          { name: { equals: nameTrimmed, mode: 'insensitive' } },
        ],
      },
    });

    if (existing) {
      throw new AppError('Já existe uma categoria cadastrada com este nome.', 409);
    }

    const category = await prisma.category.create({
      data: {
        name: nameTrimmed,
        slug,
        iconName: data.iconName?.trim() || 'bx-tag',
      },
      select: {
        id: true,
        name: true,
        slug: true,
        iconName: true,
        _count: { select: { items: { where: { status: 'ACTIVE' } } } },
      },
    });

    res.status(201).json({ message: 'Categoria cadastrada com sucesso!', category });
  }

  async update(req: Request, res: Response): Promise<void> {
    if (req.user?.role !== 'ADMIN') {
      throw new AppError('Apenas administradores podem editar categorias.', 403);
    }

    const id = req.params.id as string;
    const data = categorySchema.partial().parse(req.body);

    const existing = await prisma.category.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Categoria não encontrada.', 404);
    }

    let nextSlug: string | undefined;
    if (data.name) {
      nextSlug = toSlug(data.name.trim());
      const duplicate = await prisma.category.findFirst({
        where: {
          OR: [
            { slug: nextSlug },
            { name: { equals: data.name.trim(), mode: 'insensitive' } },
          ],
          id: { not: id },
        },
      });
      if (duplicate) {
        throw new AppError('Já existe outra categoria com este nome.', 409);
      }
    }

    const category = await prisma.category.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name.trim(), slug: nextSlug } : {}),
        ...(data.iconName !== undefined ? { iconName: data.iconName.trim() || 'bx-tag' } : {}),
      },
      select: {
        id: true,
        name: true,
        slug: true,
        iconName: true,
        _count: { select: { items: { where: { status: 'ACTIVE' } } } },
      },
    });

    res.json({ message: 'Categoria atualizada com sucesso!', category });
  }

  async delete(req: Request, res: Response): Promise<void> {
    if (req.user?.role !== 'ADMIN') {
      throw new AppError('Apenas administradores podem excluir categorias.', 403);
    }

    const id = req.params.id as string;
    const existing = await prisma.category.findUnique({
      where: { id },
      include: { _count: { select: { items: true } } },
    });

    if (!existing) {
      throw new AppError('Categoria não encontrada.', 404);
    }

    if (existing._count.items > 0) {
      throw new AppError(
        `Não é possível excluir esta categoria pois existem ${existing._count.items} item(ns) vinculado(s) a ela.`,
        409
      );
    }

    await prisma.category.delete({ where: { id } });
    res.json({ message: 'Categoria excluída com sucesso!' });
  }
}
