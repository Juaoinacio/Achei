import { Router } from 'express';
import { authRoutes } from './auth.routes';
import { userRoutes } from './user.routes';
import { blockRoutes } from './block.routes';
import { categoryRoutes } from './category.routes';
import { itemRoutes } from './item.routes';
import { hintRoutes } from './hint.routes';
import { claimRoutes } from './claim.routes';
import { badgeRoutes } from './badge.routes';
import { uploadRoutes } from './upload.routes';
import { courseRoutes } from './course.routes';
import { adminRoutes } from './admin.routes';

const apiRoutes = Router();

apiRoutes.use('/auth', authRoutes);
apiRoutes.use('/users', userRoutes);
apiRoutes.use('/blocks', blockRoutes);
apiRoutes.use('/categories', categoryRoutes);
apiRoutes.use('/courses', courseRoutes);
apiRoutes.use('/items', itemRoutes);
apiRoutes.use('/hints', hintRoutes);
apiRoutes.use('/claims', claimRoutes);
apiRoutes.use('/upload', uploadRoutes);
apiRoutes.use('/admin', adminRoutes);
apiRoutes.use('/', badgeRoutes);

export { apiRoutes };
