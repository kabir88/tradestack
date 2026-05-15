import { Router, type IRouter } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { supabase } from '../lib/supabase';
import { authMiddleware } from '../middleware/auth';
import { tenantMiddleware } from '../middleware/tenant';
import { requirePermission } from '../middleware/rbac';
import type { AppError } from '../middleware/error';

const router: IRouter = Router();

router.use(authMiddleware, tenantMiddleware);

function appError(message: string, statusCode: number, code: string): AppError {
  const err = new Error(message) as AppError;
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

// POST /v1/certificates/generate/:pairId
router.post(
  '/generate/:pairId',
  requirePermission('inventory:write'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { pairId } = req.params;

      const { data: pair } = await supabase
        .from('pair')
        .select('id, internalRef, tenantId')
        .eq('id', pairId)
        .eq('tenantId', req.tenant.id)
        .maybeSingle();

      if (!pair) throw appError('Pair not found', 404, 'NOT_FOUND');

      // Mark pair as authenticated
      await supabase
        .from('pair')
        .update({ isAuthenticated: true, updatedAt: new Date().toISOString() })
        .eq('id', pairId);

      // Generate a share token for the certificate (simple UUID-based)
      const shareToken = crypto.randomUUID();
      const { data: cert, error } = await supabase
        .from('auth_certificate')
        .insert({
          pairId,
          tenantId: req.tenant.id,
          issuedById: req.user.id,
          shareToken,
          issuedAt: new Date().toISOString(),
        })
        .select('id, shareToken, issuedAt')
        .single();

      if (error) throw appError('Failed to generate certificate', 500, 'DB_ERROR');

      res.json({ success: true, data: cert });
    } catch (err) { next(err); }
  },
);

export default router;
