DROP POLICY phlapz_settings_read ON phlapz_settings;
CREATE POLICY phlapz_settings_read ON phlapz_settings FOR SELECT
  USING (
    phlapz_bootstrap_access()
    OR COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true'
    OR COALESCE(current_setting('phlapz.settings_access', true), '[]')::jsonb ? name
  );
