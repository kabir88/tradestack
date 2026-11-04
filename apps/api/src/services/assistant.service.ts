import Anthropic from '@anthropic-ai/sdk';
import { getAssistantDb, withTenant } from '../lib/assistant/tenant-db';
import { getEmbeddingProvider } from '../lib/assistant/embeddings';
import type { AppError } from '../middleware/error';
import { enqueueIngestion } from '../jobs/catalogue-queue';
import { runAssistant, type AssistantReply, type ChatTurn, type MessagesClient } from './assistant/agent';
import {
  deleteDocument as deleteDocumentRow,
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
 * Queues ingestion. INGESTION_MODE=inline runs it in-process instead, for
 * local development without Redis. Never use inline mode on Vercel, where
 * work after the response is not guaranteed to finish.
 */
async function dispatchIngestion(data: IngestionJobData, refresh = false): Promise<void> {
  if (process.env['INGESTION_MODE'] === 'inline') {
    setImmediate(() => {
      processDocument({ db: getAssistantDb(), embeddings: getEmbeddingProvider() }, data).catch((err: unknown) =>
        console.error('[assistant] inline ingestion failed', err),
      );
    });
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
  async chat(tenant: { id: string; name: string }, history: ChatTurn[]): Promise<AssistantReply> {
    return runAssistant({
      client: getAnthropic(),
      model: MODEL,
      tenantName: tenant.name,
      history,
      tools: { tenantId: tenant.id, db: getAssistantDb(), embeddings: getEmbeddingProvider() },
    });
  },

  async listDocuments(tenantId: string): Promise<CatalogueDocumentRow[]> {
    return withTenant(getAssistantDb(), tenantId, (c) => listDocumentRows(c, tenantId));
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

  async syncCatalogue(tenantId: string, userId: string): Promise<CatalogueDocumentRow> {
    const document = await createCatalogueSyncDocument({ db: getAssistantDb() }, tenantId, userId);
    await dispatchIngestion({ tenantId, documentId: document.id }, true);
    return document;
  },

  async deleteDocument(tenantId: string, documentId: string): Promise<void> {
    const deleted = await withTenant(getAssistantDb(), tenantId, (c) => deleteDocumentRow(c, tenantId, documentId));
    if (!deleted) throw appError('Document not found', 404, 'NOT_FOUND');
  },
};
