import type { RequestHandler } from 'express';
import multer from 'multer';

import AppError from '../errors/AppError';
import { ALLOWED_IMAGE_MIME_TYPES, MAX_IMAGE_SIZE_BYTES } from '../utils/r2Storage';

const memoryUploader = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: 1
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      cb(new AppError(400, 'Only JPEG, PNG, WebP, and AVIF image files are allowed.'));
      return;
    }
    cb(null, true);
  }
});

export const uploadSingleImage = (fieldName = 'file'): RequestHandler => {
  const middleware = memoryUploader.single(fieldName);

  return (req, res, next) => {
    middleware(req, res, (error: unknown) => {
      if (!error) {
        next();
        return;
      }

      if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
          next(new AppError(400, 'Image size must be 5 MB or smaller.'));
          return;
        }
        next(new AppError(400, `Upload error: ${error.message}`));
        return;
      }

      next(error);
    });
  };
};
