import { Router } from 'express';
import { UserRole } from '@prisma/client';
import { BlockController } from '../controllers/block.controller';
import { authMiddleware, requireRole } from '../middlewares/auth.middleware';

const blockRoutes = Router();
const blockController = new BlockController();

blockRoutes.get('/', (req, res, next) => {
  blockController.listAll(req, res).catch(next);
});

blockRoutes.get('/:id', (req, res, next) => {
  blockController.getById(req, res).catch(next);
});

blockRoutes.post('/', authMiddleware, requireRole(UserRole.ADMIN), (req, res, next) => {
  blockController.create(req, res).catch(next);
});

blockRoutes.put('/:id', authMiddleware, requireRole(UserRole.ADMIN), (req, res, next) => {
  blockController.update(req, res).catch(next);
});

blockRoutes.delete('/:id', authMiddleware, requireRole(UserRole.ADMIN), (req, res, next) => {
  blockController.delete(req, res).catch(next);
});

export { blockRoutes };
