import { Router, type IRouter } from 'express';
import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { authMiddleware } from '../middleware/auth';
import { tenantMiddleware } from '../middleware/tenant';
import { requirePermission } from '../middleware/rbac';
import { PERM } from '../lib/permissions';
import { photoService } from '../services/photo.service';
import type { PhotoAngle } from '../types/kicksvault.types';

const VALID_ANGLES: PhotoAngle[] = [
  'BOX_LABEL', 'TONGUE_TAG', 'OUTSOLE', 'MIDSOLE_PROFILE', 'TOE_BOX',
  'HEEL', 'LACE_TAG', 'UV_INSOLE', 'OVERVIEW_LEFT', 'OVERVIEW_RIGHT', 'DETAIL',
];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 10 },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, and WebP images are allowed'));
    }
  },
});

const router: IRouter = Router({ mergeParams: true });

router.use(authMiddleware, tenantMiddleware);

// POST /inventory/pairs/:id/photos
router.post(
  '/',
  requirePermission(PERM.PHOTOS_WRITE),
  upload.array('photos', 10),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const files = req.files as Express.Multer.File[] | undefined;
      if (!files?.length) {
        res.status(422).json({ success: false, error: 'No photos uploaded', code: 'VALIDATION_ERROR' });
        return;
      }

      let angles: PhotoAngle[];
      let isAuthPhotos: boolean[];

      try {
        angles = JSON.parse((req.body as Record<string, string>)['angles'] ?? '[]') as PhotoAngle[];
        isAuthPhotos = JSON.parse((req.body as Record<string, string>)['isAuthPhoto'] ?? '[]') as boolean[];
      } catch {
        res.status(422).json({ success: false, error: 'angles and isAuthPhoto must be valid JSON arrays', code: 'VALIDATION_ERROR' });
        return;
      }

      if (angles.length !== files.length) {
        res.status(422).json({ success: false, error: 'angles array must have one entry per photo', code: 'VALIDATION_ERROR' });
        return;
      }

      const invalidAngle = angles.find((a) => !VALID_ANGLES.includes(a));
      if (invalidAngle) {
        res.status(422).json({
          success: false,
          error: `Invalid angle "${invalidAngle}". Valid: ${VALID_ANGLES.join(', ')}`,
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      const photos = await photoService.upload(
        req.tenant.id,
        req.params['id']!,
        files,
        angles,
        isAuthPhotos,
      );

      res.status(201).json({ success: true, data: photos });
    } catch (err) {
      next(err);
    }
  },
);

// DELETE /inventory/pairs/:id/photos/:photoId
router.delete(
  '/:photoId',
  requirePermission(PERM.PHOTOS_WRITE),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await photoService.delete(req.tenant.id, req.params['id']!, req.params['photoId']!);
      res.json({ success: true, data: null });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
