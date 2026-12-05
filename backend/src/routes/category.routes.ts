import { Router } from 'express';
import { UserRole } from '@prisma/client';
import { CategoryController } from '../controllers/category.controller';
import { authMiddleware, requireRole } from '../middlewares/auth.middleware';

const categoryRoutes = Router();
const categoryController = new CategoryController();

categoryRoutes.get('/', (req, res, next) => {
  categoryController.listAll(req, res).catch(next);
});

categoryRoutes.get('/:slug', (req, res, next) => {
  categoryController.getBySlug(req, res).catch(next);
});

categoryRoutes.post('/', authMiddleware, requireRole(UserRole.ADMIN), (req, res, next) => {
  categoryController.create(req, res).catch(next);
});

categoryRoutes.put('/:id', authMiddleware, requireRole(UserRole.ADMIN), (req, res, next) => {
  categoryController.update(req, res).catch(next);
});

categoryRoutes.delete('/:id', authMiddleware, requireRole(UserRole.ADMIN), (req, res, next) => {
  categoryController.delete(req, res).catch(next);
});

export { categoryRoutes };
