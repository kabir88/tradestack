import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { withTenant, type SqlTransactor } from '../src/lib/assistant/tenant-db';
import { HashingEmbeddings } from '../src/lib/assistant/embeddings';
import { checkStock, getPrices, searchChunks } from '../src/services/assistant/catalogue-store';
import { createDocument, processDocument } from '../src/services/assistant/ingestion.service';
import { createTestDb, TENANT_A, TENANT_B } from './helpers/db';

const embeddings = new HashingEmbeddings();
let pg: PGlite;
let db: SqlTransactor;

beforeAll(async () => {
  ({ pg, db } = await createTestDb());

  for (const [tenantId, title, content] of [
    [TENANT_A, 'Returns policy', 'Lagos Kicks accepts returns within 7 days if the pair is unworn and the box is intact.'],
    [TENANT_B, 'Secret supplier list', 'Abuja Soles buys Thunder 4s from a private Dubai supplier at a discount.'],
  ] as const) {
    const { document } = await createDocument({ db }, tenantId, {
      title, content, sourceType: 'PASTE', mimeType: 'text/plain', createdById: null as unknown as string,
    });
    await processDocument({ db, embeddings }, { tenantId, documentId: document.id });
  }
}, 60_000);

afterAll(async () => { await pg.close(); });

describe('row-level security on catalogue tables', () => {
  it('vector search only returns the current tenant\'s chunks', async () => {
    const [q] = await embeddings.embed(['supplier Dubai Thunder discount'], 'query');
    const resultsA = await withTenant(db, TENANT_A, (c) => searchChunks(c, TENANT_A, q as number[], 10, embeddings.name));
    expect(resultsA.length).toBeGreaterThan(0);
    expect(resultsA.every((r) => r.documentTitle === 'Returns policy')).toBe(true);
  });

  it('only searches vectors from the active embedding model', async () => {
    const [q] = await embeddings.embed(['returns policy'], 'query');
    const other = await withTenant(db, TENANT_A, (c) => searchChunks(c, TENANT_A, q as number[], 10, 'voyage:voyage-3.5'));
    expect(other).toHaveLength(0);
  });

  it('a query that forgets its tenant filter is still scoped by RLS', async () => {
    const rows = await withTenant(db, TENANT_A, async (c) =>
      (await c.query<{ tenantId: string }>(`SELECT "tenantId" FROM catalogue_chunk`)).rows,
    );
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.tenantId === TENANT_A)).toBe(true);
  });

  it('passing another tenant id in the WHERE clause returns nothing', async () => {
    const rows = await withTenant(db, TENANT_A, async (c) =>
      (await c.query(`SELECT 1 FROM catalogue_document WHERE "tenantId" = $1`, [TENANT_B])).rows,
    );
    expect(rows).toHaveLength(0);
  });

  it('rejects writes into another tenant', async () => {
    await expect(
      withTenant(db, TENANT_A, (c) =>
        c.query(
          `INSERT INTO catalogue_document ("tenantId", "title", "sourceType", "content", "contentHash")
           VALUES ($1, 'planted', 'PASTE', 'x', 'h')`,
          [TENANT_B],
        ),
      ),
    ).rejects.toThrow(/row-level security/i);
  });

  it('cannot update or delete another tenant\'s rows', async () => {
    const touched = await withTenant(db, TENANT_A, async (c) => {
      const upd = await c.query(`UPDATE catalogue_document SET "title" = 'pwned' WHERE "tenantId" = $1 RETURNING 1`, [TENANT_B]);
      const del = await c.query(`DELETE FROM catalogue_chunk WHERE "tenantId" = $1 RETURNING 1`, [TENANT_B]);
      return upd.rows.length + del.rows.length;
    });
    expect(touched).toBe(0);
    const titles = await pg.query<{ title: string }>(`SELECT "title" FROM catalogue_document WHERE "tenantId" = '${TENANT_B}'`);
    expect(titles.rows.map((r) => r.title)).toEqual(['Secret supplier list']);
  });

  it('sees no rows at all when no tenant is set', async () => {
    const rows = await pg.transaction(async (tx) => {
      await tx.query('SET LOCAL ROLE catalogue_assistant');
      return (await tx.query(`SELECT 1 FROM catalogue_chunk`)).rows;
    });
    expect(rows).toHaveLength(0);
  });

  it('rejects malformed tenant ids before touching the database', async () => {
    await expect(withTenant(db, `${TENANT_A}' OR '1'='1`, async () => 1)).rejects.toThrow('Invalid tenant id');
  });

  it('a chunk cannot reference a document from another tenant', async () => {
    const docB = await pg.query<{ id: string }>(`SELECT "id" FROM catalogue_document WHERE "tenantId" = '${TENANT_B}'`);
    await expect(
      pg.query(
        `INSERT INTO catalogue_chunk ("tenantId", "documentId", "chunkIndex", "content", "embedding")
         VALUES ($1, $2, 99, 'x', array_fill(0.1, ARRAY[1024])::real[]::extensions.vector)`,
        [TENANT_A, docB.rows[0]?.id],
      ),
    ).rejects.toThrow(/foreign key/i);
  });
});

describe('inventory tools run with least privilege', () => {
  it('check_stock only counts the current tenant\'s available pairs', async () => {
    const rows = await withTenant(db, TENANT_A, (c) => checkStock(c, TENANT_A, { product: 'jordan 4' }));
    const total = rows.reduce((s, r) => s + r.available, 0);
    expect(total).toBe(3); // a1, a2, a3; a4 is SOLD; b1/b2 belong to tenant B
    expect(rows.find((r) => r.sizeUs === 10)?.available).toBe(2);
  });

  it('get_price never sees another tenant\'s prices', async () => {
    const rows = await withTenant(db, TENANT_A, (c) => getPrices(c, TENANT_A, { product: 'thunder' }));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.minAskingPrice).toBe(380000);
    expect(rows[0]?.maxAskingPrice).toBe(440000);
  });

  it('the assistant role cannot read cost prices at all', async () => {
    await expect(
      withTenant(db, TENANT_A, (c) => c.query(`SELECT "costPrice" FROM pair`)),
    ).rejects.toThrow(/permission denied/i);
  });

  it('the assistant role cannot read other tables such as buyers or orders', async () => {
    await pg.exec(`CREATE TABLE IF NOT EXISTS buyer ("id" TEXT PRIMARY KEY, "tenantId" TEXT, "name" TEXT)`);
    await expect(
      withTenant(db, TENANT_A, (c) => c.query(`SELECT * FROM buyer`)),
    ).rejects.toThrow(/permission denied/i);
  });

  it('cannot modify inventory', async () => {
    await expect(
      withTenant(db, TENANT_A, (c) => c.query(`UPDATE pair SET "askingPrice" = 1`)),
    ).rejects.toThrow(/permission denied/i);
  });

  it('sees shared brands and its own custom brand, never another tenant\'s custom brand', async () => {
    const slugs = await withTenant(db, TENANT_A, async (c) =>
      (await c.query<{ slug: string }>(`SELECT "slug" FROM brand ORDER BY 1`)).rows.map((r) => r.slug),
    );
    expect(slugs).toEqual(['custom-11111111', 'jordan', 'nike']);
    const colorways = await withTenant(db, TENANT_A, async (c) =>
      (await c.query<{ name: string }>(`SELECT "name" FROM colorway`)).rows.map((r) => r.name),
    );
    expect(colorways).not.toContain('Secret Collab Hoodie');
    const own = await withTenant(db, TENANT_A, (c) => checkStock(c, TENANT_A, { product: 'vintage tee' }));
    expect(own[0]?.available).toBe(1);
  });

  it('LIKE wildcards in a product search are treated literally', async () => {
    const rows = await withTenant(db, TENANT_A, (c) => checkStock(c, TENANT_A, { product: '%' }));
    expect(rows).toHaveLength(0);
  });
});
