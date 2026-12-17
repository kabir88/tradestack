// Selling (Phase 2a — migrations/009_selling.sql).
//
// The API prices a sale with the shared rules in lib/pricing (the same code the Sell screen
// uses for its preview), then hands the priced sale to the sale_record database function,
// which saves the order, its lines, stock leaving, units sold and payments all together.

import { supabase } from '../lib/supabase';
import { computeSale, roundMoney } from '../lib/pricing';
import { mapDbError } from './product.service';
import type { TenantContext } from '../types/tradestack.types';
import type { AppError } from '../middleware/error';

function appError(message: string, statusCode: number, code: string): AppError {
  const err = new Error(message) as AppError;
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

export const PAYMENT_METHODS = ['CASH', 'BANK_TRANSFER', 'CARD', 'MOBILE_MONEY', 'PAYSTACK', 'STRIPE', 'FLUTTERWAVE', 'OTHER'] as const;
export type PaymentMethod = typeof PAYMENT_METHODS[number];
/** Methods a person can record by hand. Online providers are recorded by their webhooks. */
export const MANUAL_PAYMENT_METHODS = ['CASH', 'BANK_TRANSFER', 'CARD', 'MOBILE_MONEY', 'OTHER'] as const;

export interface SaleLineInput {
  variantId?: string | null;
  pairId?: string | null;
  quantity: number;
  /** Price per unit before discount. Defaults to the item's selling / asking price. */
  unitPrice?: number | null;
  /** Discount on the whole line (not per unit). */
  discount?: number | null;
}

export interface SaleInput {
  lines: SaleLineInput[];
  orderDiscount?: number | null;
  buyerId?: string | null;
  customerName?: string | null;
  locationId?: string | null;
  note?: string | null;
  payments?: Array<{ amount: number; method: PaymentMethod; reference?: string | null }>;
}

interface ItemFacts {
  price: number;
  taxRate: number | null;
}

/** Looks up default prices and tax rates for the items on a sale (scoped to the business). */
async function itemFacts(tenantId: string, lines: SaleLineInput[]): Promise<{ variants: Map<string, ItemFacts>; pairs: Map<string, ItemFacts> }> {
  const variantIds = [...new Set(lines.map((l) => l.variantId).filter((v): v is string => !!v))];
  const pairIds = [...new Set(lines.map((l) => l.pairId).filter((v): v is string => !!v))];
  const variants = new Map<string, ItemFacts>();
  const pairs = new Map<string, ItemFacts>();

  if (variantIds.length) {
    const { data, error } = await supabase
      .from('product_variant')
      .select('id, sellingPrice, product(taxRate)')
      .eq('tenantId', tenantId)
      .in('id', variantIds);
    if (error) throw mapDbError(error, 'Failed to load products');
    for (const v of (data ?? []) as unknown as Array<{ id: string; sellingPrice: string | number; product: { taxRate: string | number | null } | null }>) {
      variants.set(v.id, { price: Number(v.sellingPrice ?? 0), taxRate: v.product?.taxRate == null ? null : Number(v.product.taxRate) });
    }
  }
  if (pairIds.length) {
    const { data, error } = await supabase
      .from('pair')
      .select('id, askingPrice, product_variant(product(taxRate))')
      .eq('tenantId', tenantId)
      .in('id', pairIds);
    if (error) throw mapDbError(error, 'Failed to load units');
    for (const p of (data ?? []) as unknown as Array<{ id: string; askingPrice: string | number; product_variant: { product: { taxRate: string | number | null } | null } | null }>) {
      const rate = p.product_variant?.product?.taxRate;
      pairs.set(p.id, { price: Number(p.askingPrice ?? 0), taxRate: rate == null ? null : Number(rate) });
    }
  }
  return { variants, pairs };
}

/** Prices a sale: the payload sale_record expects, plus the totals to show. */
export async function priceSale(tenant: TenantContext, input: SaleInput) {
  if (!input.lines.length) throw appError('Add at least one item to the sale', 422, 'VALIDATION_ERROR');
  const seenPairs = new Set<string>();
  for (const l of input.lines) {
    if (!!l.variantId === !!l.pairId) throw appError('Each line needs either a product or a unit', 422, 'VALIDATION_ERROR');
    if (l.pairId) {
      if (seenPairs.has(l.pairId)) throw appError('The same unit is on the sale twice', 422, 'VALIDATION_ERROR');
      seenPairs.add(l.pairId);
    }
  }

  const facts = await itemFacts(tenant.id, input.lines);
  const defaultRate = tenant.settings?.defaultTaxRate ?? 0;
  const taxMode = tenant.settings?.taxMode ?? 'EXCLUSIVE';

  const pricedInput = input.lines.map((l) => {
    const f = l.variantId ? facts.variants.get(l.variantId) : facts.pairs.get(l.pairId!);
    if (!f) throw appError(l.variantId ? 'Product not found' : 'Unit not found', 404, 'NOT_FOUND');
    return {
      unitPrice: l.unitPrice ?? f.price,
      quantity: l.pairId ? 1 : l.quantity,
      discount: l.discount ?? 0,
      taxRate: f.taxRate ?? defaultRate,
    };
  });

  let priced;
  try {
    priced = computeSale({ lines: pricedInput, orderDiscount: input.orderDiscount ?? 0, taxMode });
  } catch (e) {
    throw appError((e as Error).message, 422, 'VALIDATION_ERROR');
  }

  const payload = {
    buyerId: input.buyerId ?? null,
    customerName: input.customerName ?? null,
    locationId: input.locationId ?? null,
    note: input.note ?? null,
    totals: { subtotal: priced.subtotal, discountTotal: priced.discountTotal, taxTotal: priced.taxTotal, total: priced.total },
    lines: input.lines.map((l, i) => ({
      variantId: l.variantId ?? null,
      pairId: l.pairId ?? null,
      quantity: pricedInput[i]!.quantity,
      unitPrice: pricedInput[i]!.unitPrice,
      taxRate: pricedInput[i]!.taxRate,
      discount: priced.lines[i]!.discount,
      taxAmount: priced.lines[i]!.tax,
      lineTotal: priced.lines[i]!.total,
    })),
    payments: (input.payments ?? []).map((p) => ({ amount: roundMoney(p.amount), method: p.method, reference: p.reference ?? null })),
  };
  return { payload, totals: payload.totals, taxMode };
}

export const saleService = {
  async create(tenant: TenantContext, userId: string, input: SaleInput): Promise<{ id: string; orderNumber: number }> {
    const { payload } = await priceSale(tenant, input);
    const { data, error } = await supabase.rpc('sale_record', { p_tenant_id: tenant.id, p_user_id: userId, p_sale: payload });
    if (error) throw mapDbError(error, 'Failed to record the sale');
    return data as { id: string; orderNumber: number };
  },

  /** Everything a receipt or order page needs. */
  async get(tenantId: string, orderId: string) {
    const { data, error } = await supabase
      .from('order')
      .select(
        'id, orderNumber, status, channel, paymentStatus, currency, subtotal, discountTotal, taxTotal, totalAmount, amountPaid, ' +
        'notes, customerName, placedAt, paidAt, deliveredAt, buyer(id, name, whatsappNumber, email), ' +
        'location(id, name), soldBy:user!order_sold_by_fkey(id, name), ' +
        'order_item(id, pairId, variantId, quantity, unitPrice, price, discount, taxAmount, lineTotal, description, pair(internalRef)), ' +
        'payment(id, amount, method, reference, note, paidAt)',
      )
      .eq('tenantId', tenantId)
      .eq('id', orderId)
      .maybeSingle();
    if (error) throw mapDbError(error, 'Failed to load the order');
    if (!data) throw appError('Order not found', 404, 'NOT_FOUND');
    const order = data as unknown as Record<string, unknown>;
    const total = Number(order['totalAmount'] ?? 0);
    const paid = Number(order['amountPaid'] ?? 0);
    return { ...order, balanceDue: roundMoney(Math.max(total - paid, 0)) };
  },

  async list(tenantId: string, opts: { page?: number; perPage?: number; from?: string; to?: string; paymentStatus?: string }) {
    const page = Math.max(1, opts.page ?? 1);
    const perPage = Math.min(100, Math.max(1, opts.perPage ?? 25));
    let q = supabase
      .from('order')
      .select('id, orderNumber, status, channel, paymentStatus, currency, totalAmount, amountPaid, customerName, placedAt, buyer(id, name)', { count: 'exact' })
      .eq('tenantId', tenantId)
      .order('placedAt', { ascending: false })
      .range((page - 1) * perPage, page * perPage - 1);
    if (opts.from) q = q.gte('placedAt', opts.from);
    if (opts.to) q = q.lte('placedAt', opts.to);
    if (opts.paymentStatus) q = q.eq('paymentStatus', opts.paymentStatus);
    const { data, error, count } = await q;
    if (error) throw mapDbError(error, 'Failed to load sales');
    return { sales: data ?? [], pagination: { page, perPage, total: count ?? 0, totalPages: Math.max(1, Math.ceil((count ?? 0) / perPage)) } };
  },

  async addPayment(
    tenantId: string, userId: string | null, orderId: string,
    p: { amount: number; method: PaymentMethod; reference?: string | null; note?: string | null; paidAt?: string | null },
  ): Promise<{ amountPaid: number; paymentStatus: string; duplicate: boolean }> {
    const { data, error } = await supabase.rpc('order_payment_add', {
      p_tenant_id: tenantId, p_user_id: userId, p_order_id: orderId,
      p_amount: roundMoney(p.amount), p_method: p.method,
      p_reference: p.reference ?? null, p_note: p.note ?? null, p_paid_at: p.paidAt ?? null,
    });
    if (error) throw mapDbError(error, 'Failed to record the payment');
    const r = data as { amountPaid: string | number; paymentStatus: string; duplicate: boolean };
    return { amountPaid: Number(r.amountPaid), paymentStatus: r.paymentStatus, duplicate: r.duplicate };
  },

  async sellable(tenantId: string, search: string, locationId?: string | null, limit = 30) {
    const { data, error } = await supabase.rpc('sellable_items', {
      p_tenant_id: tenantId, p_search: search, p_location_id: locationId ?? null, p_limit: limit,
    });
    if (error) throw mapDbError(error, 'Failed to search items');
    return (data ?? []) as Array<{
      kind: 'VARIANT' | 'UNIT'; variantId: string | null; pairId: string | null; productId: string | null;
      productName: string; variantName: string; sku: string | null; unitRef: string | null;
      unitPrice: number; available: number; unit: string; taxRate: number | null;
    }>;
  },
};
