-- 007: per-business locale and tax settings (Phase 0 of docs/REVAMP_PLAN.md)
--
-- Additive only. Existing businesses get Nigeria / NGN / Africa/Lagos / en-NG,
-- which is what the app assumed until now, so their screens do not change.
-- New businesses choose their country at sign-up.

ALTER TABLE "tenant" ADD COLUMN IF NOT EXISTS "country"        TEXT         NOT NULL DEFAULT 'NG';
ALTER TABLE "tenant" ADD COLUMN IF NOT EXISTS "currency"       TEXT         NOT NULL DEFAULT 'NGN';
ALTER TABLE "tenant" ADD COLUMN IF NOT EXISTS "timezone"       TEXT         NOT NULL DEFAULT 'Africa/Lagos';
ALTER TABLE "tenant" ADD COLUMN IF NOT EXISTS "locale"         TEXT         NOT NULL DEFAULT 'en-NG';
ALTER TABLE "tenant" ADD COLUMN IF NOT EXISTS "taxMode"        TEXT         NOT NULL DEFAULT 'EXCLUSIVE';
ALTER TABLE "tenant" ADD COLUMN IF NOT EXISTS "defaultTaxRate" NUMERIC(5,2) NOT NULL DEFAULT 0;

ALTER TABLE "tenant" DROP CONSTRAINT IF EXISTS "tenant_country_format";
ALTER TABLE "tenant" ADD  CONSTRAINT "tenant_country_format"  CHECK ("country"  ~ '^[A-Z]{2}$');
ALTER TABLE "tenant" DROP CONSTRAINT IF EXISTS "tenant_currency_format";
ALTER TABLE "tenant" ADD  CONSTRAINT "tenant_currency_format" CHECK ("currency" ~ '^[A-Z]{3}$');
ALTER TABLE "tenant" DROP CONSTRAINT IF EXISTS "tenant_tax_mode";
ALTER TABLE "tenant" ADD  CONSTRAINT "tenant_tax_mode"        CHECK ("taxMode" IN ('EXCLUSIVE', 'INCLUSIVE'));
ALTER TABLE "tenant" DROP CONSTRAINT IF EXISTS "tenant_tax_rate_range";
ALTER TABLE "tenant" ADD  CONSTRAINT "tenant_tax_rate_range"  CHECK ("defaultTaxRate" >= 0 AND "defaultTaxRate" <= 100);
