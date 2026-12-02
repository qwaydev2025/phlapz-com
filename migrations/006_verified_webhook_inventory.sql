DROP POLICY phlapz_products_read ON phlapz_products;
CREATE POLICY phlapz_products_read ON phlapz_products FOR SELECT
  USING (
    phlapz_bootstrap_access()
    OR phlapz_has_division_access(division)
    OR COALESCE(current_setting('phlapz.verified_webhook', true), 'false') = 'true'
    OR (
      COALESCE(current_setting('phlapz.public_catalog', true), 'false') = 'true'
      AND published = true
    )
  );

DROP POLICY phlapz_products_update ON phlapz_products;
CREATE POLICY phlapz_products_update ON phlapz_products FOR UPDATE
  USING (
    phlapz_bootstrap_access()
    OR phlapz_has_division_access(division, true)
    OR COALESCE(current_setting('phlapz.public_checkout', true), 'false') = 'true'
    OR COALESCE(current_setting('phlapz.verified_webhook', true), 'false') = 'true'
  )
  WITH CHECK (
    phlapz_bootstrap_access()
    OR phlapz_has_division_access(division, true)
    OR COALESCE(current_setting('phlapz.public_checkout', true), 'false') = 'true'
    OR COALESCE(current_setting('phlapz.verified_webhook', true), 'false') = 'true'
  );
