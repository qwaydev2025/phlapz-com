CREATE TABLE phlapz_order_financial (
  order_id text PRIMARY KEY REFERENCES phlapz_orders(id) ON DELETE CASCADE,
  amount_cents bigint CHECK (amount_cents IS NULL OR amount_cents >= 0),
  payment_status text NOT NULL DEFAULT 'PENDING',
  payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE phlapz_orders DISABLE ROW LEVEL SECURITY;

INSERT INTO phlapz_order_financial (order_id, amount_cents, payment_status, payload)
SELECT
  id,
  amount_cents,
  payment_status,
  COALESCE(
    (SELECT jsonb_object_agg(entry.key, entry.value)
     FROM jsonb_each(payload) AS entry(key, value)
     WHERE entry.key = ANY(ARRAY[
       'amount', 'subtotal', 'shipping', 'tax', 'taxRate', 'taxJurisdiction',
       'paymentMethod', 'paymentMethodId', 'paymentMethodName', 'paymentInstructions',
       'paymentStatus', 'stripeSessionId', 'stripePaymentIntent', 'refundId',
       'refundStatus', 'refundAmount', 'paymentFailure', 'processedStripeEventIds'
     ])),
    '{}'::jsonb
  )
FROM phlapz_orders
ON CONFLICT (order_id) DO NOTHING;

UPDATE phlapz_orders
SET payload = payload - ARRAY[
  'amount', 'subtotal', 'shipping', 'tax', 'taxRate', 'taxJurisdiction',
  'paymentMethod', 'paymentMethodId', 'paymentMethodName', 'paymentInstructions',
  'paymentStatus', 'stripeSessionId', 'stripePaymentIntent', 'refundId',
  'refundStatus', 'refundAmount', 'paymentFailure', 'processedStripeEventIds'
]::text[];

ALTER TABLE phlapz_orders DROP COLUMN IF EXISTS amount_cents;
ALTER TABLE phlapz_orders DROP COLUMN IF EXISTS payment_status;
ALTER TABLE phlapz_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE phlapz_orders FORCE ROW LEVEL SECURITY;

ALTER TABLE phlapz_order_financial ENABLE ROW LEVEL SECURITY;
ALTER TABLE phlapz_order_financial FORCE ROW LEVEL SECURITY;

CREATE POLICY phlapz_order_financial_read ON phlapz_order_financial FOR SELECT
  USING (
    phlapz_bootstrap_access()
    OR COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true'
    OR COALESCE(current_setting('phlapz.verified_webhook', true), 'false') = 'true'
    OR EXISTS (
      SELECT 1 FROM phlapz_orders parent
      WHERE parent.id = order_id
        AND (
          parent.user_id = NULLIF(current_setting('phlapz.user_id', true), '')
          OR phlapz_has_division_access(parent.division, true)
        )
    )
  );
CREATE POLICY phlapz_order_financial_insert ON phlapz_order_financial FOR INSERT
  WITH CHECK (
    phlapz_bootstrap_access()
    OR COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true'
    OR COALESCE(current_setting('phlapz.public_checkout', true), 'false') = 'true'
    OR COALESCE(current_setting('phlapz.verified_webhook', true), 'false') = 'true'
  );
CREATE POLICY phlapz_order_financial_update ON phlapz_order_financial FOR UPDATE
  USING (
    phlapz_bootstrap_access()
    OR COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true'
    OR COALESCE(current_setting('phlapz.verified_webhook', true), 'false') = 'true'
    OR EXISTS (
      SELECT 1 FROM phlapz_orders parent
      WHERE parent.id = order_id
        AND phlapz_has_division_access(parent.division, true)
    )
  )
  WITH CHECK (
    phlapz_bootstrap_access()
    OR COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true'
    OR COALESCE(current_setting('phlapz.verified_webhook', true), 'false') = 'true'
    OR EXISTS (
      SELECT 1 FROM phlapz_orders parent
      WHERE parent.id = order_id
        AND phlapz_has_division_access(parent.division, true)
    )
  );
CREATE POLICY phlapz_order_financial_delete ON phlapz_order_financial FOR DELETE
  USING (
    phlapz_bootstrap_access()
    OR COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true'
    OR COALESCE(current_setting('phlapz.verified_webhook', true), 'false') = 'true'
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON phlapz_order_financial TO phlapz_runtime;
