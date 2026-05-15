import { Router, type IRouter } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { supabase } from '../lib/supabase';
import { authMiddleware } from '../middleware/auth';
import { tenantMiddleware } from '../middleware/tenant';

const router: IRouter = Router();

router.use(authMiddleware, tenantMiddleware);

// GET /v1/pricing/market-price?colorwayId=X&sizeUs=Y
router.get('/market-price', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { colorwayId, sizeUs } = req.query as { colorwayId?: string; sizeUs?: string };

    if (!colorwayId || !sizeUs) {
      res.status(422).json({ success: false, error: 'colorwayId and sizeUs are required', code: 'VALIDATION_ERROR' });
      return;
    }

    const { data } = await supabase
      .from('market_price_snapshot')
      .select('priceNgn, pricedAt, source')
      .eq('colorwayId', colorwayId)
      .eq('sizeUs', parseFloat(sizeUs))
      .order('pricedAt', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!data) {
      res.json({ success: true, data: null });
      return;
    }

    res.json({ success: true, data });
  } catch (err) { next(err); }
});

export default router;
