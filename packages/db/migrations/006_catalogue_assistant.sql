-- 006_catalogue_assistant.sql
-- Product catalogue assistant: pgvector storage, tenant isolation and a
-- least-privilege database role for every assistant query.
--
-- Run in Supabase -> SQL Editor (or psql against DIRECT_DATABASE_URL) after
-- migrations 004 and 005. The file is additive and safe to re-run.
--
-- How isolation works
--   1. The API opens a transaction, runs SET LOCAL ROLE catalogue_assistant and
--      sets app.current_tenant_id from the authenticated user's tenant.
--   2. catalogue_assistant has no BYPASSRLS, so every row it touches is filtered
--      by the policies below. A query that forgets its tenant filter still only
--      sees the current tenant's rows.
--   3. FORCE ROW LEVEL SECURITY applies the policies to the table owner too.
--   4. Column-level grants mean the role cannot read pair."costPrice" at all,
--      so no prompt can make the assistant leak cost or margin data.

-- ─── Extension ───────────────────────────────────────────
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

-- ─── Least-privilege role ────────────────────────────────
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'catalogue_assistant') THEN
    CREATE ROLE catalogue_assistant NOLOGIN NOINHERIT NOBYPASSRLS;
  END IF;
END
$$;

-- The API connection user must be able to SET ROLE to it.
GRANT catalogue_assistant TO CURRENT_USER;

GRANT USAGE ON SCHEMA public TO catalogue_assistant;
GRANT USAGE ON SCHEMA extensions TO catalogue_assistant;

-- ─── Documents ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS catalogue_document (
  "id"                TEXT        PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "tenantId"          TEXT        NOT NULL REFERENCES tenant("id") ON DELETE CASCADE,
  "title"             TEXT        NOT NULL CHECK (char_length("title") BETWEEN 1 AND 200),
  "sourceType"        TEXT        NOT NULL CHECK ("sourceType" IN ('UPLOAD', 'PASTE', 'CATALOGUE_SYNC')),
  "mimeType"          TEXT,
  "content"           TEXT        NOT NULL,
  "contentHash"       TEXT        NOT NULL,
  "status"            TEXT        NOT NULL DEFAULT 'QUEUED'
                                  CHECK ("status" IN ('QUEUED', 'PROCESSING', 'READY', 'FAILED')),
  "error"             TEXT,
  "chunkCount"        INTEGER     NOT NULL DEFAULT 0,
  "flaggedChunkCount" INTEGER     NOT NULL DEFAULT 0,
  -- Embedding model used for this document's chunks. Search only compares
  -- vectors from the active model, so switching providers never mixes spaces.
  "embeddingModel"    TEXT,
  "createdById"       TEXT,
  "createdAt"         TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt"         TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Lets chunks reference (id, tenantId) so a chunk can never point at
  -- another tenant's document.
  CONSTRAINT catalogue_document_id_tenant_key UNIQUE ("id", "tenantId")
);

CREATE INDEX IF NOT EXISTS catalogue_document_tenant_created_idx
  ON catalogue_document ("tenantId", "createdAt" DESC);

-- One generated catalogue snapshot per tenant.
CREATE UNIQUE INDEX IF NOT EXISTS catalogue_document_one_sync_per_tenant
  ON catalogue_document ("tenantId") WHERE "sourceType" = 'CATALOGUE_SYNC';

-- ─── Chunks + embeddings ─────────────────────────────────
CREATE TABLE IF NOT EXISTS catalogue_chunk (
  "id"             TEXT        PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "tenantId"       TEXT        NOT NULL,
  "documentId"     TEXT        NOT NULL,
  "chunkIndex"     INTEGER     NOT NULL,
  "content"        TEXT        NOT NULL,
  "embedding"      extensions.vector(1024) NOT NULL,
  "injectionFlags" TEXT[]      NOT NULL DEFAULT '{}',
  "createdAt"      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT catalogue_chunk_document_fkey
    FOREIGN KEY ("documentId", "tenantId")
    REFERENCES catalogue_document ("id", "tenantId") ON DELETE CASCADE,
  CONSTRAINT catalogue_chunk_document_index_key UNIQUE ("documentId", "chunkIndex")
);

CREATE INDEX IF NOT EXISTS catalogue_chunk_tenant_idx
  ON catalogue_chunk ("tenantId");

CREATE INDEX IF NOT EXISTS catalogue_chunk_embedding_hnsw_idx
  ON catalogue_chunk USING hnsw ("embedding" extensions.vector_cosine_ops);

-- ─── Row-level security ──────────────────────────────────
ALTER TABLE catalogue_document ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalogue_document FORCE ROW LEVEL SECURITY;
ALTER TABLE catalogue_chunk    ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalogue_chunk    FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS assistant_tenant_isolation ON catalogue_document;
CREATE POLICY assistant_tenant_isolation ON catalogue_document
  FOR ALL TO catalogue_assistant
  USING      ("tenantId" = NULLIF(current_setting('app.current_tenant_id', true), ''))
  WITH CHECK ("tenantId" = NULLIF(current_setting('app.current_tenant_id', true), ''));

DROP POLICY IF EXISTS assistant_tenant_isolation ON catalogue_chunk;
CREATE POLICY assistant_tenant_isolation ON catalogue_chunk
  FOR ALL TO catalogue_assistant
  USING      ("tenantId" = NULLIF(current_setting('app.current_tenant_id', true), ''))
  WITH CHECK ("tenantId" = NULLIF(current_setting('app.current_tenant_id', true), ''));

GRANT SELECT, INSERT, UPDATE, DELETE ON catalogue_document TO catalogue_assistant;
GRANT SELECT, INSERT, UPDATE, DELETE ON catalogue_chunk    TO catalogue_assistant;

-- ─── Read-only inventory access for the stock and price tools ─
-- RLS on pair is already enabled in production; this line keeps fresh
-- databases consistent. The service-role key bypasses it, so existing API
-- routes are unaffected.
ALTER TABLE pair ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS assistant_tenant_read ON pair;
CREATE POLICY assistant_tenant_read ON pair
  FOR SELECT TO catalogue_assistant
  USING ("tenantId" = NULLIF(current_setting('app.current_tenant_id', true), ''));

-- Column-level grant: costPrice, sourceId and condition notes are deliberately excluded.
GRANT SELECT (
  "id", "tenantId", "colorwayId", "internalRef", "sizeUs",
  "conditionGrade", "conditionScore", "askingPrice", "status",
  "isAuthenticated", "boxIncluded"
) ON pair TO catalogue_assistant;

-- Shared reference catalogue (brand, model, colorway). RLS is already enabled
-- on these tables with no policies, so without the policies below the role
-- would see zero products. Custom brands are per tenant (slug
-- "custom-<first 8 chars of tenant id>"), so each tenant only sees its own.
GRANT SELECT ON brand, model, colorway TO catalogue_assistant;

DROP POLICY IF EXISTS assistant_reference_read ON brand;
CREATE POLICY assistant_reference_read ON brand
  FOR SELECT TO catalogue_assistant
  USING (
    "slug" NOT LIKE 'custom-%'
    OR "slug" = 'custom-' || left(NULLIF(current_setting('app.current_tenant_id', true), ''), 8)
  );

-- model and colorway inherit visibility from brand (the subqueries are themselves RLS-filtered).
DROP POLICY IF EXISTS assistant_reference_read ON model;
CREATE POLICY assistant_reference_read ON model
  FOR SELECT TO catalogue_assistant
  USING (EXISTS (SELECT 1 FROM brand b WHERE b."id" = model."brandId"));

DROP POLICY IF EXISTS assistant_reference_read ON colorway;
CREATE POLICY assistant_reference_read ON colorway
  FOR SELECT TO catalogue_assistant
  USING (EXISTS (SELECT 1 FROM model m WHERE m."id" = colorway."modelId"));
