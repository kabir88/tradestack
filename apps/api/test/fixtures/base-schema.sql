-- Minimal copy of the Prisma-generated tables the assistant depends on,
-- with the same quoted camelCase column names as production.
CREATE TYPE "PairStatus" AS ENUM ('AVAILABLE', 'RESERVED', 'CONSIGNED', 'SOLD', 'RETURNED');
CREATE TYPE "ColorwayCategory" AS ENUM ('GENERAL_RELEASE', 'LIMITED_RELEASE', 'COLLABORATION', 'RETRO');

CREATE TABLE tenant (
  "id" TEXT PRIMARY KEY,
  "slug" TEXT NOT NULL UNIQUE,
  "name" TEXT NOT NULL
);

CREATE TABLE brand (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL UNIQUE,
  "slug" TEXT NOT NULL UNIQUE
);

CREATE TABLE model (
  "id" TEXT PRIMARY KEY,
  "brandId" TEXT NOT NULL REFERENCES brand("id"),
  "name" TEXT NOT NULL,
  "silhouette" TEXT NOT NULL,
  "skuBase" TEXT NOT NULL
);

CREATE TABLE colorway (
  "id" TEXT PRIMARY KEY,
  "modelId" TEXT NOT NULL REFERENCES model("id"),
  "name" TEXT NOT NULL,
  "officialSku" TEXT NOT NULL UNIQUE,
  "releaseYear" TEXT NOT NULL,
  "category" "ColorwayCategory" NOT NULL DEFAULT 'GENERAL_RELEASE'
);

CREATE TABLE pair (
  "id" TEXT PRIMARY KEY,
  "tenantId" TEXT NOT NULL REFERENCES tenant("id"),
  "colorwayId" TEXT NOT NULL REFERENCES colorway("id"),
  "sourceId" TEXT NOT NULL,
  "internalRef" TEXT NOT NULL,
  "sizeUs" DECIMAL(4, 1) NOT NULL,
  "conditionGrade" TEXT NOT NULL,
  "conditionScore" INTEGER NOT NULL,
  "conditionNotes" TEXT,
  "boxIncluded" BOOLEAN NOT NULL DEFAULT true,
  "costPrice" DECIMAL(12, 2) NOT NULL,
  "askingPrice" DECIMAL(12, 2) NOT NULL,
  "status" "PairStatus" NOT NULL DEFAULT 'AVAILABLE',
  "isAuthenticated" BOOLEAN NOT NULL DEFAULT false
);

-- Mirrors production: RLS is enabled on every table, including the shared
-- reference catalogue, and pair already has the generic tenant policy.
ALTER TABLE tenant   ENABLE ROW LEVEL SECURITY;
ALTER TABLE brand    ENABLE ROW LEVEL SECURITY;
ALTER TABLE model    ENABLE ROW LEVEL SECURITY;
ALTER TABLE colorway ENABLE ROW LEVEL SECURITY;
ALTER TABLE pair     ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON pair
  FOR ALL USING ("tenantId" = current_setting('app.current_tenant_id', true));
