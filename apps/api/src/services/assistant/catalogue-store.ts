import type { SqlClient } from '../../lib/assistant/tenant-db';
import { toVectorLiteral } from '../../lib/assistant/embeddings';

/**
 * Data access for the catalogue assistant. Every function expects a client
 * obtained from withTenant(), so queries run as the catalogue_assistant role
 * with RLS enforced. Each query also filters on tenantId explicitly: if either
 * layer fails, the other still holds.
 *
 * Raw SQL is used here (instead of Prisma, per the project default) because
 * Prisma cannot express pgvector distance operators or SET LOCAL ROLE.
 */

export type DocumentStatus = 'QUEUED' | 'PROCESSING' | 'READY' | 'FAILED';
export type DocumentSourceType = 'UPLOAD' | 'PASTE' | 'CATALOGUE_SYNC';

export interface CatalogueDocumentRow {
  id: string;
  tenantId: string;
  title: string;
  sourceType: DocumentSourceType;
  mimeType: string | null;
  status: DocumentStatus;
  error: string | null;
  chunkCount: number;
  flaggedChunkCount: number;
  embeddingModel: string | null;
  createdAt: string;
  updatedAt: string;
}

const DOC_COLUMNS = `"id", "tenantId", "title", "sourceType", "mimeType", "status", "error",
  "chunkCount", "flaggedChunkCount", "embeddingModel", "createdAt", "updatedAt"`;

function mapDoc(row: Record<string, unknown>): CatalogueDocumentRow {
  return {
    id: String(row['id']),
    tenantId: String(row['tenantId']),
    title: String(row['title']),
    sourceType: row['sourceType'] as DocumentSourceType,
    mimeType: (row['mimeType'] as string | null) ?? null,
    status: row['status'] as DocumentStatus,
    error: (row['error'] as string | null) ?? null,
    chunkCount: Number(row['chunkCount']),
    flaggedChunkCount: Number(row['flaggedChunkCount']),
    embeddingModel: (row['embeddingModel'] as string | null) ?? null,
    createdAt: new Date(row['createdAt'] as string).toISOString(),
    updatedAt: new Date(row['updatedAt'] as string).toISOString(),
  };
}

// ─── Documents ───────────────────────────────────────────

export interface NewDocument {
  title: string;
  sourceType: DocumentSourceType;
  mimeType: string | null;
  content: string;
  contentHash: string;
  createdById: string | null;
}

export async function findDocumentByHash(
  client: SqlClient,
  tenantId: string,
  contentHash: string,
): Promise<CatalogueDocumentRow | null> {
  const { rows } = await client.query(
    `SELECT ${DOC_COLUMNS} FROM catalogue_document
      WHERE "tenantId" = $1 AND "contentHash" = $2 AND "sourceType" <> 'CATALOGUE_SYNC'
      LIMIT 1`,
    [tenantId, contentHash],
  );
  return rows[0] ? mapDoc(rows[0]) : null;
}

export async function insertDocument(
  client: SqlClient,
  tenantId: string,
  doc: NewDocument,
): Promise<CatalogueDocumentRow> {
  const { rows } = await client.query(
    `INSERT INTO catalogue_document
       ("tenantId", "title", "sourceType", "mimeType", "content", "contentHash", "createdById")
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING ${DOC_COLUMNS}`,
    [tenantId, doc.title, doc.sourceType, doc.mimeType, doc.content, doc.contentHash, doc.createdById],
  );
  return mapDoc(rows[0] as Record<string, unknown>);
}

/** Creates or refreshes the tenant's single generated catalogue document. */
export async function upsertSyncDocument(
  client: SqlClient,
  tenantId: string,
  content: string,
  contentHash: string,
  createdById: string | null,
): Promise<CatalogueDocumentRow> {
  const { rows } = await client.query(
    `INSERT INTO catalogue_document
       ("tenantId", "title", "sourceType", "mimeType", "content", "contentHash", "createdById")
     VALUES ($1, 'Live catalogue snapshot', 'CATALOGUE_SYNC', 'text/plain', $2, $3, $4)
     ON CONFLICT ("tenantId") WHERE "sourceType" = 'CATALOGUE_SYNC'
     DO UPDATE SET "content" = EXCLUDED."content", "contentHash" = EXCLUDED."contentHash",
                   "status" = 'QUEUED', "error" = NULL, "updatedAt" = now()
     RETURNING ${DOC_COLUMNS}`,
    [tenantId, content, contentHash, createdById],
  );
  return mapDoc(rows[0] as Record<string, unknown>);
}

export async function listDocuments(client: SqlClient, tenantId: string): Promise<CatalogueDocumentRow[]> {
  const { rows } = await client.query(
    `SELECT ${DOC_COLUMNS} FROM catalogue_document
      WHERE "tenantId" = $1 ORDER BY "createdAt" DESC LIMIT 200`,
    [tenantId],
  );
  return rows.map(mapDoc);
}

export async function getDocumentWithContent(
  client: SqlClient,
  tenantId: string,
  documentId: string,
): Promise<(CatalogueDocumentRow & { content: string }) | null> {
  const { rows } = await client.query(
    `SELECT ${DOC_COLUMNS}, "content" FROM catalogue_document
      WHERE "tenantId" = $1 AND "id" = $2`,
    [tenantId, documentId],
  );
  const row = rows[0];
  return row ? { ...mapDoc(row), content: String(row['content']) } : null;
}

export async function setDocumentStatus(
  client: SqlClient,
  tenantId: string,
  documentId: string,
  status: DocumentStatus,
  error: string | null = null,
): Promise<void> {
  await client.query(
    `UPDATE catalogue_document SET "status" = $3, "error" = $4, "updatedAt" = now()
      WHERE "tenantId" = $1 AND "id" = $2`,
    [tenantId, documentId, status, error ? error.slice(0, 500) : null],
  );
}

export async function deleteDocument(client: SqlClient, tenantId: string, documentId: string): Promise<boolean> {
  const { rows } = await client.query(
    `DELETE FROM catalogue_document WHERE "tenantId" = $1 AND "id" = $2 RETURNING "id"`,
    [tenantId, documentId],
  );
  return rows.length > 0;
}

// ─── Chunks ──────────────────────────────────────────────

export interface ChunkInput {
  content: string;
  embedding: number[];
  injectionFlags: string[];
}

/** Atomically swaps a document's chunks and marks it READY. */
export async function replaceChunks(
  client: SqlClient,
  tenantId: string,
  documentId: string,
  chunks: ChunkInput[],
  embeddingModel: string,
): Promise<void> {
  await client.query(
    `DELETE FROM catalogue_chunk WHERE "tenantId" = $1 AND "documentId" = $2`,
    [tenantId, documentId],
  );

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i] as ChunkInput;
    await client.query(
      `INSERT INTO catalogue_chunk ("tenantId", "documentId", "chunkIndex", "content", "embedding", "injectionFlags")
       VALUES ($1, $2, $3, $4, $5::vector, $6::text[])`,
      [tenantId, documentId, i, chunk.content, toVectorLiteral(chunk.embedding), chunk.injectionFlags],
    );
  }

  const flagged = chunks.filter((c) => c.injectionFlags.length > 0).length;
  await client.query(
    `UPDATE catalogue_document
        SET "status" = 'READY', "error" = NULL, "chunkCount" = $3, "flaggedChunkCount" = $4,
            "embeddingModel" = $5, "updatedAt" = now()
      WHERE "tenantId" = $1 AND "id" = $2`,
    [tenantId, documentId, chunks.length, flagged, embeddingModel],
  );
}

export interface ChunkMatch {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  sourceType: DocumentSourceType;
  content: string;
  injectionFlags: string[];
  score: number;
}

export async function searchChunks(
  client: SqlClient,
  tenantId: string,
  queryEmbedding: number[],
  limit: number,
  embeddingModel: string,
): Promise<ChunkMatch[]> {
  const { rows } = await client.query(
    `SELECT c."id", c."documentId", d."title", d."sourceType", c."content", c."injectionFlags",
            1 - (c."embedding" <=> $2::vector) AS "score"
       FROM catalogue_chunk c
       JOIN catalogue_document d ON d."id" = c."documentId" AND d."tenantId" = c."tenantId"
      WHERE c."tenantId" = $1 AND d."status" = 'READY' AND d."embeddingModel" = $4
      ORDER BY c."embedding" <=> $2::vector
      LIMIT $3`,
    [tenantId, toVectorLiteral(queryEmbedding), limit, embeddingModel],
  );
  return rows.map((r) => ({
    chunkId: String(r['id']),
    documentId: String(r['documentId']),
    documentTitle: String(r['title']),
    sourceType: r['sourceType'] as DocumentSourceType,
    content: String(r['content']),
    injectionFlags: (r['injectionFlags'] as string[] | null) ?? [],
    score: Math.round(Number(r['score']) * 1000) / 1000,
  }));
}

// ─── Live inventory (stock + price tools) ────────────────

const PRODUCT_LABEL = `concat_ws(' ', b."name", m."name", cw."name", cw."officialSku")`;

function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** Builds "every token appears somewhere in the product label" filters. */
function productFilter(product: string | undefined, params: unknown[]): string {
  if (!product) return '';
  const tokens = product
    .toLowerCase()
    .split(/[^a-z0-9.\-]+/)
    .filter((t) => t.length > 0)
    .slice(0, 6);
  // A product filter with no searchable words matches nothing, not everything.
  if (!tokens.length) return ' AND false';
  return tokens
    .map((token) => {
      params.push(`%${escapeLike(token)}%`);
      return ` AND ${PRODUCT_LABEL} ILIKE $${params.length}`;
    })
    .join('');
}

export interface InventoryFilters {
  product?: string;
  sizeUs?: number;
  conditionGrade?: string;
}

export interface StockRow {
  product: string;
  sku: string;
  sizeUs: number;
  conditionGrade: string;
  available: number;
  sampleRefs: string[];
}

export async function checkStock(
  client: SqlClient,
  tenantId: string,
  filters: InventoryFilters,
): Promise<StockRow[]> {
  const params: unknown[] = [tenantId];
  let where = `p."tenantId" = $1 AND p."status"::text = 'AVAILABLE'`;
  where += productFilter(filters.product, params);
  if (filters.sizeUs !== undefined) {
    params.push(filters.sizeUs);
    where += ` AND p."sizeUs" = $${params.length}`;
  }
  if (filters.conditionGrade) {
    params.push(filters.conditionGrade);
    where += ` AND p."conditionGrade" ILIKE $${params.length}`;
  }

  const { rows } = await client.query(
    `SELECT concat_ws(' ', b."name", m."name", cw."name") AS "product", cw."officialSku" AS "sku",
            p."sizeUs", p."conditionGrade", count(*)::int AS "available",
            (array_agg(p."internalRef" ORDER BY p."internalRef"))[1:3] AS "sampleRefs"
       FROM pair p
       JOIN colorway cw ON cw."id" = p."colorwayId"
       JOIN model m ON m."id" = cw."modelId"
       JOIN brand b ON b."id" = m."brandId"
      WHERE ${where}
      GROUP BY 1, 2, 3, 4
      ORDER BY 1, 3, 4
      LIMIT 40`,
    params,
  );
  return rows.map((r) => ({
    product: String(r['product']),
    sku: String(r['sku']),
    sizeUs: Number(r['sizeUs']),
    conditionGrade: String(r['conditionGrade']),
    available: Number(r['available']),
    sampleRefs: (r['sampleRefs'] as string[] | null) ?? [],
  }));
}

export interface PriceRow {
  product: string;
  sku: string;
  sizeUs: number | null;
  availablePairs: number;
  minAskingPrice: number;
  maxAskingPrice: number;
  avgAskingPrice: number;
}

/** Asking prices only. The role has no grant on costPrice, so cost can never be selected here. */
export async function getPrices(
  client: SqlClient,
  tenantId: string,
  filters: InventoryFilters,
): Promise<PriceRow[]> {
  const params: unknown[] = [tenantId];
  let where = `p."tenantId" = $1 AND p."status"::text = 'AVAILABLE'`;
  where += productFilter(filters.product, params);
  const bySize = filters.sizeUs !== undefined;
  if (bySize) {
    params.push(filters.sizeUs);
    where += ` AND p."sizeUs" = $${params.length}`;
  }

  const { rows } = await client.query(
    `SELECT concat_ws(' ', b."name", m."name", cw."name") AS "product", cw."officialSku" AS "sku",
            ${bySize ? 'p."sizeUs"' : 'NULL::numeric'} AS "sizeUs",
            count(*)::int AS "availablePairs",
            min(p."askingPrice") AS "min", max(p."askingPrice") AS "max", avg(p."askingPrice") AS "avg"
       FROM pair p
       JOIN colorway cw ON cw."id" = p."colorwayId"
       JOIN model m ON m."id" = cw."modelId"
       JOIN brand b ON b."id" = m."brandId"
      WHERE ${where}
      GROUP BY 1, 2, 3
      ORDER BY 1
      LIMIT 25`,
    params,
  );
  return rows.map((r) => ({
    product: String(r['product']),
    sku: String(r['sku']),
    sizeUs: r['sizeUs'] === null ? null : Number(r['sizeUs']),
    availablePairs: Number(r['availablePairs']),
    minAskingPrice: Number(r['min']),
    maxAskingPrice: Number(r['max']),
    avgAskingPrice: Math.round(Number(r['avg'])),
  }));
}

export interface CatalogueSnapshotRow {
  product: string;
  sku: string;
  releaseYear: string;
  category: string;
  sizes: number[];
  conditions: string[];
  availablePairs: number;
  minAskingPrice: number;
  maxAskingPrice: number;
}

/** Per-product summary of available stock used to build the catalogue document. */
export async function loadCatalogueSnapshot(client: SqlClient, tenantId: string): Promise<CatalogueSnapshotRow[]> {
  const { rows } = await client.query(
    `SELECT concat_ws(' ', b."name", m."name", cw."name") AS "product", cw."officialSku" AS "sku",
            cw."releaseYear", cw."category"::text AS "category",
            array_agg(DISTINCT p."sizeUs" ORDER BY p."sizeUs") AS "sizes",
            array_agg(DISTINCT p."conditionGrade") AS "conditions",
            count(*)::int AS "availablePairs",
            min(p."askingPrice") AS "min", max(p."askingPrice") AS "max"
       FROM pair p
       JOIN colorway cw ON cw."id" = p."colorwayId"
       JOIN model m ON m."id" = cw."modelId"
       JOIN brand b ON b."id" = m."brandId"
      WHERE p."tenantId" = $1 AND p."status"::text = 'AVAILABLE'
      GROUP BY 1, 2, 3, 4
      ORDER BY 1
      LIMIT 2000`,
    [tenantId],
  );
  return rows.map((r) => ({
    product: String(r['product']),
    sku: String(r['sku']),
    releaseYear: String(r['releaseYear']),
    category: String(r['category']),
    sizes: ((r['sizes'] as unknown[]) ?? []).map(Number),
    conditions: ((r['conditions'] as unknown[]) ?? []).map(String),
    availablePairs: Number(r['availablePairs']),
    minAskingPrice: Number(r['min']),
    maxAskingPrice: Number(r['max']),
  }));
}
