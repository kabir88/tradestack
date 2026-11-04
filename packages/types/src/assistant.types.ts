// Catalogue assistant API contracts (apps/api/src/routes/assistant.ts)

export type CatalogueDocumentStatus = 'QUEUED' | 'PROCESSING' | 'READY' | 'FAILED';
export type CatalogueDocumentSource = 'UPLOAD' | 'PASTE' | 'CATALOGUE_SYNC';

export interface CatalogueDocument {
  id: string;
  tenantId: string;
  title: string;
  sourceType: CatalogueDocumentSource;
  mimeType: string | null;
  status: CatalogueDocumentStatus;
  error: string | null;
  chunkCount: number;
  flaggedChunkCount: number;
  embeddingModel: string | null;
  /** True when the document was embedded by a different model than the active one. */
  needsReindex: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AssistantChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AssistantToolCall {
  name: string;
  input: unknown;
  ok: boolean;
  summary: string;
}

export interface AssistantSource {
  documentId: string;
  documentTitle: string;
  chunkId: string;
  score: number;
  flagged: boolean;
}

export interface AssistantReply {
  answer: string;
  toolCalls: AssistantToolCall[];
  sources: AssistantSource[];
  stopReason: string | null;
  usage: { inputTokens: number; outputTokens: number };
}

export interface AddDocumentResult {
  document: CatalogueDocument;
  duplicate: boolean;
}
