import 'dotenv/config';
import { Worker } from 'bullmq';
import { CATALOGUE_QUEUE, INGEST_JOB, redisConnection } from './catalogue-queue';
import { processDocument, type IngestionJobData } from '../services/assistant/ingestion.service';
import { getAssistantDb } from '../lib/assistant/tenant-db';
import { getEmbeddingProvider } from '../lib/assistant/embeddings';

/**
 * Long-running worker process (`pnpm --filter @tradestack/api workers` after a
 * build). Run it on Railway or Render: Vercel functions cannot host a worker.
 */
function start(): void {
  const connection = redisConnection();
  if (!connection) throw new Error('REDIS_URL or UPSTASH_REDIS_URL must be set');

  const deps = { db: getAssistantDb(), embeddings: getEmbeddingProvider() };

  const worker = new Worker<IngestionJobData>(
    CATALOGUE_QUEUE,
    async (job) => {
      if (job.name !== INGEST_JOB) throw new Error(`Unknown job: ${job.name}`);
      const result = await processDocument(deps, job.data);
      return result;
    },
    { connection, concurrency: Number(process.env['INGESTION_CONCURRENCY'] ?? 2) },
  );

  worker.on('completed', (job, result: { chunks: number; flagged: number }) => {
    console.log(`[ingestion] ${job.id} done: ${result.chunks} chunks, ${result.flagged} flagged`);
  });
  worker.on('failed', (job, err) => {
    console.error(`[ingestion] ${job?.id ?? 'unknown'} failed (attempt ${job?.attemptsMade ?? 0}): ${err.message}`);
  });

  const shutdown = async () => {
    await worker.close();
    process.exit(0);
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  console.log(`[ingestion] worker listening on "${CATALOGUE_QUEUE}" with ${deps.embeddings.name}`);
}

start();
