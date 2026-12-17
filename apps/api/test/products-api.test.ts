import { describe, expect, it, vi } from 'vitest';

// The service module imports the Supabase client, which needs credentials; these tests
// only exercise pure helpers, so stub it.
vi.mock('../src/lib/supabase', () => ({ supabase: {} }));

const { mapDbError, signedQuantity } = await import('../src/services/product.service');

describe('signedQuantity', () => {
  it('applies each movement type its direction', () => {
    expect(signedQuantity('PURCHASE', 5)).toBe(5);
    expect(signedQuantity('RETURN', 2)).toBe(2);
    expect(signedQuantity('SALE', 3)).toBe(-3);
    expect(signedQuantity('DAMAGE', 1)).toBe(-1);
  });

  it('lets adjustments carry their own sign', () => {
    expect(signedQuantity('ADJUSTMENT', -4)).toBe(-4);
    expect(signedQuantity('ADJUSTMENT', 4)).toBe(4);
  });

  it('rejects zero, fractions, negative counts and types the dashboard may not record', () => {
    expect(signedQuantity('SALE', 0)).toBeNull();
    expect(signedQuantity('SALE', 1.5)).toBeNull();
    expect(signedQuantity('SALE', -3)).toBeNull();
    expect(signedQuantity('OPENING', 3)).toBeNull();
    expect(signedQuantity('TRANSFER_IN', 3)).toBeNull();
  });
});

describe('mapDbError', () => {
  it('turns the database functions\' messages into readable API errors', () => {
    expect(mapDbError({ code: '22023', message: 'Only 1 in stock at this location' })).toMatchObject({
      statusCode: 422, code: 'VALIDATION_ERROR', message: 'Only 1 in stock at this location',
    });
    expect(mapDbError({ code: 'P0002', message: 'Variant not found' })).toMatchObject({ statusCode: 404 });
  });

  it('explains duplicate SKUs and barcodes', () => {
    expect(mapDbError({ code: '23505', message: 'duplicate key value violates unique constraint "product_variant_tenant_sku_key"' }))
      .toMatchObject({ statusCode: 409, code: 'DUPLICATE_SKU' });
    expect(mapDbError({ code: '23505', message: 'duplicate key value violates unique constraint "product_variant_tenant_barcode_key"' }))
      .toMatchObject({ statusCode: 409, code: 'DUPLICATE_BARCODE' });
  });

  it('hides unexpected database errors', () => {
    expect(mapDbError({ code: 'XX000', message: 'internal detail' }, 'Failed to load products')).toMatchObject({
      statusCode: 500, message: 'Failed to load products',
    });
  });
});
