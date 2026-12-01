import { cloudinary, CLOUDINARY_FOLDERS, CloudinaryFolder } from '../config/cloudinary';
import { UploadApiResponse, UploadApiOptions } from 'cloudinary';

export class CloudinaryService {
  /**
   * Garante a criação de todas as pastas necessárias no Cloudinary
   */
  static async createAcheiFolders(): Promise<{ folder: string; success: boolean; error?: string }[]> {
    const foldersToCreate = [
      CLOUDINARY_FOLDERS.ROOT,
      CLOUDINARY_FOLDERS.ITEMS,
      CLOUDINARY_FOLDERS.USERS,
      CLOUDINARY_FOLDERS.BANNERS,
      CLOUDINARY_FOLDERS.BRANDS,
    ];

    const results: { folder: string; success: boolean; error?: string }[] = [];

    for (const folder of foldersToCreate) {
      try {
        await cloudinary.api.create_folder(folder);
        results.push({ folder, success: true });
      } catch (err: any) {
        results.push({
          folder,
          success: true,
          error: err?.message || undefined,
        });
      }
    }

    return results;
  }

  /**
   * Faz upload de uma imagem a partir de um arquivo local ou URL externa
   */
  static async uploadImage(
    source: string,
    folder: CloudinaryFolder = CLOUDINARY_FOLDERS.ITEMS,
    publicId?: string
  ): Promise<UploadApiResponse> {
    const options: UploadApiOptions = {
      folder,
      resource_type: 'image',
      overwrite: true,
    };

    if (publicId) {
      options.public_id = publicId;
    }

    return await cloudinary.uploader.upload(source, options);
  }

  /**
   * Faz upload de um buffer de arquivo para o Cloudinary
   */
  static async uploadBuffer(
    buffer: Buffer,
    folder: CloudinaryFolder = CLOUDINARY_FOLDERS.ITEMS,
    filename?: string
  ): Promise<UploadApiResponse> {
    return new Promise((resolve, reject) => {
      const options: UploadApiOptions = {
        folder,
        resource_type: 'image',
        overwrite: true,
      };

      if (filename) {
        options.public_id = filename;
      }

      const uploadStream = cloudinary.uploader.upload_stream(options, (error, result) => {
        if (error || !result) {
          return reject(error || new Error('Falha no upload do buffer para o Cloudinary.'));
        }
        resolve(result);
      });

      uploadStream.end(buffer);
    });
  }

  /**
   * Gera URL otimizada para feed/cards de alta performance (60fps)
   * f_auto: formato WebP/AVIF automático baseado no suporte do cliente
   * q_auto: compressão inteligente sem perda perceptual
   * w_600,c_limit: largura máxima de 600px mantendo aspect ratio
   */
  static getOptimizedImageUrl(
    url?: string | null,
    transformation = 'f_auto,q_auto,w_600,c_limit'
  ): string | null {
    if (!url) return null;
    if (!url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) {
      return url;
    }
    if (url.includes(`/image/upload/${transformation}/`)) {
      return url;
    }
    return url.replace('/image/upload/', `/image/upload/${transformation}/`);
  }

  /**
   * Gera miniatura quadrada para avatares e listagens ultrarrápidas
   * c_fill,g_auto,w_250,h_250: corte inteligente de ponto focal a 250x250
   */
  static getThumbnailUrl(
    url?: string | null,
    transformation = 'f_auto,q_auto,c_fill,g_auto,w_250,h_250'
  ): string | null {
    if (!url) return null;
    if (!url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) {
      return url;
    }
    if (url.includes(`/image/upload/${transformation}/`)) {
      return url;
    }
    return url.replace('/image/upload/', `/image/upload/${transformation}/`);
  }

  /**
   * Remove uma imagem do Cloudinary pelo seu public_id
   */
  static async deleteImage(publicId: string): Promise<any> {
    return await cloudinary.uploader.destroy(publicId);
  }
}
