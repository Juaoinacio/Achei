import { Router } from 'express';
import { UploadController, uploadMiddleware } from '../controllers/upload.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { uploadRateLimiter } from '../middlewares/rateLimit.middleware';

const uploadRoutes = Router();

// SEC-04: authMiddleware obrigatório para upload + rate limit SEC-05
uploadRoutes.post(
  '/',
  authMiddleware,
  uploadRateLimiter,
  (req, res, next) => {
    // Permite que o campo multipart se chame tanto 'file' quanto 'image'
    uploadMiddleware.fields([
      { name: 'file', maxCount: 1 },
      { name: 'image', maxCount: 1 },
    ])(req, res, (err) => {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            code: 'FILE_TOO_LARGE',
            message: 'O arquivo enviado excede o limite máximo permitido de 5MB.',
            error: 'O arquivo enviado excede o limite máximo permitido de 5MB.',
          });
        }
        return res.status(err.statusCode || 400).json({
          code: err.code || 'INVALID_FILE_TYPE',
          message: err.message,
          error: err.message,
        });
      }
      // Normaliza req.file se veio em req.files
      const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
      if (files?.file?.[0]) {
        req.file = files.file[0];
      } else if (files?.image?.[0]) {
        req.file = files.image[0];
      }
      next();
    });
  },
  UploadController.uploadImage
);

export { uploadRoutes };
