import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

const adminRoutes = Router();
const adminController = new AdminController();

adminRoutes.get('/stats', authMiddleware, (req, res, next) => {
  adminController.getStats(req, res).catch(next);
});

adminRoutes.get('/users', authMiddleware, (req, res, next) => {
  adminController.listUsers(req, res).catch(next);
});

adminRoutes.post('/staff', authMiddleware, (req, res, next) => {
  adminController.createStaff(req, res).catch(next);
});

adminRoutes.patch('/users/:id/role', authMiddleware, (req, res, next) => {
  adminController.updateUserRole(req, res).catch(next);
});

export { adminRoutes };
