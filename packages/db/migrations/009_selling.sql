-- 009: selling — order lines with quantities, payments, order numbers, in-store sales
-- (Phase 2a of docs/REVAMP_PLAN.md)
--
-- The existing order / order_item tables become the general sales document, so the buyer
-- portal and create_portal_order keep working unchanged:
--   * orders get a number per business, subtotal / discount / tax totals, the currency,
--     a payment status, and may have no customer (walk-in sales)
--   * order lines can be a counted product (variant + quantity) or a one-off unit (pair)
--   * payments are itemised in a new payment table; an order's amountPaid, payment status
--     and the customer's balance are recalculated from them
--   * an order that becomes fully paid marks its reserved units as sold (before this,
--     paid portal orders left their pairs reserved)
--
-- Additive and re-runnable. Nothing is removed.

BEGIN;

-- ── order ────────────────────────────────────────────────────────────────────
ALTER TABLE "order" ALTER COLUMN "buyerId" DROP NOT NULL;
ALTER TABLE "order" ADD COLUMN IF NOT EXISTS "orderNumber"   INTEGER;
ALTER TABLE "order" ADD COLUMN IF NOT EXISTS "subtotal"      NUMERIC(12,2);
ALTER TABLE "order" ADD COLUMN IF NOT EXISTS "discountTotal" NUMERIC(12,2) NOT NULL DEFAULT 0;
ALTER TABLE "order" ADD COLUMN IF NOT EXISTS "taxTotal"      NUMERIC(12,2) NOT NULL DEFAULT 0;
ALTER TABLE "order" ADD COLUMN IF NOT EXISTS "currency"      TEXT;
ALTER TABLE "order" ADD COLUMN IF NOT EXISTS "paymentStatus" TEXT NOT NULL DEFAULT 'UNPAID';
ALTER TABLE "order" ADD COLUMN IF NOT EXISTS "locationId"    TEXT;
ALTER TABLE "order" ADD COLUMN IF NOT EXISTS "soldById"      TEXT;
ALTER TABLE "order" ADD COLUMN IF NOT EXISTS "customerName"  TEXT;

DO $$ BEGIN
  ALTER TABLE "order" ADD CONSTRAINT "order_payment_status" CHECK ("paymentStatus" IN ('UNPAID', 'PARTIAL', 'PAID', 'REFUNDED'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "order" ADD CONSTRAINT "order_id_tenant_key" UNIQUE ("id", "tenantId");
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "order" ADD CONSTRAINT "order_location_fkey"
    FOREIGN KEY ("locationId", "tenantId") REFERENCES "location"("id", "tenantId");
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "order" ADD CONSTRAINT "order_sold_by_fkey"
    FOREIGN KEY ("soldById") REFERENCES "user"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "tenant" ADD COLUMN IF NOT EXISTS "orderSeq" INTEGER NOT NULL DEFAULT 0;

-- Number existing orders per business in the order they were placed.
WITH numbered AS (
  SELECT "id", ROW_NUMBER() OVER (PARTITION BY "tenantId" ORDER BY "placedAt", "id") AS n
    FROM "order" WHERE "orderNumber" IS NULL
)
UPDATE "order" o SET "orderNumber" = numbered.n
  FROM numbered WHERE numbered."id" = o."id"
   AND NOT EXISTS (SELECT 1 FROM "order" x WHERE x."tenantId" = o."tenantId" AND x."orderNumber" IS NOT NULL);
UPDATE "tenant" t
   SET "orderSeq" = GREATEST(t."orderSeq", COALESCE((SELECT MAX("orderNumber") FROM "order" o WHERE o."tenantId" = t."id"), 0));
CREATE UNIQUE INDEX IF NOT EXISTS "order_tenant_number_key" ON "order" ("tenantId", "orderNumber") WHERE "orderNumber" IS NOT NULL;

UPDATE "order" o SET "currency" = t."currency" FROM "tenant" t WHERE t."id" = o."tenantId" AND o."currency" IS NULL;
UPDATE "order" SET "subtotal" = "totalAmount" WHERE "subtotal" IS NULL;
UPDATE "order" SET "paymentStatus" = CASE
    WHEN "status" = 'REFUNDED' THEN 'REFUNDED'
    WHEN "amountPaid" >= "totalAmount" AND "totalAmount" > 0 THEN 'PAID'
    WHEN "status" = 'PAID' THEN 'PAID'
    WHEN "amountPaid" > 0 THEN 'PARTIAL'
    ELSE 'UNPAID' END
 WHERE "paymentStatus" = 'UNPAID';

-- Every new order gets the next number for its business and the business's currency.
CREATE OR REPLACE FUNCTION "order_assign_number"() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW."orderNumber" IS NULL THEN
    UPDATE "tenant" SET "orderSeq" = "orderSeq" + 1 WHERE "id" = NEW."tenantId"
    RETURNING "orderSeq" INTO NEW."orderNumber";
  END IF;
  IF NEW."currency" IS NULL THEN
    SELECT "currency" INTO NEW."currency" FROM "tenant" WHERE "id" = NEW."tenantId";
  END IF;
  IF NEW."subtotal" IS NULL THEN
    NEW."subtotal" := NEW."totalAmount";
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS "order_assign_number" ON "order";
CREATE TRIGGER "order_assign_number" BEFORE INSERT ON "order"
  FOR EACH ROW EXECUTE FUNCTION "order_assign_number"();

-- ── order_item ───────────────────────────────────────────────────────────────
ALTER TABLE "order_item" ALTER COLUMN "pairId" DROP NOT NULL;
ALTER TABLE "order_item" ADD COLUMN IF NOT EXISTS "variantId"   TEXT REFERENCES "product_variant"("id");
ALTER TABLE "order_item" ADD COLUMN IF NOT EXISTS "quantity"    INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "order_item" ADD COLUMN IF NOT EXISTS "unitPrice"   NUMERIC(12,2);
ALTER TABLE "order_item" ADD COLUMN IF NOT EXISTS "discount"    NUMERIC(12,2) NOT NULL DEFAULT 0;
ALTER TABLE "order_item" ADD COLUMN IF NOT EXISTS "taxAmount"   NUMERIC(12,2) NOT NULL DEFAULT 0;
ALTER TABLE "order_item" ADD COLUMN IF NOT EXISTS "lineTotal"   NUMERIC(12,2);
ALTER TABLE "order_item" ADD COLUMN IF NOT EXISTS "costPrice"   NUMERIC(12,2);
ALTER TABLE "order_item" ADD COLUMN IF NOT EXISTS "description" TEXT;
DO $$ BEGIN
  ALTER TABLE "order_item" ADD CONSTRAINT "order_item_quantity_positive" CHECK ("quantity" > 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "order_item" ADD CONSTRAINT "order_item_has_item" CHECK ("pairId" IS NOT NULL OR "variantId" IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "order_item" ADD CONSTRAINT "order_item_unit_is_single" CHECK ("pairId" IS NULL OR "quantity" = 1);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS "order_item_order_idx" ON "order_item" ("orderId");

-- Existing lines are single units: fill the new columns from the unit and its product.
UPDATE "order_item" oi
   SET "unitPrice"   = COALESCE(oi."unitPrice", oi."price"),
       "lineTotal"   = COALESCE(oi."lineTotal", oi."price"),
       "variantId"   = COALESCE(oi."variantId", p."variantId"),
       "costPrice"   = COALESCE(oi."costPrice", p."costPrice"),
       "description" = COALESCE(oi."description",
                         (SELECT pr."name" || CASE WHEN v."name" IN ('', 'Standard') THEN '' ELSE ' — ' || v."name" END
                            FROM "product_variant" v JOIN "product" pr ON pr."id" = v."productId" WHERE v."id" = p."variantId"))
  FROM "pair" p
 WHERE p."id" = oi."pairId" AND (oi."unitPrice" IS NULL OR oi."lineTotal" IS NULL OR oi."description" IS NULL);

-- ── payment ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "payment" (
  "id"           TEXT          NOT NULL DEFAULT gen_random_uuid()::text PRIMARY KEY,
  "tenantId"     TEXT          NOT NULL,
  "orderId"      TEXT          NOT NULL,
  "amount"       NUMERIC(12,2) NOT NULL CHECK ("amount" <> 0),
  "method"       TEXT          NOT NULL CHECK ("method" IN
                   ('CASH', 'BANK_TRANSFER', 'CARD', 'MOBILE_MONEY', 'PAYSTACK', 'STRIPE', 'FLUTTERWAVE', 'OTHER')),
  "reference"    TEXT,
  "note"         TEXT,
  "paidAt"       TIMESTAMPTZ   NOT NULL DEFAULT now(),
  "recordedById" TEXT          REFERENCES "user"("id") ON DELETE SET NULL,
  "createdAt"    TIMESTAMPTZ   NOT NULL DEFAULT now(),
  CONSTRAINT "payment_order_fkey" FOREIGN KEY ("orderId", "tenantId") REFERENCES "order"("id", "tenantId") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "payment_order_idx"       ON "payment" ("orderId");
CREATE INDEX IF NOT EXISTS "payment_tenant_paid_idx" ON "payment" ("tenantId", "paidAt" DESC);
-- The same provider charge can't be recorded twice (webhooks retry).
CREATE UNIQUE INDEX IF NOT EXISTS "payment_provider_reference_key"
  ON "payment" ("tenantId", "method", "reference")
  WHERE "reference" IS NOT NULL AND "method" IN ('PAYSTACK', 'STRIPE', 'FLUTTERWAVE');

-- Money already recorded on orders becomes one payment each.
INSERT INTO "payment" ("tenantId", "orderId", "amount", "method", "note", "paidAt")
SELECT o."tenantId", o."id", o."amountPaid", 'OTHER', 'Recorded before payments were itemised', COALESCE(o."paidAt", o."updatedAt")
  FROM "order" o
 WHERE o."amountPaid" > 0 AND NOT EXISTS (SELECT 1 FROM "payment" p WHERE p."orderId" = o."id");

-- ── Totals kept in step with the rows they summarise ─────────────────────────

-- What a customer owes (goods handed over, not yet paid) and has bought.
CREATE OR REPLACE FUNCTION "buyer_refresh_totals"(p_buyer_id TEXT) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_buyer_id IS NULL THEN RETURN; END IF;
  UPDATE "buyer" b SET
    "currentBalance" = COALESCE((
      SELECT SUM(GREATEST(o."totalAmount" - o."amountPaid", 0)) FROM "order" o
       WHERE o."buyerId" = b."id" AND o."status" IN ('DISPATCHED', 'DELIVERED')), 0),
    "totalPurchases" = COALESCE((
      SELECT SUM(o."totalAmount") FROM "order" o
       WHERE o."buyerId" = b."id" AND o."status" IN ('PAID', 'DISPATCHED', 'DELIVERED')), 0),
    "updatedAt" = now()
  WHERE b."id" = p_buyer_id;
END $$;

-- Recalculates an order's amountPaid and payment status from its payments. When the order
-- becomes fully paid: a pending portal order moves to PAID, and its reserved units are sold.
CREATE OR REPLACE FUNCTION "order_refresh_payment"(p_order_id TEXT) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  o RECORD;
  v_paid NUMERIC(12,2);
  v_status TEXT;
BEGIN
  SELECT * INTO o FROM "order" WHERE "id" = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;

  SELECT COALESCE(SUM("amount"), 0) INTO v_paid FROM "payment" WHERE "orderId" = p_order_id;
  v_status := CASE
    WHEN o."paymentStatus" = 'REFUNDED' THEN 'REFUNDED'
    WHEN v_paid >= o."totalAmount" THEN 'PAID'
    WHEN v_paid > 0 THEN 'PARTIAL'
    ELSE 'UNPAID' END;

  UPDATE "order" SET
    "amountPaid"    = v_paid,
    "paymentStatus" = v_status,
    "paidAt"        = CASE WHEN v_status = 'PAID' THEN COALESCE("paidAt", now()) ELSE NULL END,
    "status"        = CASE WHEN v_status = 'PAID' AND "status" IN ('PENDING', 'CONFIRMED') THEN 'PAID'::"OrderStatus" ELSE "status" END,
    "updatedAt"     = now()
  WHERE "id" = p_order_id;

  IF v_status = 'PAID' THEN
    -- Units held for this order are now sold; record each sale once.
    UPDATE "pair" p SET "status" = 'SOLD', "updatedAt" = now()
      FROM "order_item" oi
     WHERE oi."orderId" = p_order_id AND oi."pairId" = p."id" AND p."status" = 'RESERVED';
    INSERT INTO "sale" ("id", "pairId", "orderItemId", "salePrice", "costPrice", "grossProfit", "channel", "soldAt")
    SELECT gen_random_uuid()::text, oi."pairId", oi."id",
           COALESCE(oi."lineTotal", oi."price") - oi."taxAmount",
           p."costPrice",
           COALESCE(oi."lineTotal", oi."price") - oi."taxAmount" - p."costPrice",
           o."channel"::text, now()
      FROM "order_item" oi JOIN "pair" p ON p."id" = oi."pairId"
     WHERE oi."orderId" = p_order_id
       AND NOT EXISTS (SELECT 1 FROM "sale" s WHERE s."orderItemId" = oi."id" OR s."pairId" = oi."pairId");
  END IF;

  PERFORM "buyer_refresh_totals"(o."buyerId");
END $$;

-- ── In-store sale ────────────────────────────────────────────────────────────
-- Records a completed sale at the counter: the order, its lines, stock leaving, units
-- sold and any payments, all together. Totals are worked out by the API (shared pricing
-- rules) and checked here.
--
-- p_sale: { buyerId?, customerName?, locationId?, note?,
--           totals: { subtotal, discountTotal, taxTotal, total },
--           lines: [{ variantId? | pairId?, quantity, unitPrice, discount, taxAmount, lineTotal }],
--           payments: [{ amount, method, reference? }] }
-- Returns { id, orderNumber }.
CREATE OR REPLACE FUNCTION "sale_record"(p_tenant_id TEXT, p_user_id TEXT, p_sale JSONB) RETURNS JSONB
LANGUAGE plpgsql AS $$
DECLARE
  v_order_id TEXT;
  v_number INTEGER;
  v_location_id TEXT;
  v_buyer_id TEXT := NULLIF(p_sale->>'buyerId', '');
  l JSONB;
  pm JSONB;
  v_qty INTEGER;
  v_mode "ProductTrackingMode";
  v_cost NUMERIC(12,2);
  v_desc TEXT;
  v_variant TEXT;
  v_item_id TEXT;
  v_total NUMERIC(12,2) := (p_sale->'totals'->>'total')::NUMERIC;
  v_sum_total NUMERIC(12,2) := 0;
  v_sum_tax NUMERIC(12,2) := 0;
  v_sum_disc NUMERIC(12,2) := 0;
  v_paying NUMERIC(12,2) := 0;
BEGIN
  IF p_tenant_id IS NULL OR NOT EXISTS (SELECT 1 FROM "tenant" WHERE "id" = p_tenant_id) THEN
    RAISE EXCEPTION 'Unknown business' USING ERRCODE = 'P0002';
  END IF;
  IF jsonb_typeof(p_sale->'lines') IS DISTINCT FROM 'array' OR jsonb_array_length(p_sale->'lines') = 0 THEN
    RAISE EXCEPTION 'Add at least one item to the sale' USING ERRCODE = '22023';
  END IF;
  IF v_total IS NULL OR v_total < 0 THEN
    RAISE EXCEPTION 'The sale total is missing' USING ERRCODE = '22023';
  END IF;
  IF v_buyer_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "buyer" WHERE "id" = v_buyer_id AND "tenantId" = p_tenant_id) THEN
    RAISE EXCEPTION 'Customer not found' USING ERRCODE = 'P0002';
  END IF;

  v_location_id := COALESCE(NULLIF(p_sale->>'locationId', ''), "tradestack_default_location"(p_tenant_id));
  IF NOT EXISTS (SELECT 1 FROM "location" WHERE "id" = v_location_id AND "tenantId" = p_tenant_id) THEN
    RAISE EXCEPTION 'Location not found' USING ERRCODE = 'P0002';
  END IF;

  -- Check the lines add up to the totals.
  FOR l IN SELECT * FROM jsonb_array_elements(p_sale->'lines') LOOP
    IF (l->>'lineTotal')::NUMERIC < 0 OR (l->>'unitPrice')::NUMERIC < 0 OR COALESCE((l->>'discount')::NUMERIC, 0) < 0 THEN
      RAISE EXCEPTION 'Prices and discounts cannot be negative' USING ERRCODE = '22023';
    END IF;
    v_sum_total := v_sum_total + (l->>'lineTotal')::NUMERIC;
    v_sum_tax   := v_sum_tax + COALESCE((l->>'taxAmount')::NUMERIC, 0);
    v_sum_disc  := v_sum_disc + COALESCE((l->>'discount')::NUMERIC, 0);
  END LOOP;
  IF v_sum_total <> v_total
     OR v_sum_tax <> COALESCE((p_sale->'totals'->>'taxTotal')::NUMERIC, 0)
     OR v_sum_disc <> COALESCE((p_sale->'totals'->>'discountTotal')::NUMERIC, 0) THEN
    RAISE EXCEPTION 'The sale lines do not add up to the total' USING ERRCODE = '22023';
  END IF;

  IF jsonb_typeof(p_sale->'payments') = 'array' THEN
    FOR pm IN SELECT * FROM jsonb_array_elements(p_sale->'payments') LOOP
      IF (pm->>'amount')::NUMERIC <= 0 THEN
        RAISE EXCEPTION 'Payments must be more than zero' USING ERRCODE = '22023';
      END IF;
      v_paying := v_paying + (pm->>'amount')::NUMERIC;
    END LOOP;
  END IF;
  IF v_paying > v_total THEN
    RAISE EXCEPTION 'Payments are more than the sale total' USING ERRCODE = '22023';
  END IF;
  IF v_paying < v_total AND v_buyer_id IS NULL THEN
    RAISE EXCEPTION 'Choose a customer for a sale that is not paid in full' USING ERRCODE = '22023';
  END IF;

  INSERT INTO "order" ("tenantId", "buyerId", "status", "channel", "totalAmount", "subtotal", "discountTotal", "taxTotal",
                       "amountPaid", "notes", "placedAt", "confirmedAt", "deliveredAt", "updatedAt",
                       "soldById", "locationId", "customerName")
  VALUES (p_tenant_id, v_buyer_id, 'DELIVERED', 'PHYSICAL', v_total,
          COALESCE((p_sale->'totals'->>'subtotal')::NUMERIC, v_total), v_sum_disc, v_sum_tax,
          0, NULLIF(btrim(p_sale->>'note'), ''), now(), now(), now(), now(),
          p_user_id, v_location_id, NULLIF(btrim(p_sale->>'customerName'), ''))
  RETURNING "id", "orderNumber" INTO v_order_id, v_number;

  FOR l IN SELECT * FROM jsonb_array_elements(p_sale->'lines') LOOP
    v_qty := COALESCE((l->>'quantity')::INTEGER, 1);
    IF v_qty <= 0 THEN
      RAISE EXCEPTION 'Quantities must be above zero' USING ERRCODE = '22023';
    END IF;

    IF NULLIF(l->>'pairId', '') IS NOT NULL THEN
      -- A one-off unit: it must be this business's and still available.
      IF v_qty <> 1 THEN
        RAISE EXCEPTION 'A unit is sold one at a time' USING ERRCODE = '22023';
      END IF;
      SELECT p."costPrice", p."variantId",
             COALESCE((SELECT pr."name" || CASE WHEN v."name" IN ('', 'Standard') THEN '' ELSE ' — ' || v."name" END
                         FROM "product_variant" v JOIN "product" pr ON pr."id" = v."productId" WHERE v."id" = p."variantId"), cw."name")
               || ' (' || p."internalRef" || ')'
        INTO v_cost, v_variant, v_desc
        FROM "pair" p JOIN "colorway" cw ON cw."id" = p."colorwayId"
       WHERE p."id" = l->>'pairId' AND p."tenantId" = p_tenant_id AND p."status" = 'AVAILABLE'
       FOR UPDATE OF p;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'That unit is no longer available' USING ERRCODE = '22023';
      END IF;
      UPDATE "pair" SET "status" = 'SOLD', "updatedAt" = now() WHERE "id" = l->>'pairId';

      INSERT INTO "order_item" ("id", "orderId", "pairId", "variantId", "quantity", "price", "unitPrice", "discount",
                                "taxAmount", "lineTotal", "costPrice", "description")
      VALUES (gen_random_uuid()::text, v_order_id, l->>'pairId', v_variant, 1, (l->>'unitPrice')::NUMERIC, (l->>'unitPrice')::NUMERIC,
              COALESCE((l->>'discount')::NUMERIC, 0), COALESCE((l->>'taxAmount')::NUMERIC, 0), (l->>'lineTotal')::NUMERIC,
              v_cost, v_desc)
      RETURNING "id" INTO v_item_id;

      INSERT INTO "sale" ("id", "pairId", "orderItemId", "salePrice", "costPrice", "grossProfit", "channel", "soldAt")
      VALUES (gen_random_uuid()::text, l->>'pairId', v_item_id,
              (l->>'lineTotal')::NUMERIC - COALESCE((l->>'taxAmount')::NUMERIC, 0), v_cost,
              (l->>'lineTotal')::NUMERIC - COALESCE((l->>'taxAmount')::NUMERIC, 0) - v_cost, 'PHYSICAL', now());

    ELSIF NULLIF(l->>'variantId', '') IS NOT NULL THEN
      -- A counted product: stock leaves through the ledger (which refuses to go below zero).
      SELECT pr."trackingMode", v."costPrice",
             pr."name" || CASE WHEN v."name" IN ('', 'Standard') THEN '' ELSE ' — ' || v."name" END
        INTO v_mode, v_cost, v_desc
        FROM "product_variant" v JOIN "product" pr ON pr."id" = v."productId"
       WHERE v."id" = l->>'variantId' AND v."tenantId" = p_tenant_id;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Product not found' USING ERRCODE = 'P0002';
      END IF;
      IF v_mode <> 'QUANTITY' THEN
        RAISE EXCEPTION '% is sold unit by unit; pick the unit', v_desc USING ERRCODE = '22023';
      END IF;
      BEGIN
        PERFORM "stock_record"(p_tenant_id, p_user_id, l->>'variantId', v_location_id, -v_qty, 'SALE',
                               NULL, NULL, 'order', v_order_id);
      EXCEPTION WHEN SQLSTATE '22023' THEN
        RAISE EXCEPTION '%: %', v_desc, SQLERRM USING ERRCODE = '22023';
      END;

      INSERT INTO "order_item" ("id", "orderId", "variantId", "quantity", "price", "unitPrice", "discount",
                                "taxAmount", "lineTotal", "costPrice", "description")
      VALUES (gen_random_uuid()::text, v_order_id, l->>'variantId', v_qty, (l->>'unitPrice')::NUMERIC, (l->>'unitPrice')::NUMERIC,
              COALESCE((l->>'discount')::NUMERIC, 0), COALESCE((l->>'taxAmount')::NUMERIC, 0), (l->>'lineTotal')::NUMERIC,
              v_cost, v_desc);
    ELSE
      RAISE EXCEPTION 'Each line needs a product or a unit' USING ERRCODE = '22023';
    END IF;
  END LOOP;

  IF jsonb_typeof(p_sale->'payments') = 'array' THEN
    FOR pm IN SELECT * FROM jsonb_array_elements(p_sale->'payments') LOOP
      INSERT INTO "payment" ("tenantId", "orderId", "amount", "method", "reference", "recordedById")
      VALUES (p_tenant_id, v_order_id, (pm->>'amount')::NUMERIC, COALESCE(NULLIF(pm->>'method', ''), 'CASH'),
              NULLIF(btrim(pm->>'reference'), ''), p_user_id);
    END LOOP;
  END IF;

  PERFORM "order_refresh_payment"(v_order_id);
  RETURN jsonb_build_object('id', v_order_id, 'orderNumber', v_number);
END $$;

-- ── Recording a payment against an existing order ────────────────────────────
-- Refuses more than is owed. A provider charge seen before (same method + reference) is
-- not recorded again, so webhook retries are harmless.
CREATE OR REPLACE FUNCTION "order_payment_add"(
  p_tenant_id TEXT, p_user_id TEXT, p_order_id TEXT, p_amount NUMERIC, p_method TEXT,
  p_reference TEXT DEFAULT NULL, p_note TEXT DEFAULT NULL, p_paid_at TIMESTAMPTZ DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql AS $$
DECLARE
  o RECORD;
BEGIN
  SELECT * INTO o FROM "order" WHERE "id" = p_order_id AND "tenantId" = p_tenant_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0002';
  END IF;
  IF o."status" IN ('CANCELLED', 'REFUNDED') THEN
    RAISE EXCEPTION 'This order is %; payments cannot be added', lower(o."status"::text) USING ERRCODE = '22023';
  END IF;

  IF NULLIF(btrim(p_reference), '') IS NOT NULL AND EXISTS (
    SELECT 1 FROM "payment" WHERE "orderId" = p_order_id AND "method" = p_method AND "reference" = btrim(p_reference)
  ) THEN
    RETURN jsonb_build_object('amountPaid', o."amountPaid", 'paymentStatus', o."paymentStatus", 'duplicate', true);
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Enter an amount above zero' USING ERRCODE = '22023';
  END IF;
  IF p_amount > o."totalAmount" - o."amountPaid" THEN
    RAISE EXCEPTION 'Only % is still owed on this order', (o."totalAmount" - o."amountPaid") USING ERRCODE = '22023';
  END IF;

  INSERT INTO "payment" ("tenantId", "orderId", "amount", "method", "reference", "note", "paidAt", "recordedById")
  VALUES (p_tenant_id, p_order_id, p_amount, p_method, NULLIF(btrim(p_reference), ''), NULLIF(btrim(p_note), ''),
          COALESCE(p_paid_at, now()), p_user_id);

  PERFORM "order_refresh_payment"(p_order_id);
  SELECT * INTO o FROM "order" WHERE "id" = p_order_id;
  RETURN jsonb_build_object('amountPaid', o."amountPaid", 'paymentStatus', o."paymentStatus", 'duplicate', false);
END $$;

-- ── What can be sold right now (for the Sell screen search) ─────────────────
CREATE OR REPLACE FUNCTION "sellable_items"(p_tenant_id TEXT, p_search TEXT, p_location_id TEXT DEFAULT NULL, p_limit INTEGER DEFAULT 30)
RETURNS TABLE (
  "kind" TEXT, "variantId" TEXT, "pairId" TEXT, "productId" TEXT, "productName" TEXT, "variantName" TEXT,
  "sku" TEXT, "unitRef" TEXT, "unitPrice" NUMERIC, "available" INTEGER, "unit" TEXT, "taxRate" NUMERIC
)
LANGUAGE sql STABLE AS $$
  WITH q AS (SELECT lower(btrim(COALESCE(p_search, ''))) AS s,
                    COALESCE(NULLIF(p_location_id, ''), (SELECT "id" FROM "location" WHERE "tenantId" = p_tenant_id AND "isDefault")) AS loc)
  (
    SELECT 'VARIANT', v."id", NULL::TEXT, pr."id", pr."name", v."name", v."sku", NULL::TEXT, v."sellingPrice",
           COALESCE((SELECT SUM(m."quantity") FROM "stock_movement" m
                      WHERE m."variantId" = v."id" AND m."locationId" = q.loc), 0)::INTEGER,
           pr."unit", pr."taxRate"
      FROM "product_variant" v JOIN "product" pr ON pr."id" = v."productId", q
     WHERE v."tenantId" = p_tenant_id AND v."isActive" AND pr."isActive" AND pr."trackingMode" = 'QUANTITY'
       AND (q.s = '' OR lower(pr."name") LIKE '%' || q.s || '%' OR lower(v."name") LIKE '%' || q.s || '%'
            OR lower(COALESCE(v."sku", '')) LIKE '%' || q.s || '%' OR lower(COALESCE(v."barcode", '')) = q.s
            OR lower(COALESCE(pr."brand", '')) LIKE '%' || q.s || '%')
     ORDER BY pr."name", v."name"
     LIMIT p_limit
  )
  UNION ALL
  (
    SELECT 'UNIT', p."variantId", p."id", pr."id", COALESCE(pr."name", cw."name"), COALESCE(v."name", ''), v."sku", p."internalRef",
           p."askingPrice", 1, 'unit', pr."taxRate"
      FROM "pair" p
      JOIN "colorway" cw ON cw."id" = p."colorwayId"
      LEFT JOIN "product_variant" v ON v."id" = p."variantId"
      LEFT JOIN "product" pr ON pr."id" = v."productId", q
     WHERE p."tenantId" = p_tenant_id AND p."status" = 'AVAILABLE'
       AND (q.s = '' OR lower(p."internalRef") LIKE '%' || q.s || '%' OR lower(COALESCE(pr."name", cw."name")) LIKE '%' || q.s || '%'
            OR lower(COALESCE(v."name", '')) LIKE '%' || q.s || '%' OR lower(COALESCE(v."sku", '')) LIKE '%' || q.s || '%')
     ORDER BY p."acquiredAt" DESC
     LIMIT p_limit
  )
$$;

-- ── Security ─────────────────────────────────────────────────────────────────
ALTER TABLE "payment" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_isolation" ON "payment";
CREATE POLICY "tenant_isolation" ON "payment"
  FOR ALL USING ("tenantId" = current_setting('app.current_tenant_id', true));

REVOKE ALL ON FUNCTION "sale_record"(TEXT, TEXT, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION "order_payment_add"(TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, TIMESTAMPTZ) FROM PUBLIC;
REVOKE ALL ON FUNCTION "order_refresh_payment"(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION "buyer_refresh_totals"(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION "sellable_items"(TEXT, TEXT, TEXT, INTEGER) FROM PUBLIC;
DO $$
DECLARE r TEXT;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON FUNCTION "sale_record"(TEXT, TEXT, JSONB) FROM %I', r);
      EXECUTE format('REVOKE ALL ON FUNCTION "order_payment_add"(TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, TIMESTAMPTZ) FROM %I', r);
      EXECUTE format('REVOKE ALL ON FUNCTION "order_refresh_payment"(TEXT) FROM %I', r);
      EXECUTE format('REVOKE ALL ON FUNCTION "buyer_refresh_totals"(TEXT) FROM %I', r);
      EXECUTE format('REVOKE ALL ON FUNCTION "sellable_items"(TEXT, TEXT, TEXT, INTEGER) FROM %I', r);
      EXECUTE format('REVOKE ALL ON "payment" FROM %I', r);
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION "sale_record"(TEXT, TEXT, JSONB) TO service_role;
    GRANT EXECUTE ON FUNCTION "order_payment_add"(TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, TIMESTAMPTZ) TO service_role;
    GRANT EXECUTE ON FUNCTION "sellable_items"(TEXT, TEXT, TEXT, INTEGER) TO service_role;
    GRANT SELECT, INSERT ON "payment" TO service_role;
  END IF;
END $$;

COMMIT;
