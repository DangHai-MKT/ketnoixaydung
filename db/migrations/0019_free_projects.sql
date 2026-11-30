-- Only relax project prices to allow 0; existing orders and ledger entries are unchanged.
ALTER TABLE public.projects DROP CONSTRAINT IF EXISTS projects_price_points_check;
ALTER TABLE public.projects ADD CONSTRAINT projects_price_points_check CHECK(price_points>=0);
ALTER TABLE public.project_versions DROP CONSTRAINT IF EXISTS project_versions_price_points_check;
ALTER TABLE public.project_versions ADD CONSTRAINT project_versions_price_points_check CHECK(price_points>=0);
ALTER TABLE public.purchase_orders DROP CONSTRAINT IF EXISTS purchase_orders_price_points_check;
ALTER TABLE public.purchase_orders ADD CONSTRAINT purchase_orders_price_points_check CHECK(price_points>=0);
ALTER TABLE public.purchase_orders ADD CONSTRAINT purchase_orders_free_price_check CHECK(price_points>0 OR (fee_bps=0 AND fee_points=0 AND seller_points=0 AND status='completed' AND completed_at IS NOT NULL));
