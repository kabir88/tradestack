import { describe, expect, it, vi } from 'vitest';

// A tiny stand-in for the Supabase query builder: returns the rows set for each table.
const rows: Record<string, unknown[]> = {};
function builder(table: string) {
  const b = {
    select: () => b, eq: () => b, in: () => b,
    then: (resolve: (v: unknown) => void) => resolve({ data: rows[table] ?? [], error: null }),
  };
  return b;
}
vi.mock('../src/lib/supabase', () => ({ supabase: { from: (t: string) => builder(t) } }));

const { priceSale } = await import('../src/services/sale.service');

const tenant = (taxMode: 'EXCLUSIVE' | 'INCLUSIVE', defaultTaxRate: number) => ({
  id: 't-1', slug: 'shop', name: 'Shop', plan: 'FREE',
  settings: { country: 'NG', currency: 'NGN', timezone: 'Africa/Lagos', locale: 'en-NG', taxMode, defaultTaxRate },
}) as never;

describe('priceSale', () => {
  it('uses item prices and tax rates unless the cashier changes the price', async () => {
    rows['product_variant'] = [
      { id: 'v-1', sellingPrice: '3000.00', product: { taxRate: null } },
      { id: 'v-2', sellingPrice: '500.00', product: { taxRate: '0' } },
    ];
    rows['pair'] = [{ id: 'p-1', askingPrice: '120000.00', product_variant: null }];

    const { payload } = await priceSale(tenant('EXCLUSIVE', 7.5), {
      lines: [
        { variantId: 'v-1', quantity: 2 },
        { variantId: 'v-2', quantity: 1, unitPrice: 400 },
        { pairId: 'p-1', quantity: 5 },
      ],
    });
    expect(payload.lines.map((l) => [l.unitPrice, l.quantity, l.taxRate, l.taxAmount, l.lineTotal])).toEqual([
      [3000, 2, 7.5, 450, 6450],
      [400, 1, 0, 0, 400],
      [120000, 1, 7.5, 9000, 129000], // a unit is always one
    ]);
    expect(payload.totals).toEqual({ subtotal: 126400, discountTotal: 0, taxTotal: 9450, total: 135850 });
  });

  it('keeps tax inside prices for tax-inclusive businesses and shares an order discount', async () => {
    rows['product_variant'] = [{ id: 'v-1', sellingPrice: '1150', product: { taxRate: '15' } }];
    const { totals } = await priceSale(tenant('INCLUSIVE', 0), { lines: [{ variantId: 'v-1', quantity: 2 }], orderDiscount: 300 });
    expect(totals).toEqual({ subtotal: 2300, discountTotal: 300, taxTotal: 260.87, total: 2000 });
  });

  it('refuses lines with both or neither item, the same unit twice, and unknown items', async () => {
    rows['product_variant'] = [];
    rows['pair'] = [{ id: 'p-1', askingPrice: '1', product_variant: null }];
    await expect(priceSale(tenant('EXCLUSIVE', 0), { lines: [{ quantity: 1 }] })).rejects.toMatchObject({ statusCode: 422 });
    await expect(priceSale(tenant('EXCLUSIVE', 0), { lines: [{ pairId: 'p-1', quantity: 1 }, { pairId: 'p-1', quantity: 1 }] }))
      .rejects.toMatchObject({ message: 'The same unit is on the sale twice' });
    await expect(priceSale(tenant('EXCLUSIVE', 0), { lines: [{ variantId: 'nope', quantity: 1 }] })).rejects.toMatchObject({ statusCode: 404 });
    await expect(priceSale(tenant('EXCLUSIVE', 0), { lines: [] })).rejects.toMatchObject({ statusCode: 422 });
  });
});
