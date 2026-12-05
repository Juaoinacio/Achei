import { Router } from 'express';
import { UserRole } from '@prisma/client';
import { AdminController } from '../controllers/admin.controller';
import { authMiddleware, requireRole } from '../middlewares/auth.middleware';

const adminRoutes = Router();
const adminController = new AdminController();

adminRoutes.get(
  '/stats',
  authMiddleware,
  requireRole(UserRole.ADMIN, UserRole.STAFF_PORTARIA),
  (req, res, next) => {
    adminController.getStats(req, res).catch(next);
  }
);

adminRoutes.get('/users', authMiddleware, requireRole(UserRole.ADMIN), (req, res, next) => {
  adminController.listUsers(req, res).catch(next);
});

adminRoutes.post('/staff', authMiddleware, requireRole(UserRole.ADMIN), (req, res, next) => {
  adminController.createStaff(req, res).catch(next);
});

adminRoutes.patch('/users/:id/role', authMiddleware, requireRole(UserRole.ADMIN), (req, res, next) => {
  adminController.updateUserRole(req, res).catch(next);
});

export { adminRoutes };
