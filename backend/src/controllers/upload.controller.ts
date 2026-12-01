import { Request, Response } from 'express';
import multer from 'multer';
import { CloudinaryService } from '../services/cloudinary.service';
import { CLOUDINARY_FOLDERS, CloudinaryFolder } from '../config/cloudinary';
import { AppError } from '../middlewares/error.middleware';

// Armazena arquivos em memória para envio direto em stream ao Cloudinary
const storage = multer.memoryStorage();

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export interface ImageValidationResult {
  valid: boolean;
  format?: 'jpeg' | 'png' | 'webp';
  mimeType?: string;
  error?: string;
}

/**
 * SEC-04 & SEC-09: Validação estrita de Magic Bytes para prevenir XSS via SVG e upload malicioso
 * JPEG: FF D8 FF
 * PNG: 89 50 4E 47
 * WebP: RIFF (bytes 0-3) + WEBP (bytes 8-11)
 */
export function validateImageBuffer(buffer: Buffer): ImageValidationResult {
  if (!buffer || buffer.length < 12) {
    return { valid: false, error: 'Arquivo vazio ou buffer de imagem corrompido.' };
  }

  // Reforço de limite de 5MB no buffer de payload
  if (buffer.length > 5 * 1024 * 1024) {
    return { valid: false, error: 'O tamanho do arquivo excede o limite máximo permitido de 5MB.' };
  }

  // Bloqueio rigoroso de SVG/XML (prevenção contra Stored XSS)
  const headerPreview = buffer.slice(0, 200).toString('utf8').trim().toLowerCase();
  if (
    headerPreview.startsWith('<svg') ||
    headerPreview.startsWith('<?xml') ||
    headerPreview.includes('<svg') ||
    headerPreview.includes('xmlns="http://www.w3.org/2000/svg"')
  ) {
    return { valid: false, error: 'Arquivos SVG não são permitidos por motivos de segurança contra XSS.' };
  }

  // Validação JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { valid: true, format: 'jpeg', mimeType: 'image/jpeg' };
  }

  // Validação PNG: 89 50 4E 47 (0x89, 'P', 'N', 'G')
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return { valid: true, format: 'png', mimeType: 'image/png' };
  }

  // Validação WebP: 'RIFF' nos primeiros 4 bytes e 'WEBP' nos bytes 8..11
  if (
    buffer[0] === 0x52 && // R
    buffer[1] === 0x49 && // I
    buffer[2] === 0x46 && // F
    buffer[3] === 0x46 && // F
    buffer[8] === 0x57 && // W
    buffer[9] === 0x45 && // E
    buffer[10] === 0x42 && // B
    buffer[11] === 0x50 // P
  ) {
    return { valid: true, format: 'webp', mimeType: 'image/webp' };
  }

  return {
    valid: false,
    error: 'Assinatura binária do arquivo (magic bytes) inválida. Aceita-se apenas JPEG, PNG ou WebP legítimos.',
  };
}

export const uploadMiddleware = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // Limite estrito de 5MB
  },
  fileFilter: (_req, file, cb) => {
    // Rejeição imediata no nível Multer para SVG e tipos não permitidos
    if (file.mimetype === 'image/svg+xml') {
      return cb(new AppError('Arquivos SVG não são permitidos por motivos de segurança.', 400, 'INVALID_FILE_TYPE'));
    }
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new AppError('Apenas arquivos de imagem (JPEG, PNG e WebP) são permitidos.', 400, 'INVALID_FILE_TYPE'));
    }
  },
});

export class UploadController {
  static async uploadImage(req: Request, res: Response): Promise<void> {
    try {
      if (!req.file) {
        res.status(400).json({
          code: 'INVALID_FILE_TYPE',
          message: 'Nenhum arquivo de imagem foi enviado no campo "file" ou "image".',
        });
        return;
      }

      // Validação real de magic bytes no buffer recebido
      const validation = validateImageBuffer(req.file.buffer);
      if (!validation.valid) {
        res.status(400).json({
          code: 'INVALID_FILE_TYPE',
          message: validation.error || 'Formato de imagem inválido.',
        });
        return;
      }

      const targetCategory = (req.body.folder || 'items').toLowerCase();
      let folder: CloudinaryFolder = CLOUDINARY_FOLDERS.ITEMS;

      if (targetCategory === 'users' || targetCategory === 'avatar') {
        folder = CLOUDINARY_FOLDERS.USERS;
      } else if (targetCategory === 'banners' || targetCategory === 'banner') {
        folder = CLOUDINARY_FOLDERS.BANNERS;
      } else if (targetCategory === 'brands' || targetCategory === 'brand') {
        folder = CLOUDINARY_FOLDERS.BRANDS;
      }

      // Upload do buffer para o Cloudinary
      const result = await CloudinaryService.uploadBuffer(req.file.buffer, folder);

      // URLs otimizadas para carregamento a 60fps no frontend
      const optimizedUrl = CloudinaryService.getOptimizedImageUrl(result.secure_url);
      const thumbnailUrl = CloudinaryService.getThumbnailUrl(result.secure_url);

      res.status(201).json({
        message: 'Upload concluído com sucesso!',
        url: result.secure_url,
        optimizedUrl,
        thumbnailUrl,
        publicId: result.public_id,
        format: result.format,
        width: result.width,
        height: result.height,
        bytes: result.bytes,
      });
    } catch (error: any) {
      console.error('Erro no upload de imagem:', error);
      res.status(500).json({
        code: 'UPLOAD_FAILED',
        message: error.message || 'Falha ao processar o upload no Cloudinary.',
      });
    }
  }
}
