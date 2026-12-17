import { Router, type IRouter } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth';
import { tenantMiddleware } from '../middleware/tenant';
import { requirePermission } from '../middleware/rbac';
import { PERM } from '../lib/permissions';
import {
  locationService,
  productService,
  stockService,
  signedQuantity,
  type MovementType,
} from '../services/product.service';

const money = z.coerce.number().min(0).max(1_000_000_000_000);
const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();
const attributes = z.record(z.string().max(60), z.union([z.string().max(500), z.number(), z.boolean(), z.null()])).optional();

const variantSchema = z.object({
  name: z.string().trim().max(120).optional(),
  sku: optionalText(64),
  barcode: optionalText(64),
  attributes,
  costPrice: money.optional(),
  sellingPrice: money.optional(),
  reorderLevel: z.coerce.number().int().min(0).max(1_000_000).optional(),
  openingStock: z.coerce.number().int().min(0).max(10_000_000).optional(),
});

const productSchema = z.object({
  name: z.string().trim().min(1, 'Product name is required').max(200),
  description: optionalText(5000),
  category: optionalText(80),
  brand: optionalText(80),
  trackingMode: z.enum(['QUANTITY', 'SERIALIZED']).optional(),
  unit: z.string().trim().min(1).max(20).optional(),
  taxRate: z.coerce.number().min(0).max(100).nullable().optional(),
  attributes,
  locationId: z.string().max(64).nullable().optional(),
  variants: z.array(variantSchema).min(1, 'Add at least one variant').max(500),
});

const productPatchSchema = productSchema
  .omit({ variants: true, trackingMode: true, locationId: true })
  .partial()
  .extend({ isActive: z.boolean().optional() });

const variantPatchSchema = variantSchema.omit({ openingStock: true }).extend({ isActive: z.boolean().optional() });

const movementSchema = z.object({
  variantId: z.string().min(1).max(64),
  locationId: z.string().max(64).nullable().optional(),
  type: z.enum(['PURCHASE', 'RETURN', 'SALE', 'DAMAGE', 'ADJUSTMENT']),
  /** For ADJUSTMENT: the signed change. For the others: how many units (always positive). */
  quantity: z.coerce.number().int().refine((n) => n !== 0, 'Quantity must not be zero').refine((n) => Math.abs(n) <= 10_000_000, 'Quantity is too large'),
  unitCost: money.nullable().optional(),
  note: optionalText(500),
});

function validation(res: Response, err: z.ZodError): void {
  const first = err.issues[0];
  const where = first?.path.length ? `${first.path.join('.')}: ` : '';
  res.status(422).json({ success: false, error: `${where}${first?.message ?? 'Invalid input'}`, code: 'VALIDATION_ERROR' });
}

// ── /v1/products ────────────────────────────────────────────────────────────
export const productsRouter: IRouter = Router();
productsRouter.use(authMiddleware, tenantMiddleware);

productsRouter.get('/', requirePermission(PERM.INVENTORY_READ), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = req.query;
    const mode = q['trackingMode'];
    const result = await productService.list(req.tenant.id, {
      search: typeof q['search'] === 'string' ? q['search'] : undefined,
      category: typeof q['category'] === 'string' && q['category'] ? q['category'] : undefined,
      trackingMode: mode === 'QUANTITY' || mode === 'SERIALIZED' ? mode : undefined,
      lowStock: q['lowStock'] === 'true',
      archived: q['archived'] === 'true',
      page: q['page'] ? Number(q['page']) : undefined,
      perPage: q['per_page'] ? Number(q['per_page']) : undefined,
      sort: typeof q['sort'] === 'string' ? (q['sort'] as 'name') : undefined,
    });
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

productsRouter.get('/categories', requirePermission(PERM.INVENTORY_READ), async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json({ success: true, data: await productService.categories(req.tenant.id) });
  } catch (err) { next(err); }
});

productsRouter.get('/:id', requirePermission(PERM.INVENTORY_READ), async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json({ success: true, data: await productService.get(req.tenant.id, String(req.params['id'])) });
  } catch (err) { next(err); }
});

productsRouter.post('/', requirePermission(PERM.INVENTORY_WRITE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = productSchema.safeParse(req.body);
    if (!parsed.success) { validation(res, parsed.error); return; }
    const id = await productService.create(req.tenant.id, req.user.id, parsed.data);
    res.status(201).json({ success: true, data: await productService.get(req.tenant.id, id) });
  } catch (err) { next(err); }
});

productsRouter.patch('/:id', requirePermission(PERM.INVENTORY_WRITE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = productPatchSchema.safeParse(req.body);
    if (!parsed.success) { validation(res, parsed.error); return; }
    const product = await productService.update(req.tenant.id, String(req.params['id']), parsed.data);
    res.json({ success: true, data: product });
  } catch (err) { next(err); }
});

productsRouter.post('/:id/variants', requirePermission(PERM.INVENTORY_WRITE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = variantSchema.extend({ locationId: z.string().max(64).nullable().optional() }).safeParse(req.body);
    if (!parsed.success) { validation(res, parsed.error); return; }
    const { locationId, ...variant } = parsed.data;
    const created = await productService.addVariant(req.tenant.id, req.user.id, String(req.params['id']), variant, locationId);
    res.status(201).json({ success: true, data: created });
  } catch (err) { next(err); }
});

productsRouter.patch('/:id/variants/:variantId', requirePermission(PERM.INVENTORY_WRITE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = variantPatchSchema.safeParse(req.body);
    if (!parsed.success) { validation(res, parsed.error); return; }
    const updated = await productService.updateVariant(
      req.tenant.id, String(req.params['id']), String(req.params['variantId']), parsed.data,
    );
    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
});

// ── /v1/stock ───────────────────────────────────────────────────────────────
export const stockRouter: IRouter = Router();
stockRouter.use(authMiddleware, tenantMiddleware);

stockRouter.get('/movements', requirePermission(PERM.INVENTORY_READ), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = req.query;
    const result = await stockService.history(req.tenant.id, {
      variantId: typeof q['variantId'] === 'string' ? q['variantId'] : undefined,
      productId: typeof q['productId'] === 'string' ? q['productId'] : undefined,
      page: q['page'] ? Number(q['page']) : undefined,
      perPage: q['per_page'] ? Number(q['per_page']) : undefined,
    });
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

stockRouter.post('/movements', requirePermission(PERM.INVENTORY_WRITE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = movementSchema.safeParse(req.body);
    if (!parsed.success) { validation(res, parsed.error); return; }
    const m = parsed.data;
    const quantity = signedQuantity(m.type, m.quantity);
    if (quantity === null) {
      res.status(422).json({ success: false, error: 'Enter how many units as a positive number', code: 'VALIDATION_ERROR' });
      return;
    }
    const onHand = await stockService.record(req.tenant.id, req.user.id, {
      variantId: m.variantId,
      locationId: m.locationId ?? null,
      quantity,
      type: m.type as MovementType,
      unitCost: m.unitCost ?? null,
      note: m.note ?? null,
    });
    res.status(201).json({ success: true, data: { onHand } });
  } catch (err) { next(err); }
});

// ── /v1/locations ───────────────────────────────────────────────────────────
export const locationsRouter: IRouter = Router();
locationsRouter.use(authMiddleware, tenantMiddleware);

locationsRouter.get('/', requirePermission(PERM.INVENTORY_READ), async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json({ success: true, data: await locationService.list(req.tenant.id) });
  } catch (err) { next(err); }
});

locationsRouter.post('/', requirePermission(PERM.INVENTORY_WRITE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = z.object({ name: z.string().trim().min(1).max(80) }).safeParse(req.body);
    if (!parsed.success) { validation(res, parsed.error); return; }
    res.status(201).json({ success: true, data: await locationService.create(req.tenant.id, parsed.data.name) });
  } catch (err) { next(err); }
});

locationsRouter.patch('/:id', requirePermission(PERM.INVENTORY_WRITE), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = z.object({
      name: z.string().trim().min(1).max(80).optional(),
      isActive: z.boolean().optional(),
      isDefault: z.boolean().optional(),
    }).safeParse(req.body);
    if (!parsed.success) { validation(res, parsed.error); return; }
    res.json({ success: true, data: await locationService.update(req.tenant.id, String(req.params['id']), parsed.data) });
  } catch (err) { next(err); }
});
