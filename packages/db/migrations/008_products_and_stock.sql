-- 008: products, variants, locations and the stock ledger (Phase 1 of docs/REVAMP_PLAN.md)
--
-- Two kinds of product:
--   QUANTITY   – stock is a number per variant per location, recorded in stock_movement.
--   SERIALIZED – every unit is its own row. Units live in the existing "pair" table
--                (photos, certificates, orders and sales already point at it); each
--                pair is linked to a product_variant and a location.
--
-- Existing pairs become SERIALIZED products. Nothing is removed. The backfill and the
-- trigger below share one function, so pairs created later (by the API or by
-- create_portal_order) are linked the same way.
--
-- Safe to re-run: every step checks before it creates.

BEGIN;

-- ── Types ────────────────────────────────────────────────────────────────────
DO $$ BEGIN
  CREATE TYPE "ProductTrackingMode" AS ENUM ('QUANTITY', 'SERIALIZED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "StockMovementType" AS ENUM (
    'OPENING', 'PURCHASE', 'SALE', 'RETURN', 'ADJUSTMENT', 'DAMAGE', 'TRANSFER_IN', 'TRANSFER_OUT'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── location ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "location" (
  "id"        TEXT        NOT NULL DEFAULT gen_random_uuid()::text PRIMARY KEY,
  "tenantId"  TEXT        NOT NULL REFERENCES "tenant"("id") ON DELETE CASCADE,
  "name"      TEXT        NOT NULL CHECK (length(btrim("name")) > 0),
  "isDefault" BOOLEAN     NOT NULL DEFAULT false,
  "isActive"  BOOLEAN     NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT "location_id_tenant_key"   UNIQUE ("id", "tenantId"),
  CONSTRAINT "location_tenant_name_key" UNIQUE ("tenantId", "name")
);
CREATE UNIQUE INDEX IF NOT EXISTS "location_one_default_per_tenant"
  ON "location" ("tenantId") WHERE "isDefault";

-- ── product ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "product" (
  "id"           TEXT                  NOT NULL DEFAULT gen_random_uuid()::text PRIMARY KEY,
  "tenantId"     TEXT                  NOT NULL REFERENCES "tenant"("id") ON DELETE CASCADE,
  "name"         TEXT                  NOT NULL CHECK (length(btrim("name")) > 0),
  "description"  TEXT,
  "category"     TEXT,
  "brand"        TEXT,
  "trackingMode" "ProductTrackingMode" NOT NULL DEFAULT 'QUANTITY',
  "unit"         TEXT                  NOT NULL DEFAULT 'piece',
  "taxRate"      NUMERIC(5,2)          CHECK ("taxRate" IS NULL OR ("taxRate" >= 0 AND "taxRate" <= 100)),
  "attributes"   JSONB                 NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof("attributes") = 'object'),
  "images"       TEXT[]                NOT NULL DEFAULT '{}',
  "isActive"     BOOLEAN               NOT NULL DEFAULT true,
  -- Link to the sneaker catalogue entry a product was created from during the 008 backfill
  -- ("model:<id>" or "colorway:<id>"). Null for products created in the app.
  "legacyKey"    TEXT,
  "createdAt"    TIMESTAMPTZ           NOT NULL DEFAULT now(),
  "updatedAt"    TIMESTAMPTZ           NOT NULL DEFAULT now(),
  CONSTRAINT "product_id_tenant_key" UNIQUE ("id", "tenantId")
);
CREATE INDEX IF NOT EXISTS "product_tenant_active_name_idx" ON "product" ("tenantId", "isActive", "name");
CREATE UNIQUE INDEX IF NOT EXISTS "product_tenant_legacy_key"
  ON "product" ("tenantId", "legacyKey") WHERE "legacyKey" IS NOT NULL;

-- ── product_variant ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "product_variant" (
  "id"           TEXT          NOT NULL DEFAULT gen_random_uuid()::text PRIMARY KEY,
  "tenantId"     TEXT          NOT NULL,
  "productId"    TEXT          NOT NULL,
  "name"         TEXT          NOT NULL DEFAULT '',
  "sku"          TEXT,
  "barcode"      TEXT,
  "attributes"   JSONB         NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof("attributes") = 'object'),
  "costPrice"    NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK ("costPrice" >= 0),
  "sellingPrice" NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK ("sellingPrice" >= 0),
  "reorderLevel" INTEGER       NOT NULL DEFAULT 0 CHECK ("reorderLevel" >= 0),
  "isActive"     BOOLEAN       NOT NULL DEFAULT true,
  -- Sneaker catalogue colorway this variant mirrors (backfilled pairs and pairs added the old way).
  "colorwayId"   TEXT          REFERENCES "colorway"("id"),
  "createdAt"    TIMESTAMPTZ   NOT NULL DEFAULT now(),
  "updatedAt"    TIMESTAMPTZ   NOT NULL DEFAULT now(),
  CONSTRAINT "product_variant_id_tenant_key" UNIQUE ("id", "tenantId"),
  CONSTRAINT "product_variant_product_fkey"
    FOREIGN KEY ("productId", "tenantId") REFERENCES "product"("id", "tenantId") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "product_variant_product_idx" ON "product_variant" ("productId");
CREATE UNIQUE INDEX IF NOT EXISTS "product_variant_tenant_sku_key"
  ON "product_variant" ("tenantId", lower("sku")) WHERE "sku" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "product_variant_tenant_barcode_key"
  ON "product_variant" ("tenantId", "barcode") WHERE "barcode" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "product_variant_tenant_colorway_key"
  ON "product_variant" ("tenantId", "colorwayId") WHERE "colorwayId" IS NOT NULL;

-- ── stock_movement (ledger for QUANTITY products) ────────────────────────────
CREATE TABLE IF NOT EXISTS "stock_movement" (
  "id"            TEXT                NOT NULL DEFAULT gen_random_uuid()::text PRIMARY KEY,
  "tenantId"      TEXT                NOT NULL,
  "variantId"     TEXT                NOT NULL,
  "locationId"    TEXT                NOT NULL,
  "quantity"      INTEGER             NOT NULL CHECK ("quantity" <> 0),
  "type"          "StockMovementType" NOT NULL,
  "unitCost"      NUMERIC(12,2)       CHECK ("unitCost" IS NULL OR "unitCost" >= 0),
  "referenceType" TEXT,
  "referenceId"   TEXT,
  "note"          TEXT,
  "userId"        TEXT                REFERENCES "user"("id") ON DELETE SET NULL,
  "createdAt"     TIMESTAMPTZ         NOT NULL DEFAULT now(),
  CONSTRAINT "stock_movement_variant_fkey"
    FOREIGN KEY ("variantId", "tenantId") REFERENCES "product_variant"("id", "tenantId") ON DELETE CASCADE,
  CONSTRAINT "stock_movement_location_fkey"
    FOREIGN KEY ("locationId", "tenantId") REFERENCES "location"("id", "tenantId"),
  CONSTRAINT "stock_movement_direction" CHECK (
    ("type" IN ('OPENING', 'PURCHASE', 'RETURN', 'TRANSFER_IN') AND "quantity" > 0) OR
    ("type" IN ('SALE', 'DAMAGE', 'TRANSFER_OUT') AND "quantity" < 0) OR
    ("type" = 'ADJUSTMENT')
  )
);
CREATE INDEX IF NOT EXISTS "stock_movement_variant_location_idx" ON "stock_movement" ("tenantId", "variantId", "locationId");
CREATE INDEX IF NOT EXISTS "stock_movement_tenant_created_idx"   ON "stock_movement" ("tenantId", "createdAt" DESC);

-- The ledger is append-only: corrections are new ADJUSTMENT rows, never edits.
CREATE OR REPLACE FUNCTION "stock_movement_no_update"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'stock_movement rows cannot be changed; record an ADJUSTMENT instead';
END $$;
DROP TRIGGER IF EXISTS "stock_movement_no_update" ON "stock_movement";
CREATE TRIGGER "stock_movement_no_update" BEFORE UPDATE ON "stock_movement"
  FOR EACH ROW EXECUTE FUNCTION "stock_movement_no_update"();

-- ── pair → variant / location ────────────────────────────────────────────────
ALTER TABLE "pair" ADD COLUMN IF NOT EXISTS "variantId"  TEXT;
ALTER TABLE "pair" ADD COLUMN IF NOT EXISTS "locationId" TEXT;
DO $$ BEGIN
  ALTER TABLE "pair" ADD CONSTRAINT "pair_variant_fkey"
    FOREIGN KEY ("variantId", "tenantId") REFERENCES "product_variant"("id", "tenantId");
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "pair" ADD CONSTRAINT "pair_location_fkey"
    FOREIGN KEY ("locationId", "tenantId") REFERENCES "location"("id", "tenantId");
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS "pair_tenant_variant_idx" ON "pair" ("tenantId", "variantId");

-- ── Shared helpers (used by the backfill and by the trigger) ────────────────
CREATE OR REPLACE FUNCTION "tradestack_default_location"(p_tenant_id TEXT) RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id TEXT;
BEGIN
  SELECT "id" INTO v_id FROM "location" WHERE "tenantId" = p_tenant_id AND "isDefault";
  IF v_id IS NULL THEN
    INSERT INTO "location" ("tenantId", "name", "isDefault")
    VALUES (p_tenant_id, 'Main location', true)
    ON CONFLICT DO NOTHING;
    SELECT "id" INTO v_id FROM "location" WHERE "tenantId" = p_tenant_id AND "isDefault";
  END IF;
  RETURN v_id;
END $$;

-- Finds or creates the product and variant mirroring a sneaker-catalogue colorway.
-- Catalogue models become products ("Nike Dunk SB Low") with one variant per colorway.
-- Custom entries made by the old generic flow (brand slug "custom-…") become one
-- product each, named after the entry, with a single "Standard" variant.
CREATE OR REPLACE FUNCTION "tradestack_variant_for_colorway"(p_tenant_id TEXT, p_colorway_id TEXT) RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_variant_id TEXT;
  v_product_id TEXT;
  c RECORD;
  v_custom BOOLEAN;
  v_key TEXT;
BEGIN
  SELECT "id" INTO v_variant_id FROM "product_variant"
   WHERE "tenantId" = p_tenant_id AND "colorwayId" = p_colorway_id;
  IF v_variant_id IS NOT NULL THEN
    RETURN v_variant_id;
  END IF;

  SELECT cw."id" AS colorway_id, cw."name" AS colorway_name, cw."officialSku" AS sku,
         m."id" AS model_id, m."name" AS model_name, b."name" AS brand_name, b."slug" AS brand_slug
    INTO c
    FROM "colorway" cw
    JOIN "model" m ON m."id" = cw."modelId"
    JOIN "brand" b ON b."id" = m."brandId"
   WHERE cw."id" = p_colorway_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  v_custom := c.brand_slug LIKE 'custom-%';
  v_key := CASE WHEN v_custom THEN 'colorway:' || c.colorway_id ELSE 'model:' || c.model_id END;

  INSERT INTO "product" ("tenantId", "name", "brand", "trackingMode", "legacyKey")
  VALUES (
    p_tenant_id,
    CASE WHEN v_custom THEN c.colorway_name ELSE c.brand_name || ' ' || c.model_name END,
    CASE WHEN v_custom THEN NULL ELSE c.brand_name END,
    'SERIALIZED',
    v_key
  )
  ON CONFLICT ("tenantId", "legacyKey") WHERE "legacyKey" IS NOT NULL DO NOTHING;
  SELECT "id" INTO v_product_id FROM "product" WHERE "tenantId" = p_tenant_id AND "legacyKey" = v_key;

  INSERT INTO "product_variant" ("tenantId", "productId", "name", "sku", "colorwayId")
  VALUES (
    p_tenant_id,
    v_product_id,
    CASE WHEN v_custom THEN 'Standard' ELSE c.colorway_name END,
    -- Keep the catalogue SKU unless the business already uses it on another variant.
    CASE WHEN v_custom OR EXISTS (
      SELECT 1 FROM "product_variant" x WHERE x."tenantId" = p_tenant_id AND lower(x."sku") = lower(c.sku)
    ) THEN NULL ELSE c.sku END,
    c.colorway_id
  )
  ON CONFLICT ("tenantId", "colorwayId") WHERE "colorwayId" IS NOT NULL DO NOTHING;
  SELECT "id" INTO v_variant_id FROM "product_variant"
   WHERE "tenantId" = p_tenant_id AND "colorwayId" = p_colorway_id;
  RETURN v_variant_id;
END $$;

-- Units of products created in the app still need a catalogue colorway, because photos,
-- certificates, the inventory list and orders read pairs through colorway → model → brand.
-- This gives a SERIALIZED variant its own hidden catalogue entry (once) and returns it.
CREATE OR REPLACE FUNCTION "variant_legacy_colorway"(p_tenant_id TEXT, p_variant_id TEXT) RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v RECORD;
  v_brand_id TEXT;
  v_model_id TEXT;
  v_colorway_id TEXT;
  v_slug TEXT := 'custom-' || left(p_tenant_id, 8);
BEGIN
  SELECT pv."id", pv."name", pv."colorwayId", p."name" AS product_name, p."trackingMode"
    INTO v
    FROM "product_variant" pv JOIN "product" p ON p."id" = pv."productId"
   WHERE pv."id" = p_variant_id AND pv."tenantId" = p_tenant_id
   FOR UPDATE OF pv;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Variant not found' USING ERRCODE = 'P0002';
  END IF;
  IF v."trackingMode" <> 'SERIALIZED' THEN
    RAISE EXCEPTION 'Units are only added to one-off products' USING ERRCODE = '22023';
  END IF;
  IF v."colorwayId" IS NOT NULL THEN
    RETURN v."colorwayId";
  END IF;

  SELECT "id" INTO v_brand_id FROM "brand" WHERE "slug" = v_slug;
  IF v_brand_id IS NULL THEN
    -- Brand names are unique too; two businesses with the same name get the slug appended.
    INSERT INTO "brand" ("id", "name", "slug")
    SELECT gen_random_uuid()::text,
           CASE WHEN EXISTS (SELECT 1 FROM "brand" WHERE "name" = n) THEN n || ' ' || v_slug ELSE n END,
           v_slug
      FROM (SELECT 'Custom (' || "name" || ')' AS n FROM "tenant" WHERE "id" = p_tenant_id) t
    ON CONFLICT DO NOTHING;
    SELECT "id" INTO v_brand_id FROM "brand" WHERE "slug" = v_slug;
  END IF;

  INSERT INTO "model" ("id", "brandId", "name", "silhouette", "skuBase")
  VALUES (gen_random_uuid()::text, v_brand_id, v.product_name, 'Custom', 'CUSTOM')
  ON CONFLICT ("brandId", "name") DO NOTHING;
  SELECT "id" INTO v_model_id FROM "model" WHERE "brandId" = v_brand_id AND "name" = v.product_name;

  INSERT INTO "colorway" ("id", "modelId", "name", "officialSku", "releaseYear")
  VALUES (
    gen_random_uuid()::text, v_model_id,
    CASE WHEN btrim(v."name") IN ('', 'Standard') THEN v.product_name ELSE v.product_name || ' ' || v."name" END,
    'variant-' || v."id",
    to_char(now(), 'YYYY')
  )
  RETURNING "id" INTO v_colorway_id;

  UPDATE "product_variant" SET "colorwayId" = v_colorway_id, "updatedAt" = now() WHERE "id" = v."id";
  RETURN v_colorway_id;
END $$;

-- New pairs are linked to their variant and the default location as they are saved.
CREATE OR REPLACE FUNCTION "pair_link_variant"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."variantId" IS NULL AND NEW."colorwayId" IS NOT NULL THEN
    NEW."variantId" := "tradestack_variant_for_colorway"(NEW."tenantId", NEW."colorwayId");
  END IF;
  IF NEW."locationId" IS NULL THEN
    NEW."locationId" := "tradestack_default_location"(NEW."tenantId");
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS "pair_link_variant" ON "pair";
CREATE TRIGGER "pair_link_variant" BEFORE INSERT ON "pair"
  FOR EACH ROW EXECUTE FUNCTION "pair_link_variant"();

-- Every business gets a default location, including ones created later.
CREATE OR REPLACE FUNCTION "tenant_create_default_location"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM "tradestack_default_location"(NEW."id");
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS "tenant_create_default_location" ON "tenant";
CREATE TRIGGER "tenant_create_default_location" AFTER INSERT ON "tenant"
  FOR EACH ROW EXECUTE FUNCTION "tenant_create_default_location"();

-- ── Backfill ─────────────────────────────────────────────────────────────────
DO $$ BEGIN PERFORM "tradestack_default_location"("id") FROM "tenant"; END $$;

UPDATE "pair" p
   SET "variantId"  = COALESCE(p."variantId", "tradestack_variant_for_colorway"(p."tenantId", p."colorwayId")),
       "locationId" = COALESCE(p."locationId", "tradestack_default_location"(p."tenantId"))
 WHERE p."variantId" IS NULL OR p."locationId" IS NULL;

-- ── Stock view ───────────────────────────────────────────────────────────────
-- One row per variant per location that has (or had) stock.
--   onHand    – units physically held (quantity products: ledger sum; serialized: not sold)
--   available – units free to sell (serialized: AVAILABLE only; quantity: same as onHand
--               until reservations arrive with Phase 2)
CREATE OR REPLACE VIEW "variant_stock" WITH (security_invoker = true) AS
SELECT m."tenantId", m."variantId", m."locationId",
       SUM(m."quantity")::INTEGER AS "onHand",
       SUM(m."quantity")::INTEGER AS "available"
  FROM "stock_movement" m
 GROUP BY m."tenantId", m."variantId", m."locationId"
UNION ALL
SELECT p."tenantId", p."variantId", p."locationId",
       COUNT(*) FILTER (WHERE p."status" <> 'SOLD')::INTEGER      AS "onHand",
       COUNT(*) FILTER (WHERE p."status" = 'AVAILABLE')::INTEGER AS "available"
  FROM "pair" p
 WHERE p."variantId" IS NOT NULL AND p."locationId" IS NOT NULL
 GROUP BY p."tenantId", p."variantId", p."locationId";

-- ── Product summary (one row per product, for lists) ─────────────────────────
-- Quantity products: stock and value from the ledger, prices from the variants.
-- Serialized products: stock, value and prices from their units (pairs).
CREATE OR REPLACE VIEW "product_summary" WITH (security_invoker = true) AS
WITH v AS (
  SELECT pv."id", pv."productId", pv."tenantId", pv."sku", pv."sellingPrice", pv."costPrice", pv."reorderLevel",
         COALESCE(st."onHand", 0) AS "onHand", COALESCE(st."available", 0) AS "available"
    FROM "product_variant" pv
    LEFT JOIN (
      SELECT "variantId", SUM("onHand")::INTEGER AS "onHand", SUM("available")::INTEGER AS "available"
        FROM "variant_stock" GROUP BY "variantId"
    ) st ON st."variantId" = pv."id"
   WHERE pv."isActive"
), units AS (
  SELECT pv."productId",
         SUM(pr."costPrice") FILTER (WHERE pr."status" <> 'SOLD')       AS "unitValue",
         MIN(pr."askingPrice") FILTER (WHERE pr."status" = 'AVAILABLE') AS "unitMinPrice",
         MAX(pr."askingPrice") FILTER (WHERE pr."status" = 'AVAILABLE') AS "unitMaxPrice"
    FROM "pair" pr JOIN "product_variant" pv ON pv."id" = pr."variantId"
   GROUP BY pv."productId"
)
SELECT p."id", p."tenantId", p."name", p."brand", p."category", p."trackingMode", p."unit",
       p."isActive", p."images", p."createdAt", p."updatedAt",
       COUNT(v."id")::INTEGER                          AS "variantCount",
       COALESCE(SUM(v."onHand"), 0)::INTEGER           AS "onHand",
       COALESCE(SUM(v."available"), 0)::INTEGER        AS "available",
       CASE WHEN p."trackingMode" = 'SERIALIZED'
            THEN COALESCE(MAX(u."unitValue"), 0)
            ELSE COALESCE(SUM(v."onHand" * v."costPrice"), 0) END::NUMERIC(14,2) AS "stockValue",
       CASE WHEN p."trackingMode" = 'SERIALIZED' AND MAX(u."unitMinPrice") IS NOT NULL
            THEN MAX(u."unitMinPrice") ELSE MIN(v."sellingPrice") END       AS "minPrice",
       CASE WHEN p."trackingMode" = 'SERIALIZED' AND MAX(u."unitMaxPrice") IS NOT NULL
            THEN MAX(u."unitMaxPrice") ELSE MAX(v."sellingPrice") END       AS "maxPrice",
       COALESCE(BOOL_OR(p."trackingMode" = 'QUANTITY' AND v."reorderLevel" > 0 AND v."onHand" <= v."reorderLevel"), false) AS "lowStock",
       lower(concat_ws(' ', p."name", p."brand", p."category", string_agg(v."sku", ' '))) AS "searchText"
  FROM "product" p
  LEFT JOIN v ON v."productId" = p."id"
  LEFT JOIN units u ON u."productId" = p."id"
 GROUP BY p."id";

-- ── Writes that must happen together (called by the API with the service role) ──

-- Creates a product, its variants and (for quantity products) their opening stock.
-- p_product: { name, description?, category?, brand?, trackingMode?, unit?, taxRate?,
--              attributes?, locationId?, variants: [{ name?, sku?, barcode?, attributes?,
--              costPrice?, sellingPrice?, reorderLevel?, openingStock? }] }
CREATE OR REPLACE FUNCTION "product_create"(p_tenant_id TEXT, p_user_id TEXT, p_product JSONB)
RETURNS TEXT
LANGUAGE plpgsql AS $$
DECLARE
  v_product_id TEXT;
  v_variant_id TEXT;
  v_location_id TEXT;
  v_mode "ProductTrackingMode";
  v JSONB;
  v_opening INTEGER;
BEGIN
  IF p_tenant_id IS NULL OR NOT EXISTS (SELECT 1 FROM "tenant" WHERE "id" = p_tenant_id) THEN
    RAISE EXCEPTION 'Unknown business' USING ERRCODE = 'P0002';
  END IF;
  IF length(btrim(COALESCE(p_product->>'name', ''))) = 0 THEN
    RAISE EXCEPTION 'Product name is required' USING ERRCODE = '22023';
  END IF;
  IF jsonb_typeof(p_product->'variants') IS DISTINCT FROM 'array' OR jsonb_array_length(p_product->'variants') = 0 THEN
    RAISE EXCEPTION 'At least one variant is required' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_product->'variants') > 500 THEN
    RAISE EXCEPTION 'A product can have at most 500 variants' USING ERRCODE = '22023';
  END IF;

  v_mode := COALESCE(NULLIF(p_product->>'trackingMode', ''), 'QUANTITY')::"ProductTrackingMode";

  v_location_id := NULLIF(p_product->>'locationId', '');
  IF v_location_id IS NULL THEN
    v_location_id := "tradestack_default_location"(p_tenant_id);
  ELSIF NOT EXISTS (SELECT 1 FROM "location" WHERE "id" = v_location_id AND "tenantId" = p_tenant_id) THEN
    RAISE EXCEPTION 'Location not found' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO "product" ("tenantId", "name", "description", "category", "brand", "trackingMode", "unit", "taxRate", "attributes")
  VALUES (
    p_tenant_id,
    btrim(p_product->>'name'),
    NULLIF(btrim(p_product->>'description'), ''),
    NULLIF(btrim(p_product->>'category'), ''),
    NULLIF(btrim(p_product->>'brand'), ''),
    v_mode,
    COALESCE(NULLIF(btrim(p_product->>'unit'), ''), 'piece'),
    NULLIF(p_product->>'taxRate', '')::NUMERIC,
    COALESCE(p_product->'attributes', '{}'::jsonb)
  )
  RETURNING "id" INTO v_product_id;

  FOR v IN SELECT * FROM jsonb_array_elements(p_product->'variants') LOOP
    INSERT INTO "product_variant" ("tenantId", "productId", "name", "sku", "barcode", "attributes",
                                   "costPrice", "sellingPrice", "reorderLevel")
    VALUES (
      p_tenant_id, v_product_id,
      COALESCE(btrim(v->>'name'), ''),
      NULLIF(btrim(v->>'sku'), ''),
      NULLIF(btrim(v->>'barcode'), ''),
      COALESCE(v->'attributes', '{}'::jsonb),
      COALESCE(NULLIF(v->>'costPrice', '')::NUMERIC, 0),
      COALESCE(NULLIF(v->>'sellingPrice', '')::NUMERIC, 0),
      COALESCE(NULLIF(v->>'reorderLevel', '')::INTEGER, 0)
    )
    RETURNING "id" INTO v_variant_id;

    v_opening := COALESCE(NULLIF(v->>'openingStock', '')::INTEGER, 0);
    IF v_opening < 0 THEN
      RAISE EXCEPTION 'Opening stock cannot be negative' USING ERRCODE = '22023';
    END IF;
    IF v_opening > 0 THEN
      IF v_mode = 'SERIALIZED' THEN
        RAISE EXCEPTION 'Units of a one-off product are added one by one, not as opening stock' USING ERRCODE = '22023';
      END IF;
      INSERT INTO "stock_movement" ("tenantId", "variantId", "locationId", "quantity", "type", "unitCost", "userId", "note")
      VALUES (p_tenant_id, v_variant_id, v_location_id, v_opening, 'OPENING',
              COALESCE(NULLIF(v->>'costPrice', '')::NUMERIC, 0), p_user_id, 'Opening stock');
    END IF;
  END LOOP;

  RETURN v_product_id;
END $$;

-- Records a stock change for a quantity product. Refuses to take stock below zero.
-- Returns the new on-hand quantity at that location.
CREATE OR REPLACE FUNCTION "stock_record"(
  p_tenant_id TEXT, p_user_id TEXT, p_variant_id TEXT, p_location_id TEXT,
  p_quantity INTEGER, p_type "StockMovementType", p_note TEXT DEFAULT NULL, p_unit_cost NUMERIC DEFAULT NULL,
  p_reference_type TEXT DEFAULT NULL, p_reference_id TEXT DEFAULT NULL
) RETURNS INTEGER
LANGUAGE plpgsql AS $$
DECLARE
  v_mode "ProductTrackingMode";
  v_location_id TEXT;
  v_on_hand INTEGER;
BEGIN
  -- Locks the variant row so two changes to the same variant can't both pass the zero check.
  SELECT p."trackingMode" INTO v_mode
    FROM "product_variant" pv JOIN "product" p ON p."id" = pv."productId"
   WHERE pv."id" = p_variant_id AND pv."tenantId" = p_tenant_id
   FOR UPDATE OF pv;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Variant not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_mode <> 'QUANTITY' THEN
    RAISE EXCEPTION 'Stock for one-off products changes through their units, not adjustments' USING ERRCODE = '22023';
  END IF;
  IF p_quantity IS NULL OR p_quantity = 0 THEN
    RAISE EXCEPTION 'Quantity must not be zero' USING ERRCODE = '22023';
  END IF;

  v_location_id := COALESCE(NULLIF(p_location_id, ''), "tradestack_default_location"(p_tenant_id));
  IF NOT EXISTS (SELECT 1 FROM "location" WHERE "id" = v_location_id AND "tenantId" = p_tenant_id) THEN
    RAISE EXCEPTION 'Location not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT COALESCE(SUM("quantity"), 0) INTO v_on_hand
    FROM "stock_movement"
   WHERE "tenantId" = p_tenant_id AND "variantId" = p_variant_id AND "locationId" = v_location_id;
  IF v_on_hand + p_quantity < 0 THEN
    RAISE EXCEPTION 'Only % in stock at this location', v_on_hand USING ERRCODE = '22023';
  END IF;

  INSERT INTO "stock_movement" ("tenantId", "variantId", "locationId", "quantity", "type", "unitCost",
                                "note", "userId", "referenceType", "referenceId")
  VALUES (p_tenant_id, p_variant_id, v_location_id, p_quantity, p_type, p_unit_cost,
          NULLIF(btrim(p_note), ''), p_user_id, p_reference_type, p_reference_id);

  RETURN v_on_hand + p_quantity;
END $$;

-- Only the API (service role) may call these; the public REST roles may not.
REVOKE ALL ON FUNCTION "product_create"(TEXT, TEXT, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION "stock_record"(TEXT, TEXT, TEXT, TEXT, INTEGER, "StockMovementType", TEXT, NUMERIC, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION "tradestack_default_location"(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION "tradestack_variant_for_colorway"(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION "variant_legacy_colorway"(TEXT, TEXT) FROM PUBLIC;
DO $$
DECLARE r TEXT;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON FUNCTION "product_create"(TEXT, TEXT, JSONB) FROM %I', r);
      EXECUTE format('REVOKE ALL ON FUNCTION "stock_record"(TEXT, TEXT, TEXT, TEXT, INTEGER, "StockMovementType", TEXT, NUMERIC, TEXT, TEXT) FROM %I', r);
      EXECUTE format('REVOKE ALL ON FUNCTION "tradestack_default_location"(TEXT) FROM %I', r);
      EXECUTE format('REVOKE ALL ON FUNCTION "tradestack_variant_for_colorway"(TEXT, TEXT) FROM %I', r);
      EXECUTE format('REVOKE ALL ON FUNCTION "variant_legacy_colorway"(TEXT, TEXT) FROM %I', r);
      EXECUTE format('REVOKE ALL ON "variant_stock", "product_summary" FROM %I', r);
      EXECUTE format('REVOKE ALL ON "location", "product", "product_variant", "stock_movement" FROM %I', r);
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION "product_create"(TEXT, TEXT, JSONB) TO service_role;
    GRANT EXECUTE ON FUNCTION "variant_legacy_colorway"(TEXT, TEXT) TO service_role;
    GRANT EXECUTE ON FUNCTION "stock_record"(TEXT, TEXT, TEXT, TEXT, INTEGER, "StockMovementType", TEXT, NUMERIC, TEXT, TEXT) TO service_role;
    GRANT SELECT ON "variant_stock", "product_summary" TO service_role;
    GRANT SELECT, INSERT, UPDATE, DELETE ON "location", "product", "product_variant" TO service_role;
    GRANT SELECT, INSERT ON "stock_movement" TO service_role;
  END IF;
END $$;

-- ── Row-level security (the API uses the service role, which bypasses it; this
--    keeps the public REST endpoint from exposing other businesses' rows) ─────
ALTER TABLE "location"        ENABLE ROW LEVEL SECURITY;
ALTER TABLE "product"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "product_variant" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "stock_movement"  ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_isolation" ON "location";
CREATE POLICY "tenant_isolation" ON "location"
  FOR ALL USING ("tenantId" = current_setting('app.current_tenant_id', true));
DROP POLICY IF EXISTS "tenant_isolation" ON "product";
CREATE POLICY "tenant_isolation" ON "product"
  FOR ALL USING ("tenantId" = current_setting('app.current_tenant_id', true));
DROP POLICY IF EXISTS "tenant_isolation" ON "product_variant";
CREATE POLICY "tenant_isolation" ON "product_variant"
  FOR ALL USING ("tenantId" = current_setting('app.current_tenant_id', true));
DROP POLICY IF EXISTS "tenant_isolation" ON "stock_movement";
CREATE POLICY "tenant_isolation" ON "stock_movement"
  FOR ALL USING ("tenantId" = current_setting('app.current_tenant_id', true));

COMMIT;
