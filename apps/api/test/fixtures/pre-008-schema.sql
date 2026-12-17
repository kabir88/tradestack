-- Schema before migration 008, generated from packages/db/schema.prisma (master @ 55455b5)
-- by a local converter, for tests only. The vector column is plain TEXT here.

CREATE TYPE "Plan" AS ENUM ('FREE', 'GROWTH', 'PRO', 'ENTERPRISE');

CREATE TYPE "UserRole" AS ENUM ('PLATFORM_ADMIN', 'WHOLESALER', 'STAFF');

CREATE TYPE "ColorwayCategory" AS ENUM ('GENERAL_RELEASE', 'LIMITED_RELEASE', 'COLLABORATION', 'RETRO');

CREATE TYPE "PairStatus" AS ENUM ('AVAILABLE', 'RESERVED', 'CONSIGNED', 'SOLD', 'RETURNED');

CREATE TYPE "PhotoAngle" AS ENUM ('BOX_LABEL', 'TONGUE_TAG', 'OUTSOLE', 'MIDSOLE_PROFILE', 'TOE_BOX', 'HEEL', 'LACE_TAG', 'UV_INSOLE', 'OVERVIEW_LEFT', 'OVERVIEW_RIGHT', 'DETAIL');

CREATE TYPE "SourceType" AS ENUM ('IMPORTER', 'OVERSEAS_CONTACT', 'LOCAL_RESELLER', 'AUCTION_LOT', 'DIRECT_BRAND', 'OTHER');

CREATE TYPE "OrderStatus" AS ENUM ('PENDING', 'CONFIRMED', 'PAID', 'DISPATCHED', 'DELIVERED', 'CANCELLED', 'REFUNDED');

CREATE TYPE "OrderChannel" AS ENUM ('WHATSAPP', 'PORTAL', 'INSTAGRAM', 'PHYSICAL');

CREATE TYPE "BuyerTier" AS ENUM ('STANDARD', 'VIP', 'WHOLESALE');

CREATE TABLE "tenant" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "plan" "Plan" NOT NULL DEFAULT 'FREE',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "productSchema" JSONB,
  "country" TEXT NOT NULL DEFAULT 'NG',
  "currency" TEXT NOT NULL DEFAULT 'NGN',
  "timezone" TEXT NOT NULL DEFAULT 'Africa/Lagos',
  "locale" TEXT NOT NULL DEFAULT 'en-NG',
  "taxMode" TEXT NOT NULL DEFAULT 'EXCLUSIVE',
  "defaultTaxRate" DECIMAL(5, 2) NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "tenant_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "tenant_slug_key" UNIQUE ("slug")
);

CREATE TABLE "user" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "tenantId" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "role" "UserRole" NOT NULL DEFAULT 'STAFF',
  "permissions" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "lastLoginAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "user_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "user_tenantId_email_key" UNIQUE ("tenantId", "email")
);

CREATE TABLE "brand" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  CONSTRAINT "brand_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "brand_name_key" UNIQUE ("name"),
  CONSTRAINT "brand_slug_key" UNIQUE ("slug")
);

CREATE TABLE "model" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "brandId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "silhouette" TEXT NOT NULL,
  "skuBase" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "model_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "model_brandId_name_key" UNIQUE ("brandId", "name")
);

CREATE TABLE "colorway" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "modelId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "officialSku" TEXT NOT NULL,
  "releaseYear" TEXT NOT NULL,
  "category" "ColorwayCategory" NOT NULL DEFAULT 'GENERAL_RELEASE',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "colorway_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "colorway_officialSku_key" UNIQUE ("officialSku")
);

CREATE TABLE "pair" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "tenantId" TEXT NOT NULL,
  "colorwayId" TEXT NOT NULL,
  "sourceId" TEXT NOT NULL,
  "internalRef" TEXT NOT NULL,
  "sizeUs" DECIMAL(4, 1) NOT NULL,
  "sizeUk" DECIMAL(4, 1),
  "sizeEu" DECIMAL(4, 1),
  "conditionGrade" TEXT NOT NULL,
  "conditionScore" INTEGER NOT NULL,
  "boxIncluded" BOOLEAN NOT NULL DEFAULT true,
  "extraLaces" BOOLEAN NOT NULL DEFAULT true,
  "conditionNotes" TEXT,
  "costPrice" DECIMAL(12, 2) NOT NULL,
  "askingPrice" DECIMAL(12, 2) NOT NULL,
  "status" "PairStatus" NOT NULL DEFAULT 'AVAILABLE',
  "isAuthenticated" BOOLEAN NOT NULL DEFAULT false,
  "acquiredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "daysHeld" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "pair_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "photo" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "pairId" TEXT NOT NULL,
  "angle" "PhotoAngle" NOT NULL,
  "url" TEXT NOT NULL,
  "thumbnailUrl" TEXT,
  "isAuthPhoto" BOOLEAN NOT NULL DEFAULT false,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "photo_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "condition_log" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "pairId" TEXT NOT NULL,
  "gradedById" TEXT NOT NULL,
  "grade" TEXT NOT NULL,
  "score" INTEGER NOT NULL,
  "notes" TEXT,
  "loggedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "condition_log_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "source" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "tenantId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "type" "SourceType" NOT NULL,
  "contactInfo" TEXT,
  "notes" TEXT,
  "reliabilityScore" DECIMAL(3, 2) NOT NULL DEFAULT 1.0,
  "totalPairsReceived" INTEGER NOT NULL DEFAULT 0,
  "authenticFailures" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "source_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "buyer" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "tenantId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "whatsappNumber" TEXT NOT NULL,
  "email" TEXT,
  "instagramHandle" TEXT,
  "businessName" TEXT,
  "city" TEXT,
  "tier" "BuyerTier" NOT NULL DEFAULT 'STANDARD',
  "creditLimit" DECIMAL(12, 2) NOT NULL DEFAULT 0,
  "currentBalance" DECIMAL(12, 2) NOT NULL DEFAULT 0,
  "totalPurchases" DECIMAL(12, 2) NOT NULL DEFAULT 0,
  "notes" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "buyer_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "buyer_tenantId_whatsappNumber_key" UNIQUE ("tenantId", "whatsappNumber")
);

CREATE TABLE "wishlist_item" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "buyerId" TEXT NOT NULL,
  "colorwayId" TEXT NOT NULL,
  "sizeUs" DECIMAL(4, 1) NOT NULL,
  "maxPrice" DECIMAL(12, 2),
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "wishlist_item_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "wishlist_item_buyerId_colorwayId_sizeUs_key" UNIQUE ("buyerId", "colorwayId", "sizeUs")
);

CREATE TABLE "order" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "tenantId" TEXT NOT NULL,
  "buyerId" TEXT NOT NULL,
  "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
  "channel" "OrderChannel" NOT NULL DEFAULT 'WHATSAPP',
  "totalAmount" DECIMAL(12, 2) NOT NULL,
  "amountPaid" DECIMAL(12, 2) NOT NULL DEFAULT 0,
  "paymentRef" TEXT,
  "notes" TEXT,
  "deliveryAddress" TEXT,
  "placedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "confirmedAt" TIMESTAMP(3),
  "paidAt" TIMESTAMP(3),
  "dispatchedAt" TIMESTAMP(3),
  "deliveredAt" TIMESTAMP(3),
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "order_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "order_item" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "orderId" TEXT NOT NULL,
  "pairId" TEXT NOT NULL,
  "price" DECIMAL(12, 2) NOT NULL,
  CONSTRAINT "order_item_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "order_item_pairId_key" UNIQUE ("pairId")
);

CREATE TABLE "sale" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "pairId" TEXT NOT NULL,
  "orderItemId" TEXT NOT NULL,
  "salePrice" DECIMAL(12, 2) NOT NULL,
  "marketPriceAtSale" DECIMAL(12, 2),
  "costPrice" DECIMAL(12, 2) NOT NULL,
  "grossProfit" DECIMAL(12, 2) NOT NULL,
  "channel" TEXT NOT NULL,
  "soldAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sale_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sale_pairId_key" UNIQUE ("pairId"),
  CONSTRAINT "sale_orderItemId_key" UNIQUE ("orderItemId")
);

CREATE TABLE "price_snapshot" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "tenantId" TEXT NOT NULL,
  "colorwayId" TEXT NOT NULL,
  "sizeUs" DECIMAL(4, 1) NOT NULL,
  "stockxPrice" DECIMAL(12, 2),
  "goatPrice" DECIMAL(12, 2),
  "usdToNgn" DECIMAL(10, 2) NOT NULL,
  "snapshotAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "price_snapshot_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "auth_certificate" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "pairId" TEXT NOT NULL,
  "certificateUrl" TEXT NOT NULL,
  "shareToken" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "checklist" JSONB NOT NULL,
  "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3),
  CONSTRAINT "auth_certificate_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "auth_certificate_pairId_key" UNIQUE ("pairId"),
  CONSTRAINT "auth_certificate_shareToken_key" UNIQUE ("shareToken")
);

CREATE TABLE "otp_code" (
  "key" TEXT NOT NULL,
  "otp" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "tenantId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "otp_code_pkey" PRIMARY KEY ("key")
);

CREATE TABLE "catalogue_document" (
  "id" TEXT NOT NULL DEFAULT (gen_random_uuid())::text,
  "tenantId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "sourceType" TEXT NOT NULL,
  "mimeType" TEXT,
  "content" TEXT NOT NULL,
  "contentHash" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'QUEUED',
  "error" TEXT,
  "chunkCount" INTEGER NOT NULL DEFAULT 0,
  "flaggedChunkCount" INTEGER NOT NULL DEFAULT 0,
  "embeddingModel" TEXT,
  "createdById" TEXT,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "catalogue_document_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "catalogue_document_id_tenant_key" UNIQUE ("id", "tenantId")
);

CREATE TABLE "catalogue_chunk" (
  "id" TEXT NOT NULL DEFAULT (gen_random_uuid())::text,
  "tenantId" TEXT NOT NULL,
  "documentId" TEXT NOT NULL,
  "chunkIndex" INTEGER NOT NULL,
  "content" TEXT NOT NULL,
  "embedding" TEXT NOT NULL,
  "injectionFlags" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "catalogue_chunk_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "catalogue_chunk_document_index_key" UNIQUE ("documentId", "chunkIndex")
);

ALTER TABLE "user" ADD FOREIGN KEY ("tenantId") REFERENCES "tenant" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "model" ADD FOREIGN KEY ("brandId") REFERENCES "brand" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "colorway" ADD FOREIGN KEY ("modelId") REFERENCES "model" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "pair" ADD FOREIGN KEY ("tenantId") REFERENCES "tenant" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "pair" ADD FOREIGN KEY ("colorwayId") REFERENCES "colorway" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "pair" ADD FOREIGN KEY ("sourceId") REFERENCES "source" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "pair_tenantId_status_idx" ON "pair" ("tenantId", "status");
CREATE INDEX "pair_tenantId_colorwayId_idx" ON "pair" ("tenantId", "colorwayId");
CREATE INDEX "pair_tenantId_internalRef_idx" ON "pair" ("tenantId", "internalRef");
ALTER TABLE "photo" ADD FOREIGN KEY ("pairId") REFERENCES "pair" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "condition_log" ADD FOREIGN KEY ("pairId") REFERENCES "pair" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "condition_log" ADD FOREIGN KEY ("gradedById") REFERENCES "user" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "source" ADD FOREIGN KEY ("tenantId") REFERENCES "tenant" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "buyer" ADD FOREIGN KEY ("tenantId") REFERENCES "tenant" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wishlist_item" ADD FOREIGN KEY ("buyerId") REFERENCES "buyer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wishlist_item" ADD FOREIGN KEY ("colorwayId") REFERENCES "colorway" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "order" ADD FOREIGN KEY ("tenantId") REFERENCES "tenant" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "order" ADD FOREIGN KEY ("buyerId") REFERENCES "buyer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "order_tenantId_status_idx" ON "order" ("tenantId", "status");
CREATE INDEX "order_tenantId_buyerId_idx" ON "order" ("tenantId", "buyerId");
ALTER TABLE "order_item" ADD FOREIGN KEY ("orderId") REFERENCES "order" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "order_item" ADD FOREIGN KEY ("pairId") REFERENCES "pair" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "sale" ADD FOREIGN KEY ("pairId") REFERENCES "pair" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "sale" ADD FOREIGN KEY ("orderItemId") REFERENCES "order_item" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "price_snapshot" ADD FOREIGN KEY ("tenantId") REFERENCES "tenant" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "price_snapshot" ADD FOREIGN KEY ("colorwayId") REFERENCES "colorway" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "price_snapshot_tenantId_colorwayId_sizeUs_snapshotAt_idx" ON "price_snapshot" ("tenantId", "colorwayId", "sizeUs", "snapshotAt");
ALTER TABLE "auth_certificate" ADD FOREIGN KEY ("pairId") REFERENCES "pair" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "otp_code_expiresAt_idx" ON "otp_code" ("expiresAt");
ALTER TABLE "catalogue_document" ADD FOREIGN KEY ("tenantId") REFERENCES "tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "catalogue_document_tenant_created_idx" ON "catalogue_document" ("tenantId", "createdAt" DESC);
ALTER TABLE "catalogue_chunk" ADD FOREIGN KEY ("documentId", "tenantId") REFERENCES "catalogue_document" ("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "catalogue_chunk_tenant_idx" ON "catalogue_chunk" ("tenantId");
