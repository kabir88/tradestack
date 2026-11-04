# Catalogue Assistant

An AI assistant inside the dashboard that answers staff questions about a wholesaler's own products, live stock, asking prices and uploaded documents. Built on the Claude API with tool calling, pgvector retrieval, a BullMQ ingestion queue and Postgres row-level security.

Security design and residual risks: [`security/prompt-injection-threat-model.md`](security/prompt-injection-threat-model.md).

## How a question is answered

```
Dashboard /assistant
   │  POST /v1/assistant/chat  { messages }          auth → tenant → inventory:read
   ▼
assistant.service.chat()
   │  runAssistant(): Claude tool-calling loop, max 4 tool rounds
   │
   ├─ search_catalogue ─▶ embed query (Voyage) ─▶ pgvector cosine search on catalogue_chunk
   ├─ check_stock ──────▶ live AVAILABLE pair counts by product, size, condition
   └─ get_price ────────▶ live asking-price range (never cost)
          │
          └─ every query: withTenant() → SET LOCAL ROLE catalogue_assistant
                                          + app.current_tenant_id = req.tenant.id
```

The reply returns the answer plus a trace of tool calls and the documents used, which the UI shows under each answer. Answers render as plain text.

## How documents are ingested

```
Upload (.txt/.md/.csv ≤ 1 MB) or paste ─▶ catalogue_document (QUEUED)
Sync button ─▶ render live inventory to text ─▶ catalogue_document (CATALOGUE_SYNC)
        │
        └─ enqueue { tenantId, documentId } on BullMQ "catalogue-ingestion"
                │
                ▼  worker (apps/api/src/jobs/workers.ts)
        normalise → chunk (≈1,200 chars, paragraph-aware) → flag injection patterns
        → embed (Voyage, input_type=document) → replace chunks → READY
        (queue mode: 3 attempts, exponential backoff; FAILED with a message after that)
```

## Data model

Defined in `packages/db/migrations/006_catalogue_assistant.sql` (mirrored in `schema.prisma`).

| Table | Purpose |
|---|---|
| `catalogue_document` | Raw text, status, chunk counts, flagged-chunk count. One `CATALOGUE_SYNC` row per tenant. |
| `catalogue_chunk` | Chunk text, `vector(1024)` embedding (HNSW cosine index), injection flags. Composite FK to `(documentId, tenantId)`. |

The `catalogue_assistant` role has no `BYPASSRLS`, has `FORCE ROW LEVEL SECURITY` policies on both tables, SELECT on 11 named `pair` columns (not `costPrice`) and on brand, model and colourway, and nothing else.

> **Exception to the Prisma-only rule.** Assistant queries use parameterised SQL through `pg` because Prisma cannot express pgvector operators or `SET LOCAL ROLE`. All of it lives in `services/assistant/catalogue-store.ts`.

## API

| Method | Route | Permission | Notes |
|---|---|---|---|
| POST | `/v1/assistant/chat` | `inventory:read` | `{ messages: [{ role, content }] }`, up to 20 turns, last turn from user. 20 per minute per user. |
| GET | `/v1/assistant/documents` | `inventory:read` | Newest first |
| POST | `/v1/assistant/documents` | `inventory:write` | Paste: `{ title, content }`. 202 when queued, 200 for a duplicate. |
| POST | `/v1/assistant/documents/upload` | `inventory:write` | Multipart field `file` |
| POST | `/v1/assistant/sync` | `inventory:write` | Rebuild the catalogue snapshot |
| POST | `/v1/assistant/documents/:id/reindex` | `inventory:write` | Re-embed with the active model |
| DELETE | `/v1/assistant/documents/:id` | `inventory:write` | Removes the document and its chunks |

## Setup

1. **Database.** Restore the Supabase project if paused, then run `006_catalogue_assistant.sql` in the SQL editor (it enables `vector`, creates the role, tables and policies; safe to re-run).
2. **Environment** (`apps/api/.env`, see `.env.example`): `ANTHROPIC_API_KEY`, `VOYAGE_API_KEY`, `ASSISTANT_DATABASE_URL` (or `DIRECT_DATABASE_URL`), `UPSTASH_REDIS_URL`. In production also set `ASSISTANT_DB_SSL_CA`.
3. **Ingestion.** By default (`INGESTION_MODE=background`) documents are processed right after the upload response; on Vercel, `waitUntil` keeps the function alive until it finishes, so no extra service is needed. To move to the BullMQ queue with retries, set `INGESTION_MODE=queue` and run the worker as a long-lived service (Railway or Render):
   ```bash
   pnpm --filter @kicksvault/api build
   pnpm --filter @kicksvault/api workers
   ```
4. **Embeddings.** Without `VOYAGE_API_KEY` the assistant falls back to keyword-level local embeddings. Each document records the model that embedded it and search only compares matching vectors, so after adding the key, press **Sync** and **Reindex** on older documents.
5. **First use.** Open Assistant in the dashboard, press **Sync** to index current inventory, then upload policies or product sheets.

## Tests

```bash
pnpm --filter @kicksvault/api test
```

49 tests across three suites. The database suites run the real migration on PGlite (Postgres compiled to WebAssembly, with pgvector), so RLS, column grants and vector search are exercised without Docker or a cloud database.

| Suite | Covers |
|---|---|
| `tenant-isolation.test.ts` | RLS on reads, writes, updates and deletes; no-tenant sessions; cost price and other tables denied; inventory read-only; LIKE escaping |
| `assistant-agent.test.ts` | Ingestion status and flagging; dedupe; failure handling; cross-tenant job ids; strict tool schemas; delimiter escaping; tool loop, round limit, error hiding; a model that obeys an injected document still cannot reach another tenant |
| `text-processing.test.ts` | Chunking limits and overlap; hidden-character stripping; injection heuristics with benign controls; prompt escaping; embedding validation |
