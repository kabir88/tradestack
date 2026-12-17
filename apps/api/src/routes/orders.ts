import { Router, type IRouter } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { supabase } from '../lib/supabase';
import { buyerAuthMiddleware } from '../middleware/buyer-auth';
import { authMiddleware } from '../middleware/auth';
import { tenantMiddleware } from '../middleware/tenant';
import { requirePermission } from '../middleware/rbac';
import { PERM } from '../lib/permissions';
import type { AppError } from '../middleware/error';
import { initializeTransaction, paystackSupports } from '../lib/paystack';
import { whatsappService } from '../services/whatsapp.service';

const router: IRouter = Router();

function appError(message: string, statusCode: number, code: string): AppError {
  const err = new Error(message) as AppError;
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

// GET /v1/orders — wholesaler lists all orders for their tenant
router.get(
  '/',
  authMiddleware, tenantMiddleware, requirePermission(PERM.ORDERS_READ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const status = req.query['status'] as string | undefined;
      const page = Math.max(1, parseInt(String(req.query['page'] ?? '1'), 10));
      const perPage = 20;
      const skip = (page - 1) * perPage;

      let query = supabase
        .from('order')
        .select('id, orderNumber, status, channel, paymentStatus, customerName, totalAmount, amountPaid, paymentUrl, notes, deliveryAddress, placedAt, confirmedAt, paidAt, updatedAt, buyer(id, name, whatsappNumber), order_item(id, quantity)', { count: 'exact' })
        .eq('tenantId', req.tenant.id)
        .order('placedAt', { ascending: false })
        .range(skip, skip + perPage - 1);

      if (status) query = query.eq('status', status);

      const { data, error, count } = await query;
      if (error) throw error;

      const orders = (data ?? []).map((o) => {
        const row = o as unknown as Record<string, unknown> & {
          buyer: { id: string; name: string; whatsappNumber: string } | null;
          order_item: Array<{ id: string; quantity: number | null }>;
        };
        return {
          id: row['id'], status: row['status'],
          orderNumber: row['orderNumber'] ?? null,
          channel: row['channel'],
          paymentStatus: row['paymentStatus'] ?? 'UNPAID',
          customerName: row['customerName'] ?? null,
          totalAmount: parseFloat(String(row['totalAmount'])),
          amountPaid: parseFloat(String(row['amountPaid'])),
          paymentUrl: row['paymentUrl'] ?? null,
          notes: row['notes'] ?? null,
          deliveryAddress: row['deliveryAddress'] ?? null,
          placedAt: row['placedAt'], confirmedAt: row['confirmedAt'] ?? null,
          paidAt: row['paidAt'] ?? null, updatedAt: row['updatedAt'],
          buyer: row.buyer,
          itemCount: row.order_item.reduce((n, i) => n + (i.quantity ?? 1), 0),
        };
      });

      const total = count ?? 0;
      res.json({
        success: true,
        data: { orders, pagination: { page, per_page: perPage, total, total_pages: Math.ceil(total / perPage) } },
      });
    } catch (err) { next(err); }
  },
);

// POST /v1/orders — buyer places order (atomic via Postgres function)
router.post('/', buyerAuthMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { pairIds, notes, deliveryAddress } = req.body as {
      pairIds?: unknown; notes?: unknown; deliveryAddress?: unknown;
    };

    if (!Array.isArray(pairIds) || pairIds.length === 0) {
      res.status(422).json({ success: false, error: 'pairIds must be a non-empty array', code: 'VALIDATION_ERROR' });
      return;
    }

    const { id: buyerId, tenantId } = req.buyer;

    const { data, error } = await supabase.rpc('create_portal_order', {
      p_tenant_id:        tenantId,
      p_buyer_id:         buyerId,
      p_pair_ids:         pairIds.map(String),
      p_notes:            notes ? String(notes) : null,
      p_delivery_address: deliveryAddress ? String(deliveryAddress) : null,
    });

    if (error) {
      if (error.message.includes('PAIR_UNAVAILABLE')) {
        throw appError('One or more pairs are unavailable or do not belong to this store', 409, 'PAIR_UNAVAILABLE');
      }
      throw error;
    }

    const result = data as { id: string; totalAmount: number; itemCount: number };
    const orderId = result.id;
    const totalAmount = parseFloat(String(result.totalAmount));

    // Look up buyer for name + email (needed for Paystack and WhatsApp)
    const { data: buyer } = await supabase
      .from('buyer')
      .select('name, whatsappNumber, email')
      .eq('id', buyerId)
      .maybeSingle();

    const b = buyer as { name: string; whatsappNumber: string; email: string | null } | null;
    const buyerEmail = b?.email ?? `${req.buyer.whatsappNumber}@buyer.tradestack.co`;
    const buyerName = b?.name ?? 'there';

    const { data: tenantRow } = await supabase
      .from('tenant')
      .select('name, currency, locale, productSchema')
      .eq('id', tenantId)
      .maybeSingle();
    const store = (tenantRow ?? {}) as { name?: string; currency?: string; locale?: string; productSchema?: { item_name?: string; item_name_plural?: string } | null };
    const money = { currency: store.currency ?? 'NGN', locale: store.locale ?? 'en-NG' };

    // Online payment link, when Paystack can charge in the store's currency
    const payment = paystackSupports(money.currency)
      ? await initializeTransaction({
          email: buyerEmail,
          amountMinor: Math.round(totalAmount * 100),
          currency: money.currency,
          reference: orderId,
          metadata: { orderId, tenantId, buyerId },
        })
      : null;

    if (payment) {
      await supabase
        .from('order')
        .update({ paymentRef: payment.reference, paymentUrl: payment.authorizationUrl, updatedAt: new Date().toISOString() })
        .eq('id', orderId);
    }

    // Fire-and-forget WhatsApp confirmation
    if (b?.whatsappNumber) {
      void whatsappService.orderConfirmation(b.whatsappNumber, {
        buyerName,
        orderId,
        totalAmount,
        itemCount: result.itemCount,
        paymentUrl: payment?.authorizationUrl ?? null,
        storeName: store.name,
        money,
        itemName: store.productSchema?.item_name
          ? { singular: store.productSchema.item_name, plural: store.productSchema.item_name_plural ?? store.productSchema.item_name }
          : undefined,
      });
    }

    res.status(201).json({
      success: true,
      data: {
        id: orderId,
        status: 'PENDING',
        totalAmount,
        itemCount: result.itemCount,
        paymentUrl: payment?.authorizationUrl ?? null,
        currency: money.currency,
        placedAt: new Date().toISOString(),
      },
    });
  } catch (err) { next(err); }
});

// GET /v1/orders/:id — buyer retrieves their order
router.get('/:id', buyerAuthMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { id: buyerId, tenantId } = req.buyer;

    const { data: order, error } = await supabase
      .from('order')
      .select('*, order_item(*, pair(*, colorway(*, model(*, brand(*))), photo(url, sortOrder)))')
      .eq('id', id)
      .eq('buyerId', buyerId)
      .eq('tenantId', tenantId)
      .single();

    if (error || !order) {
      res.status(404).json({ success: false, error: 'Order not found', code: 'NOT_FOUND' });
      return;
    }

    res.json({ success: true, data: order });
  } catch (err) { next(err); }
});

// GET /v1/orders/:id — wholesaler retrieves full order detail with items
router.get(
  '/:id/detail',
  authMiddleware, tenantMiddleware, requirePermission(PERM.ORDERS_READ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;

      const { data: order, error } = await supabase
        .from('order')
        .select('*, buyer(id, name, whatsappNumber, email, city), order_item(id, askingPrice, pair(id, internalRef, sizeUs, conditionGrade, colorway(name, model(name, brand(name))), photo(url, sortOrder, isAuthPhoto)))')
        .eq('id', id)
        .eq('tenantId', req.tenant.id)
        .single();

      if (error || !order) {
        res.status(404).json({ success: false, error: 'Order not found', code: 'NOT_FOUND' });
        return;
      }

      res.json({ success: true, data: order });
    } catch (err) { next(err); }
  },
);

// PATCH /v1/orders/:id/dispatch — wholesaler marks dispatched
router.patch(
  '/:id/dispatch',
  authMiddleware, tenantMiddleware, requirePermission(PERM.ORDERS_DISPATCH),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { trackingInfo } = req.body as { trackingInfo?: string };

      const { data: order } = await supabase
        .from('order')
        .select('id')
        .eq('id', id)
        .eq('tenantId', req.tenant.id)
        .in('status', ['CONFIRMED', 'PAID'])
        .maybeSingle();

      if (!order) {
        res.status(404).json({ success: false, error: 'Order not found or cannot be dispatched', code: 'NOT_FOUND' });
        return;
      }

      const { data: updated, error } = await supabase
        .from('order')
        .update({ status: 'DISPATCHED', trackingInfo: trackingInfo ?? null, updatedAt: new Date().toISOString() })
        .eq('id', id)
        .select('id, status')
        .single();

      if (error) throw error;
      res.json({ success: true, data: updated });
    } catch (err) { next(err); }
  },
);

// POST /v1/orders/:id/payment-link — generate Paystack link for order
router.post(
  '/:id/payment-link',
  authMiddleware, tenantMiddleware, requirePermission(PERM.ORDERS_FINANCIALS),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;

      const { data: order } = await supabase
        .from('order')
        .select('id, totalAmount, paymentUrl, buyer(name, email, whatsappNumber)')
        .eq('id', id)
        .eq('tenantId', req.tenant.id)
        .maybeSingle();

      if (!order) {
        res.status(404).json({ success: false, error: 'Order not found', code: 'NOT_FOUND' });
        return;
      }

      const o = order as unknown as Record<string, unknown> & {
        buyer: { name: string; email: string | null; whatsappNumber: string };
      };

      if (o['paymentUrl']) {
        res.json({ success: true, data: { paymentUrl: o['paymentUrl'] } });
        return;
      }

      const currency = req.tenant.settings.currency;
      if (!paystackSupports(currency)) {
        res.status(422).json({
          success: false,
          error: `Online payment links aren't available for ${currency} yet`,
          code: 'CURRENCY_NOT_SUPPORTED',
        });
        return;
      }

      const buyerEmail = o.buyer.email ?? `${o.buyer.whatsappNumber}@buyer.tradestack.co`;
      const payment = await initializeTransaction({
        email: buyerEmail,
        amountMinor: Math.round(parseFloat(String(o['totalAmount'])) * 100),
        currency,
        reference: id,
        metadata: { orderId: id, tenantId: req.tenant.id },
      });

      await supabase
        .from('order')
        .update({ paymentRef: payment.reference, paymentUrl: payment.authorizationUrl, updatedAt: new Date().toISOString() })
        .eq('id', id);

      res.json({ success: true, data: { paymentUrl: payment.authorizationUrl } });
    } catch (err) { next(err); }
  },
);

// PATCH /v1/orders/:id/confirm — wholesaler confirms
router.patch(
  '/:id/confirm',
  authMiddleware, tenantMiddleware, requirePermission(PERM.ORDERS_CONFIRM),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;

      const { data: order } = await supabase
        .from('order')
        .select('id')
        .eq('id', id)
        .eq('tenantId', req.tenant.id)
        .eq('status', 'PENDING')
        .maybeSingle();

      if (!order) {
        res.status(404).json({ success: false, error: 'Order not found or already processed', code: 'NOT_FOUND' });
        return;
      }

      const confirmedAt = new Date().toISOString();
      const { data: updated, error } = await supabase
        .from('order')
        .update({ status: 'CONFIRMED', confirmedAt, updatedAt: confirmedAt })
        .eq('id', id)
        .select('id, status, confirmedAt')
        .single();

      if (error) throw error;
      res.json({ success: true, data: updated });
    } catch (err) { next(err); }
  },
);

// PATCH /v1/orders/:id/cancel — buyer cancels (releases pairs)
router.patch('/:id/cancel', buyerAuthMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { id: buyerId, tenantId } = req.buyer;

    const { data: order } = await supabase
      .from('order')
      .select('id, order_item(pairId)')
      .eq('id', id)
      .eq('buyerId', buyerId)
      .eq('tenantId', tenantId)
      .in('status', ['PENDING', 'CONFIRMED'])
      .maybeSingle();

    if (!order) {
      res.status(404).json({ success: false, error: 'Order not found or cannot be cancelled', code: 'NOT_FOUND' });
      return;
    }

    const o = order as { id: string; order_item: Array<{ pairId: string }> };
    const pairIds = o.order_item.map((i) => i.pairId);

    await Promise.all([
      supabase.from('order').update({ status: 'CANCELLED', updatedAt: new Date().toISOString() }).eq('id', id),
      supabase.from('pair').update({ status: 'AVAILABLE', updatedAt: new Date().toISOString() }).in('id', pairIds),
    ]);

    res.json({ success: true, data: { id, status: 'CANCELLED' } });
  } catch (err) { next(err); }
});

export default router;
