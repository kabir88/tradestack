import { createHash } from 'crypto';

/** Must match the vector(N) column in migrations/006_catalogue_assistant.sql. */
export const EMBEDDING_DIMENSIONS = 1024;

export type EmbeddingInputType = 'document' | 'query';

export interface EmbeddingProvider {
  readonly name: string;
  embed(texts: string[], inputType: EmbeddingInputType): Promise<number[][]>;
}

const VOYAGE_URL = 'https://api.voyageai.com/v1/embeddings';
const VOYAGE_BATCH = 64;

/**
 * Voyage AI embeddings (Anthropic's recommended embeddings partner).
 * Retrieval quality improves when documents and queries are embedded with
 * their matching input_type.
 */
export class VoyageEmbeddings implements EmbeddingProvider {
  readonly name: string;

  constructor(
    private readonly apiKey: string,
    private readonly model = process.env['VOYAGE_MODEL'] ?? 'voyage-3.5',
    private readonly fetchImpl: typeof fetch = fetch,
  ) {
    this.name = `voyage:${model}`;
  }

  async embed(texts: string[], inputType: EmbeddingInputType): Promise<number[][]> {
    const out: number[][] = [];
    for (let i = 0; i < texts.length; i += VOYAGE_BATCH) {
      const batch = texts.slice(i, i + VOYAGE_BATCH);
      const res = await this.fetchImpl(VOYAGE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
        body: JSON.stringify({
          input: batch,
          model: this.model,
          input_type: inputType,
          output_dimension: EMBEDDING_DIMENSIONS,
        }),
      });
      if (!res.ok) {
        throw new Error(`Embedding request failed with status ${res.status}`);
      }
      const body = (await res.json()) as { data?: Array<{ embedding: number[]; index: number }> };
      const rows = [...(body.data ?? [])].sort((a, b) => a.index - b.index);
      if (rows.length !== batch.length) {
        throw new Error('Embedding response size mismatch');
      }
      for (const row of rows) {
        assertDimensions(row.embedding);
        out.push(row.embedding);
      }
    }
    return out;
  }
}

/**
 * Deterministic feature-hashing embedder. Used by the test suite and as a
 * fallback when no embeddings key is configured. It captures word overlap
 * only, so semantic quality is far below Voyage.
 */
export class HashingEmbeddings implements EmbeddingProvider {
  readonly name = 'local:hashing';

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((text) => {
      const vec = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
      const tokens = text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
      for (const token of tokens) {
        const digest = createHash('sha256').update(token).digest();
        const index = digest.readUInt32BE(0) % EMBEDDING_DIMENSIONS;
        const sign = (digest[4] ?? 0) & 1 ? 1 : -1;
        vec[index] = (vec[index] ?? 0) + sign;
      }
      const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
      return vec.map((v) => v / norm);
    });
  }
}

export function assertDimensions(vector: number[]): void {
  if (vector.length !== EMBEDDING_DIMENSIONS || vector.some((v) => !Number.isFinite(v))) {
    throw new Error(`Embedding must be ${EMBEDDING_DIMENSIONS} finite numbers`);
  }
}

/** Serialises an embedding to pgvector's text format: [0.1,0.2,...] */
export function toVectorLiteral(vector: number[]): string {
  assertDimensions(vector);
  return `[${vector.join(',')}]`;
}

let provider: EmbeddingProvider | null = null;

export function getEmbeddingProvider(): EmbeddingProvider {
  if (provider) return provider;
  const key = process.env['VOYAGE_API_KEY'];
  if (key) {
    provider = new VoyageEmbeddings(key);
  } else {
    // Keyword-level matching only. Each document records the model that
    // embedded it, so adding VOYAGE_API_KEY later just needs a reindex.
    console.warn('[assistant] VOYAGE_API_KEY not set, using local hashing embeddings');
    provider = new HashingEmbeddings();
  }
  return provider;
}
