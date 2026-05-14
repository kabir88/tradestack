import { Router, type Request, type Response, type IRouter } from 'express';
import { supabase } from '../lib/supabase';

const router: IRouter = Router();

router.get('/health', async (_req: Request, res: Response) => {
  try {
    const { error } = await supabase.from('tenant').select('id', { count: 'exact', head: true });
    if (error) throw error;
    res.json({ success: true, data: { status: 'ok', db: 'connected', timestamp: new Date().toISOString() } });
  } catch {
    res.status(503).json({ success: false, error: 'Database unreachable', code: 'DB_UNAVAILABLE' });
  }
});

export default router;
