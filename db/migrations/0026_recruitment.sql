CREATE TABLE IF NOT EXISTS recruitment_jobs (
 id uuid PRIMARY KEY, company_id uuid NOT NULL REFERENCES partner_companies(id), owner_id uuid NOT NULL REFERENCES users(id),
 slug varchar(180) NOT NULL UNIQUE, title varchar(140) NOT NULL, trade varchar(30) NOT NULL,
 province text NOT NULL, address text NOT NULL, quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 1000),
 employment_type text NOT NULL CHECK(employment_type IN ('FULL_TIME','PART_TIME','CONTRACTOR','INTERN')),
 salary_min integer, salary_max integer,
 description text NOT NULL, requirements text NOT NULL, benefits text NOT NULL,
 contact_name text NOT NULL, phone text NOT NULL, email text NOT NULL DEFAULT '', zalo text NOT NULL DEFAULT '',
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','published','rejected','closed')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0), reason text, reviewer_id uuid REFERENCES users(id),
 reviewed_at timestamptz, published_at timestamptz, expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK((salary_min IS NULL AND salary_max IS NULL) OR (salary_min IS NOT NULL AND salary_max IS NOT NULL AND salary_min>0 AND salary_max>=salary_min AND salary_max<=1000000000)),
 CHECK(trade IN ('engineer','supervisor','manager','design','mep','worker','labor','other'))
);
CREATE INDEX IF NOT EXISTS recruitment_jobs_public_idx ON recruitment_jobs(status,expires_at,published_at DESC,id);
CREATE INDEX IF NOT EXISTS recruitment_jobs_owner_idx ON recruitment_jobs(owner_id,created_at DESC);
CREATE INDEX IF NOT EXISTS recruitment_jobs_company_idx ON recruitment_jobs(company_id,status,expires_at);
