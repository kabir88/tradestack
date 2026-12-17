// Products, variants, locations and stock (Phase 1 — migrations/008_products_and_stock.sql).
//
// Multi-step writes go through database functions (product_create, stock_record) so they
// happen all-or-nothing. Every query is scoped to the business from the request.

import { supabase } from '../lib/supabase';
import type { AppError } from '../middleware/error';

function appError(message: string, statusCode: number, code: string): AppError {
  const err = new Error(message) as AppError;
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

interface PgError {
  code?: string;
  message?: string;
  details?: string | null;
}

/** Turns database errors raised by the 008 functions and constraints into API errors. */
export function mapDbError(error: PgError, fallback = 'Database error'): AppError {
  const msg = error.message ?? fallback;
  switch (error.code) {
    case '22023': // invalid_parameter_value — raised by our functions with a readable message
    case '23514': // check_violation
      return appError(msg, 422, 'VALIDATION_ERROR');
    case 'P0002': // no_data_found — raised by our functions
      return appError(msg, 404, 'NOT_FOUND');
    case '23505': // unique_violation
      if (msg.includes('sku')) return appError('That SKU is already used by another variant', 409, 'DUPLICATE_SKU');
      if (msg.includes('barcode')) return appError('That barcode is already used by another variant', 409, 'DUPLICATE_BARCODE');
      if (msg.includes('location_tenant_name')) return appError('A location with that name already exists', 409, 'DUPLICATE_LOCATION');
      return appError('That already exists', 409, 'CONFLICT');
    case '23503': // foreign_key_violation
      return appError('A linked record was not found', 422, 'VALIDATION_ERROR');
    default:
      return appError(fallback, 500, 'DB_ERROR');
  }
}

export type TrackingMode = 'QUANTITY' | 'SERIALIZED';
export type MovementType =
  | 'OPENING' | 'PURCHASE' | 'SALE' | 'RETURN' | 'ADJUSTMENT' | 'DAMAGE' | 'TRANSFER_IN' | 'TRANSFER_OUT';

export interface VariantInput {
  name?: string;
  sku?: string | null;
  barcode?: string | null;
  attributes?: Record<string, unknown>;
  costPrice?: number;
  sellingPrice?: number;
  reorderLevel?: number;
  openingStock?: number;
}

export interface ProductInput {
  name: string;
  description?: string | null;
  category?: string | null;
  brand?: string | null;
  trackingMode?: TrackingMode;
  unit?: string;
  taxRate?: number | null;
  attributes?: Record<string, unknown>;
  locationId?: string | null;
  variants: VariantInput[];
}

export interface ListProductsFilters {
  search?: string;
  category?: string;
  trackingMode?: TrackingMode;
  lowStock?: boolean;
  archived?: boolean;
  page?: number;
  perPage?: number;
  sort?: 'name' | 'newest' | 'stock_desc' | 'stock_asc' | 'value_desc';
}

const SORTS: Record<NonNullable<ListProductsFilters['sort']>, { column: string; ascending: boolean }> = {
  name:       { column: 'name',       ascending: true },
  newest:     { column: 'createdAt',  ascending: false },
  stock_desc: { column: 'onHand',     ascending: false },
  stock_asc:  { column: 'onHand',     ascending: true },
  value_desc: { column: 'stockValue', ascending: false },
};

/** Strip characters that would break a PostgREST `or`/`ilike` filter. */
function cleanSearch(s: string): string {
  return s.toLowerCase().replace(/[%_,()*\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);
}

export const productService = {
  async list(tenantId: string, f: ListProductsFilters) {
    const page = Math.max(1, f.page ?? 1);
    const perPage = Math.min(200, Math.max(1, f.perPage ?? 50));
    const sort = SORTS[f.sort ?? 'name'] ?? SORTS.name;

    let q = supabase
      .from('product_summary')
      .select('*', { count: 'exact' })
      .eq('tenantId', tenantId)
      .eq('isActive', !f.archived);

    if (f.search) {
      for (const word of cleanSearch(f.search).split(' ').filter(Boolean)) {
        q = q.ilike('searchText', `%${word}%`);
      }
    }
    if (f.category) q = q.eq('category', f.category);
    if (f.trackingMode) q = q.eq('trackingMode', f.trackingMode);
    if (f.lowStock) q = q.eq('lowStock', true);

    const from = (page - 1) * perPage;
    const { data, error, count } = await q
      .order(sort.column, { ascending: sort.ascending })
      .order('id', { ascending: true })
      .range(from, from + perPage - 1);
    if (error) throw mapDbError(error, 'Failed to load products');

    return {
      products: data ?? [],
      pagination: { page, perPage, total: count ?? 0, totalPages: Math.max(1, Math.ceil((count ?? 0) / perPage)) },
    };
  },

  async categories(tenantId: string): Promise<string[]> {
    const { data, error } = await supabase
      .from('product')
      .select('category')
      .eq('tenantId', tenantId)
      .eq('isActive', true)
      .not('category', 'is', null);
    if (error) throw mapDbError(error, 'Failed to load categories');
    return Array.from(new Set((data ?? []).map((r) => (r as { category: string }).category))).sort();
  },

  async get(tenantId: string, productId: string) {
    const { data: product, error } = await supabase
      .from('product')
      .select('*')
      .eq('tenantId', tenantId)
      .eq('id', productId)
      .maybeSingle();
    if (error) throw mapDbError(error, 'Failed to load product');
    if (!product) throw appError('Product not found', 404, 'NOT_FOUND');

    const [{ data: variants, error: vErr }, { data: summary }] = await Promise.all([
      supabase.from('product_variant').select('*').eq('tenantId', tenantId).eq('productId', productId)
        .order('createdAt', { ascending: true }),
      supabase.from('product_summary').select('onHand, available, stockValue, minPrice, maxPrice, lowStock')
        .eq('tenantId', tenantId).eq('id', productId).maybeSingle(),
    ]);
    if (vErr) throw mapDbError(vErr, 'Failed to load variants');

    const variantIds = (variants ?? []).map((v) => (v as { id: string }).id);
    let stock: Array<{ variantId: string; locationId: string; onHand: number; available: number }> = [];
    let units: unknown[] = [];
    if (variantIds.length) {
      const { data: s, error: sErr } = await supabase
        .from('variant_stock')
        .select('variantId, locationId, onHand, available')
        .eq('tenantId', tenantId)
        .in('variantId', variantIds);
      if (sErr) throw mapDbError(sErr, 'Failed to load stock');
      stock = (s ?? []) as typeof stock;

      if ((product as { trackingMode: TrackingMode }).trackingMode === 'SERIALIZED') {
        const { data: u, error: uErr } = await supabase
          .from('pair')
          .select('id, internalRef, status, conditionGrade, costPrice, askingPrice, acquiredAt, variantId, locationId, sizeUs')
          .eq('tenantId', tenantId)
          .in('variantId', variantIds)
          .order('acquiredAt', { ascending: false })
          .limit(500);
        if (uErr) throw mapDbError(uErr, 'Failed to load units');
        units = u ?? [];
      }
    }

    return { product, summary: summary ?? null, variants: variants ?? [], stock, units };
  },

  async create(tenantId: string, userId: string, input: ProductInput): Promise<string> {
    const { data, error } = await supabase.rpc('product_create', {
      p_tenant_id: tenantId,
      p_user_id: userId,
      p_product: input,
    });
    if (error) throw mapDbError(error, 'Failed to create product');
    return data as string;
  },

  async update(tenantId: string, productId: string, patch: Partial<Omit<ProductInput, 'variants' | 'trackingMode' | 'locationId'>> & { isActive?: boolean }) {
    const { data, error } = await supabase
      .from('product')
      .update({ ...patch, updatedAt: new Date().toISOString() })
      .eq('tenantId', tenantId)
      .eq('id', productId)
      .select('*')
      .maybeSingle();
    if (error) throw mapDbError(error, 'Failed to update product');
    if (!data) throw appError('Product not found', 404, 'NOT_FOUND');
    return data;
  },

  async addVariant(tenantId: string, userId: string, productId: string, input: VariantInput, locationId?: string | null) {
    const { data: product } = await supabase
      .from('product').select('id, trackingMode').eq('tenantId', tenantId).eq('id', productId).maybeSingle();
    if (!product) throw appError('Product not found', 404, 'NOT_FOUND');
    const mode = (product as { trackingMode: TrackingMode }).trackingMode;
    if (mode === 'SERIALIZED' && (input.openingStock ?? 0) > 0) {
      throw appError('Units of a one-off product are added one by one, not as opening stock', 422, 'VALIDATION_ERROR');
    }

    const { data: variant, error } = await supabase
      .from('product_variant')
      .insert({
        tenantId,
        productId,
        name: input.name?.trim() ?? '',
        sku: input.sku?.trim() || null,
        barcode: input.barcode?.trim() || null,
        attributes: input.attributes ?? {},
        costPrice: input.costPrice ?? 0,
        sellingPrice: input.sellingPrice ?? 0,
        reorderLevel: input.reorderLevel ?? 0,
      })
      .select('*')
      .single();
    if (error || !variant) throw mapDbError(error ?? {}, 'Failed to add variant');

    if ((input.openingStock ?? 0) > 0) {
      await stockService.record(tenantId, userId, {
        variantId: (variant as { id: string }).id,
        locationId: locationId ?? null,
        quantity: input.openingStock!,
        type: 'OPENING',
        unitCost: input.costPrice ?? 0,
        note: 'Opening stock',
      });
    }
    return variant;
  },

  async updateVariant(tenantId: string, productId: string, variantId: string, patch: Omit<VariantInput, 'openingStock'> & { isActive?: boolean }) {
    const clean: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (patch.name !== undefined) clean['name'] = patch.name.trim();
    if (patch.sku !== undefined) clean['sku'] = patch.sku?.trim() || null;
    if (patch.barcode !== undefined) clean['barcode'] = patch.barcode?.trim() || null;
    if (patch.attributes !== undefined) clean['attributes'] = patch.attributes;
    if (patch.costPrice !== undefined) clean['costPrice'] = patch.costPrice;
    if (patch.sellingPrice !== undefined) clean['sellingPrice'] = patch.sellingPrice;
    if (patch.reorderLevel !== undefined) clean['reorderLevel'] = patch.reorderLevel;
    if (patch.isActive !== undefined) clean['isActive'] = patch.isActive;

    const { data, error } = await supabase
      .from('product_variant')
      .update(clean)
      .eq('tenantId', tenantId)
      .eq('productId', productId)
      .eq('id', variantId)
      .select('*')
      .maybeSingle();
    if (error) throw mapDbError(error, 'Failed to update variant');
    if (!data) throw appError('Variant not found', 404, 'NOT_FOUND');
    return data;
  },
};

/** Movement types the dashboard may record directly, and the direction each one moves stock. */
export const MANUAL_MOVEMENTS: Record<string, 1 | -1 | 0> = {
  PURCHASE: 1,
  RETURN: 1,
  SALE: -1,
  DAMAGE: -1,
  ADJUSTMENT: 0, // signed by the caller
};

/**
 * The signed ledger quantity for a change entered in the dashboard. Adjustments carry their own
 * sign; every other type takes a positive count and applies its own direction.
 * Returns null when the input doesn't make sense for the type.
 */
export function signedQuantity(type: string, quantity: number): number | null {
  if (!Number.isInteger(quantity) || quantity === 0) return null;
  const direction = MANUAL_MOVEMENTS[type];
  if (direction === undefined) return null;
  if (direction === 0) return quantity;
  if (quantity < 0) return null;
  return direction * quantity;
}

export const stockService = {
  async record(tenantId: string, userId: string, m: {
    variantId: string;
    locationId?: string | null;
    quantity: number;
    type: MovementType;
    note?: string | null;
    unitCost?: number | null;
    referenceType?: string | null;
    referenceId?: string | null;
  }): Promise<number> {
    const { data, error } = await supabase.rpc('stock_record', {
      p_tenant_id: tenantId,
      p_user_id: userId,
      p_variant_id: m.variantId,
      p_location_id: m.locationId ?? null,
      p_quantity: m.quantity,
      p_type: m.type,
      p_note: m.note ?? null,
      p_unit_cost: m.unitCost ?? null,
      p_reference_type: m.referenceType ?? null,
      p_reference_id: m.referenceId ?? null,
    });
    if (error) throw mapDbError(error, 'Failed to record stock change');
    return data as number;
  },

  async history(tenantId: string, f: { variantId?: string; productId?: string; page?: number; perPage?: number }) {
    const page = Math.max(1, f.page ?? 1);
    const perPage = Math.min(200, Math.max(1, f.perPage ?? 50));

    let variantIds: string[] | undefined;
    if (f.productId) {
      const { data } = await supabase.from('product_variant').select('id').eq('tenantId', tenantId).eq('productId', f.productId);
      variantIds = (data ?? []).map((r) => (r as { id: string }).id);
      if (!variantIds.length) return { movements: [], pagination: { page, perPage, total: 0, totalPages: 1 } };
    }

    let q = supabase
      .from('stock_movement')
      .select('id, variantId, locationId, quantity, type, unitCost, note, referenceType, referenceId, createdAt, user:userId(name)', { count: 'exact' })
      .eq('tenantId', tenantId);
    if (f.variantId) q = q.eq('variantId', f.variantId);
    if (variantIds) q = q.in('variantId', variantIds);

    const from = (page - 1) * perPage;
    const { data, error, count } = await q.order('createdAt', { ascending: false }).range(from, from + perPage - 1);
    if (error) throw mapDbError(error, 'Failed to load stock history');
    return {
      movements: data ?? [],
      pagination: { page, perPage, total: count ?? 0, totalPages: Math.max(1, Math.ceil((count ?? 0) / perPage)) },
    };
  },
};

export const locationService = {
  async list(tenantId: string) {
    const { data, error } = await supabase
      .from('location').select('*').eq('tenantId', tenantId)
      .order('isDefault', { ascending: false }).order('name', { ascending: true });
    if (error) throw mapDbError(error, 'Failed to load locations');
    return data ?? [];
  },

  async create(tenantId: string, name: string) {
    const { data, error } = await supabase
      .from('location').insert({ tenantId, name: name.trim() }).select('*').single();
    if (error) throw mapDbError(error, 'Failed to add location');
    return data;
  },

  async update(tenantId: string, id: string, patch: { name?: string; isActive?: boolean; isDefault?: boolean }) {
    if (patch.isDefault === true) {
      // Move the default flag in two steps so the "one default per business" index never sees two.
      const { error: clearErr } = await supabase
        .from('location').update({ isDefault: false }).eq('tenantId', tenantId).eq('isDefault', true).neq('id', id);
      if (clearErr) throw mapDbError(clearErr, 'Failed to update location');
    }
    if (patch.isDefault === false || patch.isActive === false) {
      const { data: current } = await supabase
        .from('location').select('isDefault').eq('tenantId', tenantId).eq('id', id).maybeSingle();
      if ((current as { isDefault?: boolean } | null)?.isDefault) {
        throw appError('Choose another default location first', 422, 'VALIDATION_ERROR');
      }
    }
    const clean: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (patch.name !== undefined) clean['name'] = patch.name.trim();
    if (patch.isActive !== undefined) clean['isActive'] = patch.isActive;
    if (patch.isDefault !== undefined) clean['isDefault'] = patch.isDefault;

    const { data, error } = await supabase
      .from('location').update(clean).eq('tenantId', tenantId).eq('id', id).select('*').maybeSingle();
    if (error) throw mapDbError(error, 'Failed to update location');
    if (!data) throw appError('Location not found', 404, 'NOT_FOUND');
    return data;
  },
};
