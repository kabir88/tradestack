// Runs migrations 008 and 009 on an in-memory Postgres shaped like production, then checks
// in-store sales, payments, balances and the portal-order fix.
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { computeSale } from '../src/lib/pricing';

const MIGRATIONS = join(__dirname, '..', '..', '..', 'packages', 'db', 'migrations');
let pg: PGlite;

async function one<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T> {
  return (await pg.query<T>(sql, params)).rows[0] as T;
}
async function errorOf(sql: string, params: unknown[] = []): Promise<string> {
  try { await pg.query(sql, params); return ''; } catch (e) { return (e as Error).message; }
}

/** Builds the sale payload the API sends, using the shared pricing rules. */
function sale(
  lines: Array<{ variantId?: string; pairId?: string; unitPrice: number; quantity?: number; discount?: number; taxRate?: number }>,
  extra: { payments?: Array<{ amount: number; method: string; reference?: string }>; buyerId?: string; orderDiscount?: number; taxMode?: 'EXCLUSIVE' | 'INCLUSIVE' } = {},
) {
  const priced = computeSale({
    taxMode: extra.taxMode ?? 'EXCLUSIVE',
    orderDiscount: extra.orderDiscount,
    lines: lines.map((l) => ({ unitPrice: l.unitPrice, quantity: l.quantity ?? 1, discount: l.discount, taxRate: l.taxRate ?? 0 })),
  });
  return JSON.stringify({
    buyerId: extra.buyerId,
    totals: { subtotal: priced.subtotal, discountTotal: priced.discountTotal, taxTotal: priced.taxTotal, total: priced.total },
    lines: lines.map((l, i) => ({
      variantId: l.variantId, pairId: l.pairId, quantity: l.quantity ?? 1, unitPrice: l.unitPrice,
      discount: priced.lines[i]!.discount, taxAmount: priced.lines[i]!.tax, lineTotal: priced.lines[i]!.total,
    })),
    payments: extra.payments ?? [{ amount: priced.total, method: 'CASH' }],
  });
}

let cable = '';
let phoneUnit = '';

beforeAll(async () => {
  pg = await PGlite.create();
  await pg.exec(readFileSync(join(__dirname, 'fixtures', 'pre-008-schema.sql'), 'utf8'));
  await pg.exec(`
    INSERT INTO tenant (id, slug, name, "updatedAt") VALUES ('t-1', 'shop', 'Shop', now()), ('t-2', 'other', 'Other', now());
    INSERT INTO "user" (id, "tenantId", email, name, role, "updatedAt") VALUES ('u-1', 't-1', 'o@example.com', 'Owner', 'WHOLESALER', now());
    INSERT INTO buyer (id, "tenantId", name, "whatsappNumber", "updatedAt") VALUES
      ('b-1', 't-1', 'Ada', '2348000000001', now()), ('b-2', 't-2', 'Other buyer', '2348000000002', now());
    INSERT INTO source (id, "tenantId", name, type, "updatedAt") VALUES ('s-1', 't-1', 'Supplier', 'OTHER', now());
    INSERT INTO brand (id, name, slug) VALUES ('b-nike', 'Nike', 'nike');
    INSERT INTO model (id, "brandId", name, silhouette, "skuBase") VALUES ('m-1', 'b-nike', 'Dunk Low', 'Dunk', 'DD1391');
    INSERT INTO colorway (id, "modelId", name, "officialSku", "releaseYear") VALUES ('c-1', 'm-1', 'Panda', 'DD1391-100', '2021');
    INSERT INTO pair (id, "tenantId", "colorwayId", "sourceId", "internalRef", "sizeUs", "conditionGrade", "conditionScore",
                      "costPrice", "askingPrice", status, "updatedAt") VALUES
      ('p-sold-later', 't-1', 'c-1', 's-1', 'P-1', 10, 'DS', 100, 80000, 120000, 'AVAILABLE', now()),
      ('p-portal', 't-1', 'c-1', 's-1', 'P-2', 9, 'DS', 100, 70000, 110000, 'AVAILABLE', now());
    -- A portal order placed before 009, like the one in production.
    INSERT INTO "order" (id, "tenantId", "buyerId", status, channel, "totalAmount", "updatedAt") VALUES
      ('o-old', 't-1', 'b-1', 'PENDING', 'PORTAL', 110000, now());
    INSERT INTO order_item (id, "orderId", "pairId", price) VALUES ('oi-old', 'o-old', 'p-portal', 110000);
    UPDATE pair SET status = 'RESERVED' WHERE id = 'p-portal';
  `);
  await pg.exec(readFileSync(join(MIGRATIONS, '008_products_and_stock.sql'), 'utf8'));
  await pg.exec(readFileSync(join(MIGRATIONS, '009_selling.sql'), 'utf8'));

  const pid = (await one<{ id: string }>(`SELECT product_create('t-1', 'u-1', $1::jsonb) AS id`, [JSON.stringify({
    name: 'USB-C Cable', variants: [{ name: '1m', sku: 'C1', costPrice: 1500, sellingPrice: 3000, openingStock: 10 }],
  })])).id;
  cable = (await one<{ id: string }>(`SELECT id FROM product_variant WHERE "productId" = $1`, [pid])).id;
  phoneUnit = 'p-sold-later';
});

describe('migration 009 on existing data', () => {
  it('numbers the existing order, fills its line and keeps it unpaid', async () => {
    const o = await one<{ orderNumber: number; currency: string; paymentStatus: string; subtotal: string }>(
      `SELECT "orderNumber", currency, "paymentStatus", subtotal FROM "order" WHERE id = 'o-old'`);
    expect(o).toEqual({ orderNumber: 1, currency: 'NGN', paymentStatus: 'UNPAID', subtotal: '110000.00' });
    const item = await one<{ quantity: number; unitPrice: string; lineTotal: string; costPrice: string; description: string }>(
      `SELECT quantity, "unitPrice", "lineTotal", "costPrice", description FROM order_item WHERE id = 'oi-old'`);
    expect(item).toEqual({ quantity: 1, unitPrice: '110000.00', lineTotal: '110000.00', costPrice: '70000.00', description: 'Nike Dunk Low — Panda' });
  });

  it('can run again without changing anything', async () => {
    await pg.exec(readFileSync(join(MIGRATIONS, '009_selling.sql'), 'utf8'));
    const o = await one<{ n: number; seq: number }>(`SELECT (SELECT count(*)::int FROM payment) n, (SELECT "orderSeq" FROM tenant WHERE id = 't-1') seq`);
    expect(o).toEqual({ n: 0, seq: 1 });
  });
});

describe('sale_record', () => {
  it('records a paid walk-in sale of counted stock and a unit, with tax and a discount', async () => {
    const r = await one<{ r: { id: string; orderNumber: number } }>(`SELECT sale_record('t-1', 'u-1', $1::jsonb) AS r`, [
      sale([
        { variantId: cable, unitPrice: 3000, quantity: 3, taxRate: 7.5 },
        { pairId: phoneUnit, unitPrice: 120000, taxRate: 7.5 },
      ], { orderDiscount: 1000 }),
    ]);
    expect(r.r.orderNumber).toBe(2);

    const o = await one<Record<string, unknown>>(
      `SELECT status, channel, "buyerId", "paymentStatus", "amountPaid", "totalAmount", "discountTotal", "taxTotal", "paidAt" IS NOT NULL AS paid
         FROM "order" WHERE id = $1`, [r.r.id]);
    expect(o).toMatchObject({ status: 'DELIVERED', channel: 'PHYSICAL', buyerId: null, paymentStatus: 'PAID', paid: true, discountTotal: '1000.00' });
    expect(o['amountPaid']).toBe(o['totalAmount']);

    const left = await one<{ n: number }>(`SELECT "onHand" AS n FROM variant_stock WHERE "variantId" = $1`, [cable]);
    expect(left.n).toBe(7);
    const unit = await one<{ status: string }>(`SELECT status FROM pair WHERE id = $1`, [phoneUnit]);
    expect(unit.status).toBe('SOLD');
    const s = await one<{ n: number }>(`SELECT count(*)::int AS n FROM sale WHERE "pairId" = $1`, [phoneUnit]);
    expect(s.n).toBe(1);
  });

  it('refuses to oversell, sell a sold unit, or sell another business\'s stock — and saves nothing', async () => {
    expect(await errorOf(`SELECT sale_record('t-1', 'u-1', $1::jsonb)`, [sale([{ variantId: cable, unitPrice: 3000, quantity: 8 }])]))
      .toContain('Only 7 in stock');
    expect(await errorOf(`SELECT sale_record('t-1', 'u-1', $1::jsonb)`, [sale([{ pairId: phoneUnit, unitPrice: 1 }])]))
      .toContain('no longer available');
    expect(await errorOf(`SELECT sale_record('t-2', NULL, $1::jsonb)`, [sale([{ variantId: cable, unitPrice: 1 }])]))
      .toContain('Product not found');
    const n = await one<{ n: number }>(`SELECT count(*)::int AS n FROM "order"`);
    expect(n.n).toBe(2);
  });

  it('needs a customer when a sale is not fully paid, and refuses lines that do not add up', async () => {
    expect(await errorOf(`SELECT sale_record('t-1', 'u-1', $1::jsonb)`, [
      sale([{ variantId: cable, unitPrice: 3000 }], { payments: [{ amount: 1000, method: 'CASH' }] }),
    ])).toContain('Choose a customer');

    const tampered = JSON.parse(sale([{ variantId: cable, unitPrice: 3000 }]));
    tampered.totals.total = 1;
    tampered.payments = [];
    tampered.buyerId = 'b-1';
    expect(await errorOf(`SELECT sale_record('t-1', 'u-1', $1::jsonb)`, [JSON.stringify(tampered)])).toContain('do not add up');

    expect(await errorOf(`SELECT sale_record('t-1', 'u-1', $1::jsonb)`, [
      sale([{ variantId: cable, unitPrice: 3000 }], { buyerId: 'b-2', payments: [] }),
    ])).toContain('Customer not found');
  });

  it('puts an unpaid balance on the customer, and clears it as payments come in', async () => {
    const r = await one<{ r: { id: string } }>(`SELECT sale_record('t-1', 'u-1', $1::jsonb) AS r`, [
      sale([{ variantId: cable, unitPrice: 3000, quantity: 2 }], { buyerId: 'b-1', payments: [{ amount: 2000, method: 'CASH' }] }),
    ]);
    const after = await one<{ paymentStatus: string; bal: string }>(
      `SELECT o."paymentStatus", b."currentBalance" AS bal FROM "order" o JOIN buyer b ON b.id = o."buyerId" WHERE o.id = $1`, [r.r.id]);
    expect(after).toEqual({ paymentStatus: 'PARTIAL', bal: '4000.00' });

    expect(await errorOf(`SELECT order_payment_add('t-1', 'u-1', $1, 5000, 'CASH')`, [r.r.id])).toContain('Only 4000.00 is still owed');
    await pg.query(`SELECT order_payment_add('t-1', 'u-1', $1, 4000, 'BANK_TRANSFER', 'TRX-9')`, [r.r.id]);
    const paid = await one<{ paymentStatus: string; bal: string; payments: number }>(`
      SELECT o."paymentStatus", b."currentBalance" AS bal, (SELECT count(*)::int FROM payment WHERE "orderId" = o.id) AS payments
        FROM "order" o JOIN buyer b ON b.id = o."buyerId" WHERE o.id = $1`, [r.r.id]);
    expect(paid).toEqual({ paymentStatus: 'PAID', bal: '0.00', payments: 2 });
  });
});

describe('order_payment_add on a portal order', () => {
  it('marks the order paid and its reserved unit sold, once, even if the provider retries', async () => {
    const first = await one<{ r: { duplicate: boolean; paymentStatus: string } }>(
      `SELECT order_payment_add('t-1', NULL, 'o-old', 110000, 'PAYSTACK', 'ref-123') AS r`);
    expect(first.r).toMatchObject({ duplicate: false, paymentStatus: 'PAID' });
    const retry = await one<{ r: { duplicate: boolean } }>(
      `SELECT order_payment_add('t-1', NULL, 'o-old', 110000, 'PAYSTACK', 'ref-123') AS r`);
    expect(retry.r.duplicate).toBe(true);

    const state = await one<{ status: string; unit: string; sales: number; payments: number }>(`
      SELECT o.status, p.status AS unit,
             (SELECT count(*)::int FROM sale WHERE "pairId" = 'p-portal') AS sales,
             (SELECT count(*)::int FROM payment WHERE "orderId" = 'o-old') AS payments
        FROM "order" o JOIN pair p ON p.id = 'p-portal' WHERE o.id = 'o-old'`);
    expect(state).toEqual({ status: 'PAID', unit: 'SOLD', sales: 1, payments: 1 });
  });

  it("refuses another business's order", async () => {
    expect(await errorOf(`SELECT order_payment_add('t-2', NULL, 'o-old', 1, 'CASH')`)).toContain('Order not found');
  });
});

describe('sellable_items', () => {
  it('finds counted stock with what is left and available units, by name, SKU or reference', async () => {
    await pg.query(`INSERT INTO pair (id, "tenantId", "colorwayId", "sourceId", "internalRef", "sizeUs", "conditionGrade", "conditionScore",
                                      "costPrice", "askingPrice", "updatedAt") VALUES
                    ('p-new', 't-1', 'c-1', 's-1', 'P-NEW', 11, 'DS', 100, 1, 99000, now())`);
    const rows = await pg.query<{ kind: string; productName: string; available: number; unitRef: string | null }>(
      `SELECT kind, "productName", available, "unitRef" FROM sellable_items('t-1', '') ORDER BY kind`);
    expect(rows.rows).toEqual([
      { kind: 'UNIT', productName: 'Nike Dunk Low', available: 1, unitRef: 'P-NEW' },
      { kind: 'VARIANT', productName: 'USB-C Cable', available: 5, unitRef: null },
    ]);
    expect((await pg.query(`SELECT 1 FROM sellable_items('t-1', 'c1')`)).rows).toHaveLength(1);
    expect((await pg.query(`SELECT 1 FROM sellable_items('t-1', 'p-new')`)).rows).toHaveLength(1);
    expect((await pg.query(`SELECT 1 FROM sellable_items('t-2', '')`)).rows).toHaveLength(0);
  });
});
