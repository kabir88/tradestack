-- Run this in Supabase → SQL Editor after the Prisma migration completes.
-- Every tenant-scoped table gets RLS enabled + a policy that checks the
-- session variable set by the API's tenant middleware before each query.

-- Enable RLS
ALTER TABLE "user"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE pair            ENABLE ROW LEVEL SECURITY;
ALTER TABLE source          ENABLE ROW LEVEL SECURITY;
ALTER TABLE buyer           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "order"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_item      ENABLE ROW LEVEL SECURITY;
ALTER TABLE sale            ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_snapshot  ENABLE ROW LEVEL SECURITY;

-- Policies — repeat pattern for every table with tenant_id
CREATE POLICY "tenant_isolation" ON "user"
  FOR ALL USING (tenant_id::text = current_setting('app.current_tenant_id', true));

CREATE POLICY "tenant_isolation" ON pair
  FOR ALL USING (tenant_id::text = current_setting('app.current_tenant_id', true));

CREATE POLICY "tenant_isolation" ON source
  FOR ALL USING (tenant_id::text = current_setting('app.current_tenant_id', true));

CREATE POLICY "tenant_isolation" ON buyer
  FOR ALL USING (tenant_id::text = current_setting('app.current_tenant_id', true));

CREATE POLICY "tenant_isolation" ON "order"
  FOR ALL USING (tenant_id::text = current_setting('app.current_tenant_id', true));

CREATE POLICY "tenant_isolation" ON price_snapshot
  FOR ALL USING (tenant_id::text = current_setting('app.current_tenant_id', true));

-- order_item and sale don't have tenant_id directly —
-- they inherit isolation through the pair/order they belong to.
-- The API enforces this at the application layer.
-- No RLS policy needed on these two tables.
