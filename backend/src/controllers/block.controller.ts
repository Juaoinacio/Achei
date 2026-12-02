import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { AppError } from '../middlewares/error.middleware';

const blockSchema = z.object({
  name: z.string().min(2, 'O nome do bloco deve ter no mínimo 2 caracteres.').max(80),
  description: z.string().max(255).nullable().optional(),
  campus: z.string().min(2).max(120).optional(),
});

export class BlockController {
  async listAll(_req: Request, res: Response): Promise<void> {
    const blocks = await prisma.campusBlock.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        description: true,
        campus: true,
        _count: {
          select: {
            items: {
              where: { status: 'ACTIVE' },
            },
          },
        },
      },
    });

    res.json(blocks);
  }

  async getById(req: Request, res: Response): Promise<void> {
    const id = req.params.id as string;

    const block = await prisma.campusBlock.findUnique({
      where: { id },
      include: {
        items: {
          where: { status: 'ACTIVE' },
          take: 10,
          orderBy: { createdAt: 'desc' },
          include: {
            category: true,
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

    if (!block) {
      throw new AppError('Bloco não encontrado.', 404);
    }

    res.json(block);
  }

  async create(req: Request, res: Response): Promise<void> {
    if (req.user?.role !== 'ADMIN') {
      throw new AppError('Apenas administradores podem cadastrar blocos.', 403);
    }

    const data = blockSchema.parse(req.body);
    const nameTrimmed = data.name.trim();

    const existing = await prisma.campusBlock.findFirst({
      where: { name: { equals: nameTrimmed, mode: 'insensitive' } },
    });
    if (existing) {
      throw new AppError('Já existe um bloco cadastrado com este nome.', 409);
    }

    const block = await prisma.campusBlock.create({
      data: {
        name: nameTrimmed,
        description: data.description?.trim() || null,
        campus: data.campus?.trim() || 'Campus Chapecó - Sede',
      },
      select: {
        id: true,
        name: true,
        description: true,
        campus: true,
        _count: { select: { items: { where: { status: 'ACTIVE' } } } },
      },
    });

    res.status(201).json({ message: 'Bloco cadastrado com sucesso!', block });
  }

  async update(req: Request, res: Response): Promise<void> {
    if (req.user?.role !== 'ADMIN') {
      throw new AppError('Apenas administradores podem editar blocos.', 403);
    }

    const id = req.params.id as string;
    const data = blockSchema.partial().parse(req.body);

    const existing = await prisma.campusBlock.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Bloco não encontrado.', 404);
    }

    if (data.name) {
      const duplicate = await prisma.campusBlock.findFirst({
        where: {
          name: { equals: data.name.trim(), mode: 'insensitive' },
          id: { not: id },
        },
      });
      if (duplicate) {
        throw new AppError('Já existe outro bloco com este nome.', 409);
      }
    }

    const block = await prisma.campusBlock.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name.trim() } : {}),
        ...(data.description !== undefined ? { description: data.description?.trim() || null } : {}),
        ...(data.campus !== undefined ? { campus: data.campus.trim() } : {}),
      },
      select: {
        id: true,
        name: true,
        description: true,
        campus: true,
        _count: { select: { items: { where: { status: 'ACTIVE' } } } },
      },
    });

    res.json({ message: 'Bloco atualizado com sucesso!', block });
  }

  async delete(req: Request, res: Response): Promise<void> {
    if (req.user?.role !== 'ADMIN') {
      throw new AppError('Apenas administradores podem excluir blocos.', 403);
    }

    const id = req.params.id as string;
    const existing = await prisma.campusBlock.findUnique({
      where: { id },
      include: { _count: { select: { items: true } } },
    });

    if (!existing) {
      throw new AppError('Bloco não encontrado.', 404);
    }

    if (existing._count.items > 0) {
      throw new AppError(
        `Não é possível excluir este bloco pois existem ${existing._count.items} item(ns) vinculado(s) a ele.`,
        409
      );
    }

    await prisma.campusBlock.delete({ where: { id } });
    res.json({ message: 'Bloco excluído com sucesso!' });
  }
}
