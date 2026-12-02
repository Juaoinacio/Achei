import { Router } from 'express';
import { BlockController } from '../controllers/block.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

const blockRoutes = Router();
const blockController = new BlockController();

blockRoutes.get('/', (req, res, next) => {
  blockController.listAll(req, res).catch(next);
});

blockRoutes.get('/:id', (req, res, next) => {
  blockController.getById(req, res).catch(next);
});

blockRoutes.post('/', authMiddleware, (req, res, next) => {
  blockController.create(req, res).catch(next);
});

blockRoutes.put('/:id', authMiddleware, (req, res, next) => {
  blockController.update(req, res).catch(next);
});

blockRoutes.delete('/:id', authMiddleware, (req, res, next) => {
  blockController.delete(req, res).catch(next);
});

export { blockRoutes };
