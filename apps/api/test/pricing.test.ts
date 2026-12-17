import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { computeSale, roundMoney } from '../src/lib/pricing';

describe('computeSale', () => {
  it('keeps the API copy in sync with packages/types', () => {
    const body = (p: string) => readFileSync(p, 'utf8').split('\n').slice(6).join('\n');
    expect(body(join(__dirname, '../src/lib/pricing.ts'))).toBe(body(join(__dirname, '../../../packages/types/src/pricing.ts')));
  });

  it('adds tax on top when prices are before tax', () => {
    const r = computeSale({ taxMode: 'EXCLUSIVE', lines: [{ unitPrice: 1000, quantity: 3, taxRate: 7.5 }] });
    expect(r).toMatchObject({ subtotal: 3000, discountTotal: 0, taxTotal: 225, total: 3225 });
  });

  it('shows the tax inside the price when prices include tax', () => {
    const r = computeSale({ taxMode: 'INCLUSIVE', lines: [{ unitPrice: 1150, quantity: 1, taxRate: 15 }] });
    expect(r).toMatchObject({ subtotal: 1150, taxTotal: 150, total: 1150 });
  });

  it('shares an order discount across lines and keeps totals exact', () => {
    const r = computeSale({
      taxMode: 'EXCLUSIVE',
      orderDiscount: 100,
      lines: [
        { unitPrice: 333.33, quantity: 1, taxRate: 0 },
        { unitPrice: 333.33, quantity: 1, taxRate: 0 },
        { unitPrice: 333.34, quantity: 1, taxRate: 0 },
      ],
    });
    expect(r.discountTotal).toBe(100);
    expect(r.total).toBe(900);
    expect(roundMoney(r.lines.reduce((s, l) => s + l.total, 0))).toBe(r.total);
  });

  it('combines line discounts, an order discount and mixed tax rates', () => {
    const r = computeSale({
      taxMode: 'EXCLUSIVE',
      orderDiscount: 50,
      lines: [
        { unitPrice: 200, quantity: 2, discount: 40, taxRate: 10 }, // 360 after line discount
        { unitPrice: 140, quantity: 1, taxRate: 0 },                // 140
      ],
    });
    // order discount 50 shared 36 / 14 → nets 324 and 126; tax 32.40 on the first
    expect(r.lines.map((l) => l.discount)).toEqual([76, 14]);
    expect(r.lines.map((l) => l.tax)).toEqual([32.4, 0]);
    expect(r).toMatchObject({ subtotal: 540, discountTotal: 90, taxTotal: 32.4, total: 482.4 });
  });

  it('rejects impossible input', () => {
    expect(() => computeSale({ taxMode: 'EXCLUSIVE', lines: [{ unitPrice: 10, quantity: 0, taxRate: 0 }] })).toThrow('quantity');
    expect(() => computeSale({ taxMode: 'EXCLUSIVE', lines: [{ unitPrice: 10, quantity: 1.5, taxRate: 0 }] })).toThrow('quantity');
    expect(() => computeSale({ taxMode: 'EXCLUSIVE', lines: [{ unitPrice: 10, quantity: 1, discount: 11, taxRate: 0 }] })).toThrow('more than the line');
    expect(() => computeSale({ taxMode: 'EXCLUSIVE', orderDiscount: 11, lines: [{ unitPrice: 10, quantity: 1, taxRate: 0 }] })).toThrow('more than the sale');
    expect(() => computeSale({ taxMode: 'EXCLUSIVE', lines: [{ unitPrice: -1, quantity: 1, taxRate: 0 }] })).toThrow('negative');
  });

  it('handles a fully discounted sale', () => {
    const r = computeSale({ taxMode: 'EXCLUSIVE', orderDiscount: 500, lines: [{ unitPrice: 500, quantity: 1, taxRate: 10 }] });
    expect(r).toMatchObject({ discountTotal: 500, taxTotal: 0, total: 0 });
  });
});
