import { createHash } from 'crypto';
import { withTenant, type SqlTransactor } from '../../lib/assistant/tenant-db';
import { chunkText, normaliseText } from '../../lib/assistant/chunker';
import { detectInjection } from '../../lib/assistant/untrusted';
import type { EmbeddingProvider } from '../../lib/assistant/embeddings';
import {
  findDocumentByHash,
  getDocumentWithContent,
  insertDocument,
  loadCatalogueSnapshot,
  replaceChunks,
  setDocumentStatus,
  upsertSyncDocument,
  type CatalogueDocumentRow,
  type CatalogueSnapshotRow,
  type DocumentSourceType,
} from './catalogue-store';

export const MAX_DOCUMENT_CHARS = 200_000;
export const MAX_CHUNKS_PER_DOCUMENT = 400;

export interface IngestionDeps {
  db: SqlTransactor;
  embeddings: EmbeddingProvider;
}

/** What the job queue carries. Only ids: the worker reloads everything under RLS. */
export interface IngestionJobData {
  tenantId: string;
  documentId: string;
}

export function hashContent(content: string): string {
  return createHash('sha256').update(content).digest('hex');
}

export interface CreateDocumentInput {
  title: string;
  content: string;
  sourceType: Exclude<DocumentSourceType, 'CATALOGUE_SYNC'>;
  mimeType: string | null;
  createdById: string;
}

/**
 * Stores the raw document (status QUEUED). Returns `duplicate: true` without
 * creating a new row when the tenant already uploaded identical content.
 */
export async function createDocument(
  deps: Pick<IngestionDeps, 'db'>,
  tenantId: string,
  input: CreateDocumentInput,
): Promise<{ document: CatalogueDocumentRow; duplicate: boolean }> {
  const content = normaliseText(input.content);
  if (!content) throw Object.assign(new Error('Document is empty'), { statusCode: 422, code: 'VALIDATION_ERROR' });
  if (content.length > MAX_DOCUMENT_CHARS) {
    throw Object.assign(new Error(`Document exceeds ${MAX_DOCUMENT_CHARS} characters`), {
      statusCode: 413,
      code: 'DOCUMENT_TOO_LARGE',
    });
  }
  const contentHash = hashContent(content);

  return withTenant(deps.db, tenantId, async (client) => {
    const existing = await findDocumentByHash(client, tenantId, contentHash);
    if (existing) return { document: existing, duplicate: true };
    const document = await insertDocument(client, tenantId, {
      title: input.title.trim().slice(0, 200),
      sourceType: input.sourceType,
      mimeType: input.mimeType,
      content,
      contentHash,
      createdById: input.createdById,
    });
    return { document, duplicate: false };
  });
}

/**
 * Worker step: chunk, scan, embed and store. Embedding happens outside the
 * write transaction so no database connection is held during network calls.
 */
export async function processDocument(deps: IngestionDeps, job: IngestionJobData): Promise<{ chunks: number; flagged: number }> {
  const doc = await withTenant(deps.db, job.tenantId, async (client) => {
    const found = await getDocumentWithContent(client, job.tenantId, job.documentId);
    if (found) await setDocumentStatus(client, job.tenantId, job.documentId, 'PROCESSING');
    return found;
  });
  if (!doc) return { chunks: 0, flagged: 0 }; // deleted before the job ran

  try {
    const texts = chunkText(doc.content);
    if (texts.length > MAX_CHUNKS_PER_DOCUMENT) {
      throw new Error(`Document produced ${texts.length} chunks; the limit is ${MAX_CHUNKS_PER_DOCUMENT}`);
    }
    // Embed with the title so a chunk keeps its context ("Returns policy: ...").
    const vectors = texts.length
      ? await deps.embeddings.embed(texts.map((t) => `${doc.title}\n\n${t}`), 'document')
      : [];

    const chunks = texts.map((content, i) => ({
      content,
      embedding: vectors[i] as number[],
      injectionFlags: detectInjection(content),
    }));

    await withTenant(deps.db, job.tenantId, (client) => replaceChunks(client, job.tenantId, job.documentId, chunks, deps.embeddings.name));

    return { chunks: chunks.length, flagged: chunks.filter((c) => c.injectionFlags.length).length };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Ingestion failed';
    await withTenant(deps.db, job.tenantId, (client) =>
      setDocumentStatus(client, job.tenantId, job.documentId, 'FAILED', message),
    );
    throw err;
  }
}

type MoneyFormat = { currency: string; locale: string };
const DEFAULT_MONEY: MoneyFormat = { currency: 'NGN', locale: 'en-NG' };

function formatPrice(n: number, money: MoneyFormat): string {
  return `${money.currency} ${Math.round(n).toLocaleString(money.locale)}`;
}

/** Renders available stock as one paragraph per product, so each product becomes its own chunk. */
export function renderCatalogue(rows: CatalogueSnapshotRow[], money: MoneyFormat = DEFAULT_MONEY): string {
  if (!rows.length) return 'No pairs are currently available in this catalogue.';
  return rows
    .map((r) =>
      [
        `Product: ${r.product}`,
        `SKU: ${r.sku}. Release year: ${r.releaseYear}. Category: ${r.category.replace(/_/g, ' ').toLowerCase()}.`,
        `Available pairs: ${r.availablePairs}. Sizes (US): ${r.sizes.join(', ')}. Conditions: ${r.conditions.join(', ')}.`,
        `Asking price range at snapshot time: ${formatPrice(r.minAskingPrice, money)} to ${formatPrice(r.maxAskingPrice, money)}.`,
      ].join('\n'),
    )
    .join('\n\n');
}

/** Rebuilds the searchable catalogue document from live inventory, then queues it. */
export async function createCatalogueSyncDocument(
  deps: Pick<IngestionDeps, 'db'>,
  tenantId: string,
  userId: string | null,
  money: MoneyFormat = DEFAULT_MONEY,
): Promise<CatalogueDocumentRow> {
  return withTenant(deps.db, tenantId, async (client) => {
    const rows = await loadCatalogueSnapshot(client, tenantId);
    const content = renderCatalogue(rows, money);
    return upsertSyncDocument(client, tenantId, content, hashContent(content), userId);
  });
}
