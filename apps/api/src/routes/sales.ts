import { Router, type IRouter } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth';
import { tenantMiddleware } from '../middleware/tenant';
import { requirePermission } from '../middleware/rbac';
import { PERM } from '../lib/permissions';
import { MANUAL_PAYMENT_METHODS, priceSale, saleService } from '../services/sale.service';

const money = z.coerce.number().min(0).max(1_000_000_000_000);
const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();
const id = z.string().min(1).max(64);

const lineSchema = z.object({
  variantId: id.nullable().optional(),
  pairId: id.nullable().optional(),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(1_000_000).default(1),
  unitPrice: money.nullable().optional(),
  discount: money.nullable().optional(),
});

const paymentSchema = z.object({
  amount: z.coerce.number().positive('Payments must be more than zero').max(1_000_000_000_000),
  method: z.enum(MANUAL_PAYMENT_METHODS),
  reference: optionalText(120),
});

const saleSchema = z.object({
  lines: z.array(lineSchema).min(1, 'Add at least one item to the sale').max(200),
  orderDiscount: money.nullable().optional(),
  buyerId: id.nullable().optional(),
  customerName: optionalText(120),
  locationId: id.nullable().optional(),
  note: optionalText(1000),
  payments: z.array(paymentSchema).max(10).optional(),
});

const addPaymentSchema = paymentSchema.extend({
  note: optionalText(500),
  paidAt: z.string().datetime({ offset: true }).nullable().optional(),
});

function validation(res: Response, err: z.ZodError): void {
  const first = err.issues[0];
  const where = first?.path.length ? `${first.path.join('.')}: ` : '';
  res.status(422).json({ success: false, error: `${where}${first?.message ?? 'Invalid input'}`, code: 'VALIDATION_ERROR' });
}

// ── /v1/sales ───────────────────────────────────────────────────────────────
export const salesRouter: IRouter = Router();
salesRouter.use(authMiddleware, tenantMiddleware);

// Items that can be sold now: counted products with what's left, and available units.
salesRouter.get('/items', requirePermission(PERM.ORDERS_CONFIRM), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = req.query;
    const items = await saleService.sellable(
      req.tenant.id,
      typeof q['search'] === 'string' ? q['search'].slice(0, 100) : '',
      typeof q['locationId'] === 'string' && q['locationId'] ? q['locationId'] : null,
      q['limit'] ? Math.min(100, Math.max(1, Number(q['limit']) || 30)) : 30,
    );
    res.json({ success: true, data: items });
  } catch (err) { next(err); }
});

// Prices a sale without saving it (the Sell screen uses the same rules for its own preview).
salesRouter.post('/quote', requirePermission(PERM.ORDERS_CONFIRM), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = saleSchema.safeParse(req.body);
    if (!parsed.success) { validation(res, parsed.error); return; }
    const { payload, taxMode } = await priceSale(req.tenant, parsed.data);
    res.json({ success: true, data: { ...payload.totals, taxMode, lines: payload.lines } });
  } catch (err) { next(err); }
});

salesRouter.get('/', requirePermission(PERM.ORDERS_READ), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = req.query;
    const status = typeof q['paymentStatus'] === 'string' && ['UNPAID', 'PARTIAL', 'PAID', 'REFUNDED'].includes(q['paymentStatus'])
      ? q['paymentStatus'] : undefined;
    res.json({
      success: true,
      data: await saleService.list(req.tenant.id, {
        page: q['page'] ? Number(q['page']) : undefined,
        perPage: q['per_page'] ? Number(q['per_page']) : undefined,
        from: typeof q['from'] === 'string' ? q['from'] : undefined,
        to: typeof q['to'] === 'string' ? q['to'] : undefined,
        paymentStatus: status,
      }),
    });
  } catch (err) { next(err); }
});

salesRouter.post('/', requirePermission(PERM.ORDERS_CONFIRM), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = saleSchema.safeParse(req.body);
    if (!parsed.success) { validation(res, parsed.error); return; }
    const created = await saleService.create(req.tenant, req.user.id, parsed.data);
    res.status(201).json({ success: true, data: await saleService.get(req.tenant.id, created.id) });
  } catch (err) { next(err); }
});

// Works for any order (in-store or portal): the receipt / order detail with payments.
salesRouter.get('/:id', requirePermission(PERM.ORDERS_READ), async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json({ success: true, data: await saleService.get(req.tenant.id, String(req.params['id'])) });
  } catch (err) { next(err); }
});

salesRouter.post('/:id/payments', requirePermission(PERM.ORDERS_CONFIRM), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = addPaymentSchema.safeParse(req.body);
    if (!parsed.success) { validation(res, parsed.error); return; }
    const orderId = String(req.params['id']);
    await saleService.addPayment(req.tenant.id, req.user.id, orderId, parsed.data);
    res.status(201).json({ success: true, data: await saleService.get(req.tenant.id, orderId) });
  } catch (err) { next(err); }
});
