import { Router, type IRouter } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { authMiddleware } from '../middleware/auth';
import { tenantMiddleware } from '../middleware/tenant';
import { supabase } from '../lib/supabase';

const router: IRouter = Router();
router.use(authMiddleware, tenantMiddleware);

router.get('/brands', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { data, error } = await supabase.from('brand').select('id, name, slug').order('name');
    if (error) throw error;
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

router.get('/models', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const brandId = req.query['brandId'] as string | undefined;
    let query = supabase.from('model').select('id, name, brandId').eq('isActive', true).order('name');
    if (brandId) query = query.eq('brandId', brandId);
    const { data, error } = await query;
    if (error) throw error;
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

router.get('/colorways', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const modelId = req.query['modelId'] as string | undefined;
    let query = supabase.from('colorway').select('id, name, officialSku, releaseYear, category').eq('isActive', true).order('name');
    if (modelId) query = query.eq('modelId', modelId);
    const { data, error } = await query;
    if (error) throw error;
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

export default router;
