// Runs migrations/008_products_and_stock.sql against an in-memory Postgres shaped like
// production before Phase 1, then checks the backfill, the stock rules and the functions.
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';

const ROOT = join(__dirname, '..', '..', '..');
const MIGRATION = readFileSync(join(ROOT, 'packages', 'db', 'migrations', '008_products_and_stock.sql'), 'utf8');

let pg: PGlite;

async function one<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T> {
  const res = await pg.query<T>(sql, params);
  return res.rows[0] as T;
}

async function errorOf(sql: string, params: unknown[] = []): Promise<string> {
  try {
    await pg.query(sql, params);
    return '';
  } catch (e) {
    return (e as Error).message;
  }
}

beforeAll(async () => {
  pg = await PGlite.create();
  await pg.exec(readFileSync(join(__dirname, 'fixtures', 'pre-008-schema.sql'), 'utf8'));
  await pg.exec(`
    INSERT INTO tenant (id, slug, name, "updatedAt") VALUES
      ('t-shoes', 'shoe-shop', 'Shoe Shop', now()),
      ('t-gadgets', 'gadget-shop', 'Gadget Shop', now());
    INSERT INTO "user" (id, "tenantId", email, name, role, "updatedAt") VALUES
      ('u-1', 't-gadgets', 'owner@example.com', 'Owner', 'WHOLESALER', now());
    INSERT INTO source (id, "tenantId", name, type, "updatedAt") VALUES
      ('s-1', 't-shoes', 'Supplier', 'OTHER', now()), ('s-2', 't-gadgets', 'Supplier', 'OTHER', now());
    INSERT INTO brand (id, name, slug) VALUES ('b-nike', 'Nike', 'nike'), ('b-custom', 'Custom (Gadget Shop)', 'custom-t-gadget');
    INSERT INTO model (id, "brandId", name, silhouette, "skuBase") VALUES
      ('m-dunk', 'b-nike', 'Dunk Low', 'Dunk', 'DD1391'), ('m-def', 'b-custom', 'Default', 'Custom', 'CUSTOM');
    INSERT INTO colorway (id, "modelId", name, "officialSku", "releaseYear") VALUES
      ('c-panda', 'm-dunk', 'Panda', 'DD1391-100', '2021'),
      ('c-grey', 'm-dunk', 'Grey Fog', 'DD1391-103', '2021'),
      ('c-phone', 'm-def', 'iPhone 15 Pro', 'custom-t-gadget-iphone-15-pro', '2026');
    INSERT INTO pair (id, "tenantId", "colorwayId", "sourceId", "internalRef", "sizeUs", "conditionGrade",
                      "conditionScore", "costPrice", "askingPrice", status, "updatedAt") VALUES
      ('p-1', 't-shoes', 'c-panda', 's-1', 'P-1', 10, 'DS', 100, 90000, 120000, 'AVAILABLE', now()),
      ('p-2', 't-shoes', 'c-panda', 's-1', 'P-2', 9, 'DS', 100, 85000, 115000, 'SOLD', now()),
      ('p-3', 't-shoes', 'c-grey', 's-1', 'P-3', 11, 'VNDS', 95, 40000, 52000, 'RESERVED', now()),
      ('p-4', 't-gadgets', 'c-phone', 's-2', 'G-1', 0, 'Like New', 95, 600000, 750000, 'AVAILABLE', now());
  `);
  await pg.exec(MIGRATION);
});

describe('migration 008', () => {
  it('links every existing pair to a product, variant and default location of its own business', async () => {
    const unlinked = await one<{ n: number }>(`SELECT count(*)::int AS n FROM pair WHERE "variantId" IS NULL OR "locationId" IS NULL`);
    expect(unlinked.n).toBe(0);

    const crossTenant = await one<{ n: number }>(`
      SELECT count(*)::int AS n FROM pair p
        JOIN product_variant v ON v.id = p."variantId"
        JOIN location l ON l.id = p."locationId"
       WHERE v."tenantId" <> p."tenantId" OR l."tenantId" <> p."tenantId"`);
    expect(crossTenant.n).toBe(0);

    const shoes = await pg.query<{ product: string; variant: string; sku: string | null }>(`
      SELECT pr.name AS product, v.name AS variant, v.sku FROM product_variant v
        JOIN product pr ON pr.id = v."productId" WHERE v."tenantId" = 't-shoes' ORDER BY v.name`);
    expect(shoes.rows).toEqual([
      { product: 'Nike Dunk Low', variant: 'Grey Fog', sku: 'DD1391-103' },
      { product: 'Nike Dunk Low', variant: 'Panda', sku: 'DD1391-100' },
    ]);

    const custom = await one<{ product: string; variant: string; mode: string }>(`
      SELECT pr.name AS product, v.name AS variant, pr."trackingMode"::text AS mode FROM product_variant v
        JOIN product pr ON pr.id = v."productId" WHERE v."tenantId" = 't-gadgets'`);
    expect(custom).toEqual({ product: 'iPhone 15 Pro', variant: 'Standard', mode: 'SERIALIZED' });
  });

  it('can run again without creating duplicates', async () => {
    const before = await one<{ p: number; v: number; l: number }>(
      `SELECT (SELECT count(*)::int FROM product) p, (SELECT count(*)::int FROM product_variant) v, (SELECT count(*)::int FROM location) l`);
    await pg.exec(MIGRATION);
    const after = await one<{ p: number; v: number; l: number }>(
      `SELECT (SELECT count(*)::int FROM product) p, (SELECT count(*)::int FROM product_variant) v, (SELECT count(*)::int FROM location) l`);
    expect(after).toEqual(before);
  });

  it('counts serialized stock from units: sold units are gone, reserved ones are held but not available', async () => {
    const rows = await pg.query<{ variant: string; onHand: number; available: number }>(`
      SELECT v.name AS variant, s."onHand", s.available FROM variant_stock s
        JOIN product_variant v ON v.id = s."variantId" WHERE s."tenantId" = 't-shoes' ORDER BY v.name`);
    expect(rows.rows).toEqual([
      { variant: 'Grey Fog', onHand: 1, available: 0 },
      { variant: 'Panda', onHand: 1, available: 1 },
    ]);
  });

  it('links pairs added later, and gives new businesses a default location', async () => {
    await pg.exec(`
      INSERT INTO pair (id, "tenantId", "colorwayId", "sourceId", "internalRef", "sizeUs", "conditionGrade",
                        "conditionScore", "costPrice", "askingPrice", "updatedAt")
      VALUES ('p-new', 't-shoes', 'c-grey', 's-1', 'P-NEW', 10, 'DS', 100, 1, 2, now());
      INSERT INTO tenant (id, slug, name, "updatedAt") VALUES ('t-new', 'new-shop', 'New Shop', now());`);
    const linked = await one<{ variant: string }>(`
      SELECT v.name AS variant FROM pair p JOIN product_variant v ON v.id = p."variantId" WHERE p.id = 'p-new'`);
    expect(linked.variant).toBe('Grey Fog');
    const loc = await one<{ name: string; isDefault: boolean }>(`SELECT name, "isDefault" FROM location WHERE "tenantId" = 't-new'`);
    expect(loc).toEqual({ name: 'Main location', isDefault: true });
  });
});

describe('product_create and stock_record', () => {
  let cableId = '';
  let twoMetre = '';

  it('creates a quantity product with variants and opening stock in one go', async () => {
    cableId = (await one<{ id: string }>(`SELECT product_create('t-gadgets', 'u-1', $1::jsonb) AS id`, [JSON.stringify({
      name: 'USB-C Cable', brand: 'Anker',
      variants: [
        { name: '1m', sku: 'USBC-1M', costPrice: 1500, sellingPrice: 3000, reorderLevel: 5, openingStock: 20 },
        { name: '2m', sku: 'USBC-2M', costPrice: 2000, sellingPrice: 4000, reorderLevel: 5, openingStock: 4 },
      ],
    })])).id;
    const s = await one<{ variantCount: number; onHand: number; stockValue: string; lowStock: boolean }>(
      `SELECT "variantCount", "onHand", "stockValue", "lowStock" FROM product_summary WHERE id = $1`, [cableId]);
    expect(s).toEqual({ variantCount: 2, onHand: 24, stockValue: '38000.00', lowStock: true });
    twoMetre = (await one<{ id: string }>(`SELECT id FROM product_variant WHERE sku = 'USBC-2M'`)).id;
  });

  it('records sales and refuses to sell more than is in stock', async () => {
    const left = await one<{ n: number }>(`SELECT stock_record('t-gadgets', 'u-1', $1, NULL, -3, 'SALE') AS n`, [twoMetre]);
    expect(left.n).toBe(1);
    expect(await errorOf(`SELECT stock_record('t-gadgets', 'u-1', $1, NULL, -5, 'SALE')`, [twoMetre]))
      .toContain('Only 1 in stock');
  });

  it("refuses another business's variant and adjustments to one-off products", async () => {
    expect(await errorOf(`SELECT stock_record('t-shoes', 'u-1', $1, NULL, 1, 'PURCHASE')`, [twoMetre]))
      .toContain('Variant not found');
    const panda = (await one<{ id: string }>(`SELECT id FROM product_variant WHERE sku = 'DD1391-100'`)).id;
    expect(await errorOf(`SELECT stock_record('t-shoes', NULL, $1, NULL, 1, 'ADJUSTMENT')`, [panda]))
      .toContain('one-off products');
  });

  it('rolls back the whole product when any part fails', async () => {
    const err = await errorOf(`SELECT product_create('t-gadgets', NULL, $1::jsonb)`, [JSON.stringify({
      name: 'Duplicate', variants: [{ name: 'a', sku: 'NEW-1' }, { name: 'b', sku: 'usbc-1m' }],
    })]);
    expect(err).toContain('product_variant_tenant_sku_key');
    const n = await one<{ n: number }>(`SELECT count(*)::int AS n FROM product WHERE name = 'Duplicate'`);
    expect(n.n).toBe(0);
  });

  it('keeps the ledger append-only and movements pointing the right way', async () => {
    expect(await errorOf(`UPDATE stock_movement SET quantity = 99`)).toContain('cannot be changed');
    const loc = (await one<{ id: string }>(`SELECT id FROM location WHERE "tenantId" = 't-gadgets'`)).id;
    expect(await errorOf(
      `INSERT INTO stock_movement ("tenantId", "variantId", "locationId", quantity, type) VALUES ('t-gadgets', $1, $2, 5, 'SALE')`,
      [twoMetre, loc],
    )).toContain('stock_movement_direction');
  });
});

describe('variant_legacy_colorway', () => {
  it('gives a one-off variant a hidden catalogue entry once, so its units work with the existing screens', async () => {
    const productId = (await one<{ id: string }>(`SELECT product_create('t-gadgets', 'u-1', $1::jsonb) AS id`, [JSON.stringify({
      name: 'Galaxy S24', trackingMode: 'SERIALIZED', variants: [{ name: '' }, { name: '256GB' }],
    })])).id;
    const variants = await pg.query<{ id: string; name: string }>(
      `SELECT id, name FROM product_variant WHERE "productId" = $1 ORDER BY name`, [productId]);
    const [plain, big] = variants.rows;

    const c1 = (await one<{ id: string }>(`SELECT variant_legacy_colorway('t-gadgets', $1) AS id`, [plain!.id])).id;
    const again = (await one<{ id: string }>(`SELECT variant_legacy_colorway('t-gadgets', $1) AS id`, [plain!.id])).id;
    expect(again).toBe(c1);
    const c2 = (await one<{ id: string }>(`SELECT variant_legacy_colorway('t-gadgets', $1) AS id`, [big!.id])).id;

    const names = await pg.query<{ colorway: string; model: string }>(`
      SELECT c.name AS colorway, m.name AS model FROM colorway c JOIN model m ON m.id = c."modelId"
       WHERE c.id IN ($1, $2) ORDER BY c.name`, [c1, c2]);
    expect(names.rows).toEqual([
      { colorway: 'Galaxy S24', model: 'Galaxy S24' },
      { colorway: 'Galaxy S24 256GB', model: 'Galaxy S24' },
    ]);

    // A unit saved with the variant keeps it (the trigger doesn't relink it).
    await pg.query(`
      INSERT INTO pair (id, "tenantId", "colorwayId", "variantId", "sourceId", "internalRef", "sizeUs",
                        "conditionGrade", "conditionScore", "costPrice", "askingPrice", "updatedAt")
      VALUES ('g-2', 't-gadgets', $1, $2, 's-2', 'GAL-10-001', 1, 'New Sealed', 100, 500000, 650000, now())`, [c2, big!.id]);
    const unit = await one<{ variantId: string }>(`SELECT "variantId" FROM pair WHERE id = 'g-2'`);
    expect(unit.variantId).toBe(big!.id);
  });

  it('refuses quantity products and other businesses', async () => {
    const cable = (await one<{ id: string }>(`SELECT id FROM product_variant WHERE sku = 'USBC-1M'`)).id;
    expect(await errorOf(`SELECT variant_legacy_colorway('t-gadgets', $1)`, [cable])).toContain('one-off products');
    expect(await errorOf(`SELECT variant_legacy_colorway('t-shoes', $1)`, [cable])).toContain('Variant not found');
  });
});
