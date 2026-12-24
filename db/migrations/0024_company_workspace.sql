CREATE TABLE IF NOT EXISTS company_claims (
 id uuid PRIMARY KEY, company_id uuid NOT NULL REFERENCES partner_companies(id), user_id uuid NOT NULL REFERENCES users(id),
 position text NOT NULL,phone text NOT NULL,evidence text NOT NULL,asset_ids jsonb NOT NULL DEFAULT '[]',
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),reason text,
 reviewer_id uuid REFERENCES users(id),reviewed_at timestamptz,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS company_claims_pending_uq ON company_claims(company_id,user_id) WHERE status='pending';
CREATE INDEX IF NOT EXISTS company_claims_queue_idx ON company_claims(status,created_at);
CREATE TABLE IF NOT EXISTS company_owners (
 company_id uuid PRIMARY KEY REFERENCES partner_companies(id),user_id uuid NOT NULL REFERENCES users(id),
 claim_id uuid NOT NULL UNIQUE REFERENCES company_claims(id),granted_by uuid NOT NULL REFERENCES users(id),created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS company_owners_user_idx ON company_owners(user_id);
CREATE TABLE IF NOT EXISTS company_profile_updates (
 id uuid PRIMARY KEY,company_id uuid NOT NULL REFERENCES partner_companies(id),user_id uuid NOT NULL REFERENCES users(id),
 base_version text NOT NULL,data jsonb NOT NULL,status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 reason text,reviewer_id uuid REFERENCES users(id),reviewed_at timestamptz,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS company_profile_updates_pending_uq ON company_profile_updates(company_id) WHERE status='pending';
CREATE INDEX IF NOT EXISTS company_profile_updates_queue_idx ON company_profile_updates(status,created_at);
CREATE TABLE IF NOT EXISTS company_assets (
 id uuid PRIMARY KEY,company_id uuid NOT NULL REFERENCES partner_companies(id),user_id uuid NOT NULL REFERENCES users(id),
 purpose text NOT NULL CHECK(purpose IN ('claim','profile')),name text NOT NULL,storage_key text NOT NULL UNIQUE,
 mime_type text NOT NULL CHECK(mime_type IN ('image/png','application/pdf')),size_bytes bigint NOT NULL,checksum_sha256 text NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS company_assets_owner_idx ON company_assets(user_id,created_at);
CREATE TABLE IF NOT EXISTS company_inquiries (
 id uuid PRIMARY KEY,company_id uuid NOT NULL REFERENCES partner_companies(id),user_id uuid NOT NULL REFERENCES users(id),
 title text NOT NULL,province text NOT NULL,timing text NOT NULL,budget text NOT NULL DEFAULT '',phone text NOT NULL DEFAULT '',
 scope text NOT NULL,closed_at timestamptz,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS company_inquiries_company_idx ON company_inquiries(company_id,created_at);
CREATE INDEX IF NOT EXISTS company_inquiries_sender_idx ON company_inquiries(user_id,created_at);
CREATE TABLE IF NOT EXISTS company_inquiry_messages (
 id uuid PRIMARY KEY,inquiry_id uuid NOT NULL REFERENCES company_inquiries(id),user_id uuid NOT NULL REFERENCES users(id),
 body text NOT NULL CHECK(length(btrim(body)) BETWEEN 1 AND 3000),created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS company_inquiry_messages_thread_idx ON company_inquiry_messages(inquiry_id,created_at,id);
