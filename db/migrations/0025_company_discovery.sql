CREATE TABLE IF NOT EXISTS company_shortlist (
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 company_id uuid NOT NULL REFERENCES partner_companies(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,company_id)
);
CREATE INDEX IF NOT EXISTS company_shortlist_recent_idx ON company_shortlist(user_id,created_at);
