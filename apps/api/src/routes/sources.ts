import { Router, type IRouter } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { authMiddleware } from '../middleware/auth';
import { tenantMiddleware } from '../middleware/tenant';
import { requirePermission } from '../middleware/rbac';
import { PERM } from '../lib/permissions';
import { supabase } from '../lib/supabase';

const router: IRouter = Router();
router.use(authMiddleware, tenantMiddleware);

router.get('/', requirePermission(PERM.SOURCING_READ), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { data, error } = await supabase
      .from('source')
      .select('id, name, type, contactInfo')
      .eq('tenantId', req.tenant.id)
      .eq('isActive', true)
      .order('name');
    if (error) throw error;
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

router.post('/', requirePermission(PERM.SOURCING_WRITE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body as Record<string, unknown>;
    if (!body['name'] || !body['type']) {
      res.status(422).json({ success: false, error: 'name and type are required', code: 'VALIDATION_ERROR' });
      return;
    }
    const { data, error } = await supabase
      .from('source')
      .insert({
        tenantId: req.tenant.id,
        name: String(body['name']),
        type: String(body['type']),
        contactInfo: body['contactInfo'] ? String(body['contactInfo']) : null,
        notes: body['notes'] ? String(body['notes']) : null,
        updatedAt: new Date().toISOString(),
      })
      .select('id, name, type, contactInfo')
      .single();
    if (error) throw error;
    res.status(201).json({ success: true, data });
  } catch (err) { next(err); }
});

export default router;
