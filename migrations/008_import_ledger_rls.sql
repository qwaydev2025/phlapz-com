GRANT SELECT, INSERT ON data_import_runs TO phlapz_runtime;
GRANT USAGE, SELECT ON SEQUENCE data_import_runs_id_seq TO phlapz_runtime;

ALTER TABLE data_import_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE data_import_runs FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS data_import_runs_bootstrap_read ON data_import_runs;
CREATE POLICY data_import_runs_bootstrap_read ON data_import_runs FOR SELECT
  USING (phlapz_bootstrap_access());
DROP POLICY IF EXISTS data_import_runs_bootstrap_insert ON data_import_runs;
CREATE POLICY data_import_runs_bootstrap_insert ON data_import_runs FOR INSERT
  WITH CHECK (phlapz_bootstrap_access());
