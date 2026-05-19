-- Add product_schema JSONB column to tenant table for configurable product categories
ALTER TABLE "tenant" ADD COLUMN IF NOT EXISTS "productSchema" JSONB;
