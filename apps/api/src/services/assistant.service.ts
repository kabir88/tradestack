import Anthropic from '@anthropic-ai/sdk';
import { waitUntil } from '@vercel/functions';
import { getAssistantDb, withTenant } from '../lib/assistant/tenant-db';
import { getEmbeddingProvider } from '../lib/assistant/embeddings';
import type { AppError } from '../middleware/error';
import { enqueueIngestion } from '../jobs/catalogue-queue';
import { runAssistant, type AssistantReply, type ChatTurn, type MessagesClient } from './assistant/agent';
import {
  deleteDocument as deleteDocumentRow,
  getDocumentWithContent,
  listDocuments as listDocumentRows,
  setDocumentStatus,
  type CatalogueDocumentRow,
} from './assistant/catalogue-store';
import {
  createCatalogueSyncDocument,
  createDocument,
  processDocument,
  type CreateDocumentInput,
  type IngestionJobData,
} from './assistant/ingestion.service';

function appError(message: string, statusCode: number, code: string): AppError {
  return Object.assign(new Error(message), { statusCode, code });
}

let anthropic: MessagesClient | null = null;

function getAnthropic(): MessagesClient {
  if (anthropic) return anthropic;
  const apiKey = process.env['ANTHROPIC_API_KEY'];
  if (!apiKey) throw appError('The assistant is not configured', 503, 'ASSISTANT_UNAVAILABLE');
  anthropic = new Anthropic({ apiKey, maxRetries: 2, timeout: 60_000 });
  return anthropic;
}

const MODEL = process.env['ASSISTANT_MODEL'] ?? 'claude-sonnet-5-5';

/**
 * Two ingestion modes:
 *   - "queue": BullMQ job picked up by the worker (jobs/workers.ts), with
 *     retries. Use when a worker is running on Railway or Render.
 *   - "background" (default): runs after the HTTP response. On Vercel,
 *     waitUntil keeps the function alive until ingestion finishes, so no
 *     separate worker is needed. Documents are capped at 400 chunks, which
 *     fits well inside the function time limit.
 */
async function dispatchIngestion(data: IngestionJobData, refresh = false): Promise<void> {
  const mode = process.env['INGESTION_MODE'] ?? 'background';
  if (mode !== 'queue') {
    const task = processDocument({ db: getAssistantDb(), embeddings: getEmbeddingProvider() }, data)
      .then((r) => console.log(`[assistant] ingested ${data.documentId}: ${r.chunks} chunks, ${r.flagged} flagged`))
      .catch((err: unknown) => console.error('[assistant] background ingestion failed', err));
    waitUntil(task);
    return;
  }
  try {
    await enqueueIngestion(data, { refresh });
  } catch (err) {
    console.error('[assistant] enqueue failed', err);
    await withTenant(getAssistantDb(), data.tenantId, (c) =>
      setDocumentStatus(c, data.tenantId, data.documentId, 'FAILED', 'Ingestion queue unavailable'),
    );
    throw appError('Ingestion queue is unavailable, please try again', 503, 'QUEUE_UNAVAILABLE');
  }
}

export const assistantService = {
  async chat(tenant: { id: string; name: string; currency?: string }, history: ChatTurn[]): Promise<AssistantReply> {
    return runAssistant({
      client: getAnthropic(),
      model: MODEL,
      tenantName: tenant.name,
      history,
      tools: { tenantId: tenant.id, db: getAssistantDb(), embeddings: getEmbeddingProvider(), currency: tenant.currency },
    });
  },

  /** Flags READY documents embedded with a different model than the active one. */
  async listDocuments(tenantId: string): Promise<Array<CatalogueDocumentRow & { needsReindex: boolean }>> {
    const active = getEmbeddingProvider().name;
    const rows = await withTenant(getAssistantDb(), tenantId, (c) => listDocumentRows(c, tenantId));
    return rows.map((d) => ({ ...d, needsReindex: d.status === 'READY' && d.embeddingModel !== active }));
  },

  async reindexDocument(tenantId: string, documentId: string): Promise<void> {
    const found = await withTenant(getAssistantDb(), tenantId, async (c) => {
      const doc = await getDocumentWithContent(c, tenantId, documentId);
      if (doc) await setDocumentStatus(c, tenantId, documentId, 'QUEUED');
      return Boolean(doc);
    });
    if (!found) throw appError('Document not found', 404, 'NOT_FOUND');
    await dispatchIngestion({ tenantId, documentId }, true);
  },

  async addDocument(
    tenantId: string,
    input: CreateDocumentInput,
  ): Promise<{ document: CatalogueDocumentRow; duplicate: boolean }> {
    const result = await createDocument({ db: getAssistantDb() }, tenantId, input);
    if (!result.duplicate) {
      await dispatchIngestion({ tenantId, documentId: result.document.id });
    }
    return result;
  },

  async syncCatalogue(tenantId: string, userId: string, money?: { currency: string; locale: string }): Promise<CatalogueDocumentRow> {
    const document = await createCatalogueSyncDocument({ db: getAssistantDb() }, tenantId, userId, money);
    await dispatchIngestion({ tenantId, documentId: document.id }, true);
    return document;
  },

  async deleteDocument(tenantId: string, documentId: string): Promise<void> {
    const deleted = await withTenant(getAssistantDb(), tenantId, (c) => deleteDocumentRow(c, tenantId, documentId));
    if (!deleted) throw appError('Document not found', 404, 'NOT_FOUND');
  },
};
