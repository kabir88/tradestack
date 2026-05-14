import { Router, type IRouter } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { authMiddleware } from '../middleware/auth';
import { tenantMiddleware } from '../middleware/tenant';
import { requirePermission } from '../middleware/rbac';
import { pairService } from '../services/pair.service';

const router: IRouter = Router();

// All inventory routes require auth + tenant context
router.use(authMiddleware, tenantMiddleware);

// GET /inventory/pairs
router.get(
  '/',
  requirePermission('inventory:read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await pairService.list(req.tenant.id, {
        status: req.query['status'] as string | undefined,
        brandId: req.query['brandId'] as string | undefined,
        modelId: req.query['modelId'] as string | undefined,
        colorwayId: req.query['colorwayId'] as string | undefined,
        conditionGrade: req.query['conditionGrade'] as string | undefined,
        sizeUs: req.query['sizeUs'] ? Number(req.query['sizeUs']) : undefined,
        sort: req.query['sort'] as string | undefined,
        page: req.query['page'] ? Number(req.query['page']) : undefined,
        per_page: req.query['per_page'] ? Number(req.query['per_page']) : undefined,
      });
      res.json({ success: true, data: { pairs: result.data, pagination: result.pagination } });
    } catch (err) {
      next(err);
    }
  },
);

// POST /inventory/pairs
router.post(
  '/',
  requirePermission('inventory:write'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as Record<string, unknown>;
      const required = ['colorwayId', 'sourceId', 'sizeUs', 'conditionGrade', 'conditionScore', 'costPrice', 'askingPrice'];
      const missing = required.filter((k) => body[k] === undefined);

      if (missing.length) {
        res.status(422).json({
          success: false,
          error: `Missing required fields: ${missing.join(', ')}`,
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      const pair = await pairService.create(req.tenant.id, req.user.id, {
        colorwayId: String(body['colorwayId']),
        sourceId: String(body['sourceId']),
        sizeUs: Number(body['sizeUs']),
        sizeUk: body['sizeUk'] !== undefined ? Number(body['sizeUk']) : undefined,
        sizeEu: body['sizeEu'] !== undefined ? Number(body['sizeEu']) : undefined,
        conditionGrade: String(body['conditionGrade']),
        conditionScore: Number(body['conditionScore']),
        boxIncluded: body['boxIncluded'] !== undefined ? Boolean(body['boxIncluded']) : undefined,
        extraLaces: body['extraLaces'] !== undefined ? Boolean(body['extraLaces']) : undefined,
        conditionNotes: body['conditionNotes'] !== undefined ? String(body['conditionNotes']) : undefined,
        costPrice: Number(body['costPrice']),
        askingPrice: Number(body['askingPrice']),
        acquiredAt: body['acquiredAt'] !== undefined ? String(body['acquiredAt']) : undefined,
      });

      res.status(201).json({ success: true, data: pair });
    } catch (err) {
      next(err);
    }
  },
);

// GET /inventory/pairs/:id
router.get(
  '/:id',
  requirePermission('inventory:read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const pair = await pairService.getById(req.tenant.id, req.params['id']!);
      res.json({ success: true, data: pair });
    } catch (err) {
      next(err);
    }
  },
);

// PATCH /inventory/pairs/:id
router.patch(
  '/:id',
  requirePermission('inventory:write'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as Record<string, unknown>;
      const allowed = ['askingPrice', 'status', 'conditionGrade', 'conditionScore', 'conditionNotes', 'boxIncluded', 'extraLaces'];
      const patch: Record<string, unknown> = {};
      for (const key of allowed) {
        if (body[key] !== undefined) patch[key] = body[key];
      }

      const pair = await pairService.update(req.tenant.id, req.params['id']!, req.user.id, patch);
      res.json({ success: true, data: pair });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
