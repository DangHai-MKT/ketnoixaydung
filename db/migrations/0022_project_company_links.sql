-- Index only; company references remain inside protected version snapshots.
CREATE INDEX IF NOT EXISTS project_private_data_company_links_idx
ON public.project_private_data USING gin ((private_data->'participants') jsonb_path_ops);
