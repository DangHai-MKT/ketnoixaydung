CREATE UNIQUE INDEX IF NOT EXISTS project_versions_id_project_id_uq ON project_versions(id,project_id);
CREATE TABLE IF NOT EXISTS project_progress (
 id uuid PRIMARY KEY, project_id uuid NOT NULL REFERENCES projects(id), version_id uuid NOT NULL,
 based_on_id uuid REFERENCES project_progress(id), seller_id uuid NOT NULL REFERENCES users(id),
 stage text NOT NULL CHECK(length(stage) BETWEEN 1 AND 80), work text NOT NULL DEFAULT '' CHECK(length(work)<=1200),
 next_step text NOT NULL DEFAULT '' CHECK(length(next_step)<=240), next_date text NOT NULL DEFAULT '' CHECK(length(next_date)<=10),
 status text NOT NULL CHECK(status IN ('pending','approved','rejected','confirmed')),
 photos jsonb NOT NULL DEFAULT '[]' CHECK(jsonb_typeof(photos)='array' AND jsonb_array_length(photos)<=3),
 submitted_at timestamptz NOT NULL DEFAULT now(), approved_at timestamptz, reviewed_by uuid REFERENCES users(id),
 reason text NOT NULL DEFAULT '', command_hash text NOT NULL,
 FOREIGN KEY(version_id,project_id) REFERENCES project_versions(id,project_id),
 CHECK((status IN ('approved','confirmed'))=(approved_at IS NOT NULL)),
 CHECK(status<>'confirmed' OR (work='' AND next_step='' AND next_date='' AND photos='[]'::jsonb))
);
CREATE UNIQUE INDEX IF NOT EXISTS project_progress_one_pending ON project_progress(project_id) WHERE status='pending';
CREATE INDEX IF NOT EXISTS project_progress_public_idx ON project_progress(project_id,version_id,approved_at DESC) WHERE status IN ('approved','confirmed');
CREATE INDEX IF NOT EXISTS project_progress_queue_idx ON project_progress(submitted_at,id) WHERE status='pending';
CREATE INDEX IF NOT EXISTS project_progress_confirmation_idx ON project_progress(version_id,based_on_id,approved_at DESC) WHERE status='confirmed';
CREATE TABLE IF NOT EXISTS project_progress_reminders (key text PRIMARY KEY,created_at timestamptz NOT NULL DEFAULT now());
