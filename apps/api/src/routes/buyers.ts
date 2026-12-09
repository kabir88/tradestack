import { Router, type IRouter } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { supabase } from '../lib/supabase';
import { authMiddleware } from '../middleware/auth';
import { tenantMiddleware } from '../middleware/tenant';
import { requirePermission } from '../middleware/rbac';
import { PERM } from '../lib/permissions';
import { normalisePhone } from '../lib/locale';

const router: IRouter = Router();

router.use(authMiddleware, tenantMiddleware);

// GET /v1/buyers — list all buyers for this tenant
router.get('/', requirePermission(PERM.BUYERS_READ), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { data, error } = await supabase
      .from('buyer')
      .select('id, name, whatsappNumber, email, instagramHandle, businessName, city, tier, creditLimit, currentBalance, totalPurchases, notes, isActive, createdAt')
      .eq('tenantId', req.tenant.id)
      .order('createdAt', { ascending: false });

    if (error) throw error;
    res.json({ success: true, data: data ?? [] });
  } catch (err) { next(err); }
});

// GET /v1/buyers/:id — single buyer with recent orders
router.get('/:id', requirePermission(PERM.BUYERS_READ), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { data: buyer, error } = await supabase
      .from('buyer')
      .select('*')
      .eq('id', req.params['id']!)
      .eq('tenantId', req.tenant.id)
      .maybeSingle();

    if (error) throw error;
    if (!buyer) {
      res.status(404).json({ success: false, error: 'Buyer not found', code: 'NOT_FOUND' });
      return;
    }

    const { data: orders } = await supabase
      .from('order')
      .select('id, status, totalAmount, placedAt, confirmedAt, paidAt')
      .eq('buyerId', req.params['id']!)
      .eq('tenantId', req.tenant.id)
      .order('placedAt', { ascending: false })
      .limit(20);

    res.json({ success: true, data: { ...buyer, orders: orders ?? [] } });
  } catch (err) { next(err); }
});

// POST /v1/buyers — manually create a buyer
router.post('/', requirePermission(PERM.BUYERS_WRITE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body as Record<string, unknown>;

    if (!body['name'] || !body['whatsappNumber']) {
      res.status(422).json({ success: false, error: 'name and whatsappNumber are required', code: 'VALIDATION_ERROR' });
      return;
    }

    const whatsappNumber = normalisePhone(String(body['whatsappNumber']), req.tenant.settings.country);
    if (whatsappNumber.length < 8) {
      res.status(422).json({ success: false, error: 'Enter a valid WhatsApp number', code: 'VALIDATION_ERROR' });
      return;
    }

    const { data: existing } = await supabase
      .from('buyer')
      .select('id')
      .eq('tenantId', req.tenant.id)
      .eq('whatsappNumber', whatsappNumber)
      .maybeSingle();

    if (existing) {
      res.status(409).json({ success: false, error: 'A buyer with this WhatsApp number already exists', code: 'DUPLICATE' });
      return;
    }

    const { data: buyer, error } = await supabase
      .from('buyer')
      .insert({
        tenantId: req.tenant.id,
        name: String(body['name']),
        whatsappNumber,
        email: body['email'] ? String(body['email']) : null,
        instagramHandle: body['instagramHandle'] ? String(body['instagramHandle']) : null,
        businessName: body['businessName'] ? String(body['businessName']) : null,
        city: body['city'] ? String(body['city']) : null,
        notes: body['notes'] ? String(body['notes']) : null,
        updatedAt: new Date().toISOString(),
      })
      .select()
      .single();

    if (error || !buyer) throw error ?? new Error('Insert failed');
    res.status(201).json({ success: true, data: buyer });
  } catch (err) { next(err); }
});

// PATCH /v1/buyers/:id — update notes, tier, credit limit, etc.
router.patch('/:id', requirePermission(PERM.BUYERS_WRITE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body as Record<string, unknown>;
    const allowed = ['name', 'email', 'instagramHandle', 'businessName', 'city', 'tier', 'creditLimit', 'notes', 'isActive'];
    const patch: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    for (const key of allowed) {
      if (body[key] !== undefined) patch[key] = body[key];
    }

    const { data: buyer, error } = await supabase
      .from('buyer')
      .update(patch)
      .eq('id', req.params['id']!)
      .eq('tenantId', req.tenant.id)
      .select()
      .single();

    if (error || !buyer) {
      res.status(404).json({ success: false, error: 'Buyer not found', code: 'NOT_FOUND' });
      return;
    }
    res.json({ success: true, data: buyer });
  } catch (err) { next(err); }
});

export default router;
