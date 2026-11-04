import { Queue, type ConnectionOptions } from 'bullmq';
import type { IngestionJobData } from '../services/assistant/ingestion.service';

export const CATALOGUE_QUEUE = 'catalogue-ingestion';
export const INGEST_JOB = 'ingest-document';

/** Parses REDIS_URL (or the existing UPSTASH_REDIS_URL) into BullMQ options. */
export function redisConnection(): ConnectionOptions | null {
  const raw = process.env['REDIS_URL'] ?? process.env['UPSTASH_REDIS_URL'];
  if (!raw) return null;
  const url = new URL(raw);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username ? decodeURIComponent(url.username) : undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    tls: url.protocol === 'rediss:' ? {} : undefined,
    // Required by BullMQ workers; harmless for producers.
    maxRetriesPerRequest: null,
  };
}

let queue: Queue<IngestionJobData> | null = null;

function getQueue(): Queue<IngestionJobData> {
  if (queue) return queue;
  const connection = redisConnection();
  if (!connection) throw new Error('REDIS_URL or UPSTASH_REDIS_URL must be set to enqueue ingestion jobs');
  queue = new Queue<IngestionJobData>(CATALOGUE_QUEUE, { connection });
  return queue;
}

/**
 * Hands a document to the ingestion worker. The job id is derived from the
 * document id, so double-submits collapse into one job. Payload is ids only.
 */
export async function enqueueIngestion(data: IngestionJobData, opts: { refresh?: boolean } = {}): Promise<void> {
  const jobId = opts.refresh ? `doc-${data.documentId}-${Date.now()}` : `doc-${data.documentId}`;
  await getQueue().add(INGEST_JOB, data, {
    jobId,
    attempts: 3,
    backoff: { type: 'exponential', delay: 5_000 },
    removeOnComplete: { count: 500 },
    removeOnFail: { count: 1_000 },
  });
}
