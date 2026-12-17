import { Router, type IRouter } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { authMiddleware } from '../middleware/auth';
import { tenantMiddleware } from '../middleware/tenant';
import { requirePermission } from '../middleware/rbac';
import { PERM } from '../lib/permissions';
import { pairService } from '../services/pair.service';
import { itemLimitProblem } from '../services/plan.service';

const router: IRouter = Router();

router.use(authMiddleware, tenantMiddleware);

// GET /inventory/pairs
router.get(
  '/',
  requirePermission(PERM.INVENTORY_READ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query;
      const result = await pairService.list(req.tenant.id, {
        search:          q['search'] as string | undefined,
        status:          q['status'] as string | undefined,
        statuses:        q['statuses'] ? String(q['statuses']).split(',') : undefined,
        brandId:         q['brandId'] as string | undefined,
        modelId:         q['modelId'] as string | undefined,
        colorwayId:      q['colorwayId'] as string | undefined,
        conditionGrade:  q['conditionGrade'] as string | undefined,
        conditionGrades: q['conditionGrades'] ? String(q['conditionGrades']).split(',') : undefined,
        sizeUs:          q['sizeUs'] ? Number(q['sizeUs']) : undefined,
        sizeUsMin:       q['sizeUsMin'] ? Number(q['sizeUsMin']) : undefined,
        sizeUsMax:       q['sizeUsMax'] ? Number(q['sizeUsMax']) : undefined,
        askingPriceMin:  q['askingPriceMin'] ? Number(q['askingPriceMin']) : undefined,
        askingPriceMax:  q['askingPriceMax'] ? Number(q['askingPriceMax']) : undefined,
        daysHeldMin:     q['daysHeldMin'] ? Number(q['daysHeldMin']) : undefined,
        daysHeldMax:     q['daysHeldMax'] ? Number(q['daysHeldMax']) : undefined,
        sourceId:        q['sourceId'] as string | undefined,
        sourceIds:       q['sourceIds'] ? String(q['sourceIds']).split(',') : undefined,
        photosNeeded:    q['photosNeeded'] === 'true',
        sort:            q['sort'] as string | undefined,
        page:            q['page'] ? Number(q['page']) : undefined,
        per_page:        q['per_page'] ? Number(q['per_page']) : undefined,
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
  requirePermission(PERM.INVENTORY_WRITE),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as Record<string, unknown>;

      const limitProblem = await itemLimitProblem(req.tenant.id, req.tenant.plan);
      if (limitProblem) {
        res.status(402).json({ success: false, error: limitProblem, code: 'PLAN_LIMIT_REACHED' });
        return;
      }

      // A product variant (Products page), a catalogue colorway (sneaker mode) or a name (generic mode)
      if (!body['colorwayId'] && !body['variantName'] && !body['variantId']) {
        res.status(422).json({
          success: false,
          error: 'Either variantId, colorwayId or variantName is required',
          code: 'VALIDATION_ERROR',
        });
        return;
      }
      const baseRequired = ['sourceId', 'conditionGrade', 'conditionScore', 'costPrice', 'askingPrice'];
      const missing = baseRequired.filter((k) => body[k] === undefined);
      if (missing.length) {
        res.status(422).json({
          success: false,
          error: `Missing required fields: ${missing.join(', ')}`,
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      const pair = await pairService.create(req.tenant.id, req.user.id, {
        colorwayId:     body['colorwayId'] !== undefined ? String(body['colorwayId']) : undefined,
        variantName:    body['variantName'] !== undefined ? String(body['variantName']) : undefined,
        variantId:      body['variantId'] !== undefined ? String(body['variantId']) : undefined,
        sourceId:       String(body['sourceId']),
        sizeUs:         body['sizeUs'] !== undefined ? Number(body['sizeUs']) : 1,
        sizeUk:         body['sizeUk'] !== undefined ? Number(body['sizeUk']) : undefined,
        sizeEu:         body['sizeEu'] !== undefined ? Number(body['sizeEu']) : undefined,
        conditionGrade: String(body['conditionGrade']),
        conditionScore: Number(body['conditionScore']),
        boxIncluded:    body['boxIncluded'] !== undefined ? Boolean(body['boxIncluded']) : undefined,
        extraLaces:     body['extraLaces'] !== undefined ? Boolean(body['extraLaces']) : undefined,
        conditionNotes: body['conditionNotes'] !== undefined ? String(body['conditionNotes']) : undefined,
        costPrice:      Number(body['costPrice']),
        askingPrice:    Number(body['askingPrice']),
        acquiredAt:     body['acquiredAt'] !== undefined ? String(body['acquiredAt']) : undefined,
      });

      res.status(201).json({ success: true, data: pair });
    } catch (err) {
      next(err);
    }
  },
);

// PATCH /inventory/pairs/bulk
router.patch(
  '/bulk',
  requirePermission(PERM.INVENTORY_WRITE),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as Record<string, unknown>;
      const pairIds = body['pairIds'];
      if (!Array.isArray(pairIds) || pairIds.length === 0) {
        res.status(422).json({ success: false, error: 'pairIds array is required', code: 'VALIDATION_ERROR' });
        return;
      }
      const patch = (body['patch'] ?? {}) as Record<string, unknown>;
      const result = await pairService.bulkUpdate(req.tenant.id, req.user.id, pairIds as string[], {
        askingPrice: patch['askingPrice'] !== undefined ? Number(patch['askingPrice']) : undefined,
        status:      patch['status'] !== undefined ? String(patch['status']) : undefined,
        sourceId:    patch['sourceId'] !== undefined ? String(patch['sourceId']) : undefined,
      });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

// GET /inventory/pairs/:id
router.get(
  '/:id',
  requirePermission(PERM.INVENTORY_READ),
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
  requirePermission(PERM.INVENTORY_WRITE),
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

// PATCH /inventory/pairs/:id/condition — condition-only update for staff with condition:write
router.patch(
  '/:id/condition',
  requirePermission(PERM.CONDITION_WRITE),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as Record<string, unknown>;
      if (!body['conditionGrade'] || body['conditionScore'] === undefined) {
        res.status(422).json({ success: false, error: 'conditionGrade and conditionScore are required', code: 'VALIDATION_ERROR' });
        return;
      }
      const pair = await pairService.updateCondition(req.tenant.id, req.params['id']!, req.user.id, {
        conditionGrade: String(body['conditionGrade']),
        conditionScore: Number(body['conditionScore']),
        conditionNotes: body['conditionNotes'] !== undefined ? String(body['conditionNotes']) : undefined,
      });
      res.json({ success: true, data: pair });
    } catch (err) {
      next(err);
    }
  },
);

// DELETE /inventory/pairs/:id — hard delete; 409 if pair has order history
router.delete(
  '/:id',
  requirePermission(PERM.INVENTORY_DELETE),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await pairService.deletePair(req.tenant.id, req.params['id']!);
      res.json({ success: true, data: { id: req.params['id'] } });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
