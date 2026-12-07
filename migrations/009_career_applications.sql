CREATE TABLE phlapz_career_applications (
  id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  interest text NOT NULL,
  resume bytea NOT NULL,
  cover_letter bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, DELETE ON phlapz_career_applications TO phlapz_runtime;
ALTER TABLE phlapz_career_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE phlapz_career_applications FORCE ROW LEVEL SECURITY;

CREATE POLICY career_insert ON phlapz_career_applications FOR INSERT WITH CHECK (true);
CREATE POLICY career_read ON phlapz_career_applications FOR SELECT
  USING (phlapz_bootstrap_access() OR COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true');
CREATE POLICY career_delete ON phlapz_career_applications FOR DELETE
  USING (phlapz_bootstrap_access());
