CREATE TABLE phlapz_users (
  id text PRIMARY KEY,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  email text,
  role text NOT NULL CHECK (role IN ('admin', 'member')),
  approved boolean NOT NULL DEFAULT false,
  auth_version integer NOT NULL DEFAULT 0 CHECK (auth_version >= 0),
  division_roles jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(division_roles) = 'object'),
  password_hash text NOT NULL DEFAULT '',
  reset_token_hash text,
  reset_expires_at timestamptz,
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX phlapz_users_email_lower_unique ON phlapz_users (lower(email))
  WHERE email IS NOT NULL;

CREATE TABLE phlapz_products (
  id text PRIMARY KEY,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  division text NOT NULL CHECK (division IN ('private-shop', 'sandwich-shop')),
  category text NOT NULL,
  published boolean NOT NULL DEFAULT true,
  price_cents bigint CHECK (price_cents IS NULL OR price_cents >= 0),
  available_stock integer CHECK (available_stock IS NULL OR available_stock >= 0),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX phlapz_products_division_category_idx ON phlapz_products (division, category, id);
CREATE INDEX phlapz_products_public_catalog_idx ON phlapz_products (division, category)
  WHERE published = true;

CREATE TABLE phlapz_orders (
  id text PRIMARY KEY,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  user_id text,
  division text NOT NULL CHECK (division IN ('private-shop', 'sandwich-shop')),
  customer_email text NOT NULL DEFAULT '',
  amount_cents bigint CHECK (amount_cents IS NULL OR amount_cents >= 0),
  order_status text NOT NULL DEFAULT 'PENDING_CONFIRMATION',
  payment_status text NOT NULL DEFAULT 'PENDING',
  fulfillment_status text NOT NULL DEFAULT 'NOT_STARTED',
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX phlapz_orders_division_created_idx ON phlapz_orders (division, created_at DESC);
CREATE INDEX phlapz_orders_user_created_idx ON phlapz_orders (user_id, created_at DESC);
CREATE INDEX phlapz_orders_customer_email_idx ON phlapz_orders (lower(customer_email));

CREATE TABLE phlapz_order_items (
  order_id text NOT NULL REFERENCES phlapz_orders(id) ON DELETE CASCADE,
  line_number integer NOT NULL CHECK (line_number >= 0),
  product_id text,
  product_name text NOT NULL DEFAULT '',
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price_cents bigint CHECK (unit_price_cents IS NULL OR unit_price_cents >= 0),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  PRIMARY KEY (order_id, line_number)
);

CREATE INDEX phlapz_order_items_product_idx ON phlapz_order_items (product_id)
  WHERE product_id IS NOT NULL;

CREATE TABLE phlapz_enquiries (
  id text PRIMARY KEY,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  division text NOT NULL CHECK (division IN ('services', 'sandwich-shop')),
  email text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'NEW',
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX phlapz_enquiries_division_status_created_idx
  ON phlapz_enquiries (division, status, created_at DESC);

CREATE TABLE phlapz_settings (
  name text PRIMARY KEY CHECK (name IN (
    'retail-settings.json',
    'payment-settings.json',
    'business-settings.json'
  )),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE FUNCTION phlapz_migration_timestamp(value text)
RETURNS timestamptz
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
  IF value IS NULL OR value = '' THEN
    RETURN NULL;
  ELSIF value ~ '^[0-9]{13}$' THEN
    RETURN to_timestamp(value::numeric / 1000);
  ELSIF value ~ '^[0-9]{10}$' THEN
    RETURN to_timestamp(value::numeric);
  END IF;
  RETURN value::timestamptz;
END
$$;

INSERT INTO phlapz_users (
  id, sort_order, email, role, approved, auth_version, division_roles, password_hash,
  reset_token_hash, reset_expires_at, payload, created_at, updated_at
)
SELECT
  value->>'id',
  (entries.ordinality - 1)::integer,
  NULLIF(value->>'email', ''),
  CASE WHEN value->>'role' = 'admin' THEN 'admin' ELSE 'member' END,
  COALESCE((value->>'approved')::boolean, false),
  GREATEST(COALESCE((value->>'authVersion')::integer, 0), 0),
  CASE WHEN jsonb_typeof(value->'divisionRoles') = 'object' THEN value->'divisionRoles' ELSE '{}'::jsonb END,
  COALESCE(value->>'passwordHash', value->>'password', ''),
  NULLIF(value->>'resetTokenHash', ''),
  CASE
    WHEN value->>'resetExpiresAt' ~ '^[0-9]+$'
      THEN to_timestamp((value->>'resetExpiresAt')::numeric / 1000)
    ELSE NULL
  END,
  value,
  COALESCE(phlapz_migration_timestamp(value->>'createdAt'), now()),
  COALESCE(phlapz_migration_timestamp(value->>'updatedAt'), now())
FROM app_documents document
CROSS JOIN LATERAL jsonb_array_elements(document.payload) WITH ORDINALITY AS entries(value, ordinality)
WHERE document.name = 'users.json';

INSERT INTO phlapz_products (
  id, sort_order, division, category, published, price_cents, available_stock, payload, created_at, updated_at
)
SELECT
  value->>'id',
  (entries.ordinality - 1)::integer,
  CASE
    WHEN value->>'category' IN (
      'Signature Sandwiches', 'Loaded Sandwiches', 'Jamaican Patties', 'Combos', 'Drinks'
    ) THEN 'sandwich-shop'
    ELSE 'private-shop'
  END,
  COALESCE(NULLIF(value->>'category', ''), 'Uncategorized'),
  COALESCE((value->>'published')::boolean, true),
  CASE
    WHEN jsonb_typeof(value->'price') = 'number'
      THEN round((value->>'price')::numeric * 100)::bigint
    ELSE NULL
  END,
  CASE
    WHEN jsonb_typeof(value->'stock') = 'number'
      AND (value->>'stock')::numeric BETWEEN 0 AND 2147483647
      AND trunc((value->>'stock')::numeric) = (value->>'stock')::numeric
      THEN (value->>'stock')::integer
    ELSE NULL
  END,
  value,
  COALESCE(phlapz_migration_timestamp(value->>'createdAt'), now()),
  COALESCE(phlapz_migration_timestamp(value->>'updatedAt'), now())
FROM app_documents document
CROSS JOIN LATERAL jsonb_array_elements(document.payload) WITH ORDINALITY AS entries(value, ordinality)
WHERE document.name = 'products.json';

INSERT INTO phlapz_orders (
  id, sort_order, user_id, division, customer_email, amount_cents, order_status,
  payment_status, fulfillment_status, payload, created_at, updated_at
)
SELECT
  value->>'id',
  (entries.ordinality - 1)::integer,
  NULLIF(value->>'userId', ''),
  CASE
    WHEN value->>'division' = 'restaurant' THEN 'sandwich-shop'
    WHEN value->>'division' = 'retail' THEN 'private-shop'
    WHEN value->>'salesChannel' = 'website' THEN 'sandwich-shop'
    ELSE 'private-shop'
  END,
  COALESCE(value->>'customerEmail', ''),
  CASE
    WHEN jsonb_typeof(value->'amount') = 'number'
      THEN round((value->>'amount')::numeric * 100)::bigint
    ELSE NULL
  END,
  COALESCE(value->>'orderStatus', value->>'status', 'PENDING_CONFIRMATION'),
  COALESCE(value->>'paymentStatus', 'PENDING'),
  COALESCE(value->>'fulfillmentStatus', 'NOT_STARTED'),
  value - 'items',
  COALESCE(phlapz_migration_timestamp(value->>'createdAt'), now()),
  COALESCE(phlapz_migration_timestamp(value->>'updatedAt'), now())
FROM app_documents document
CROSS JOIN LATERAL jsonb_array_elements(document.payload) WITH ORDINALITY AS entries(value, ordinality)
WHERE document.name = 'orders.json';

INSERT INTO phlapz_order_items (
  order_id, line_number, product_id, product_name, quantity, unit_price_cents, payload
)
SELECT
  order_value->>'id',
  (item.ordinality - 1)::integer,
  NULLIF(item.value->>'id', ''),
  COALESCE(item.value->>'name', ''),
  GREATEST(COALESCE((item.value->>'quantity')::integer, 1), 1),
  CASE
    WHEN jsonb_typeof(item.value->'price') = 'number'
      THEN round((item.value->>'price')::numeric * 100)::bigint
    ELSE NULL
  END,
  item.value
FROM app_documents document
CROSS JOIN LATERAL jsonb_array_elements(document.payload) AS order_entries(order_value)
CROSS JOIN LATERAL jsonb_array_elements(
  CASE WHEN jsonb_typeof(order_value->'items') = 'array'
    THEN order_value->'items' ELSE '[]'::jsonb END
) WITH ORDINALITY AS item(value, ordinality)
WHERE document.name = 'orders.json';

INSERT INTO phlapz_enquiries (id, sort_order, division, email, status, payload, created_at, updated_at)
SELECT
  value->>'id',
  (entries.ordinality - 1)::integer,
  'services',
  COALESCE(value->>'email', ''),
  COALESCE(value->>'status', 'NEW'),
  value,
  COALESCE(phlapz_migration_timestamp(value->>'createdAt'), now()),
  COALESCE(phlapz_migration_timestamp(value->>'updatedAt'), now())
FROM app_documents document
CROSS JOIN LATERAL jsonb_array_elements(document.payload) WITH ORDINALITY AS entries(value, ordinality)
WHERE document.name = 'services-requests.json';

INSERT INTO phlapz_enquiries (id, sort_order, division, email, status, payload, created_at, updated_at)
SELECT
  value->>'id',
  (entries.ordinality - 1)::integer,
  'sandwich-shop',
  COALESCE(value->>'email', ''),
  COALESCE(value->>'status', 'NEW'),
  value,
  COALESCE(phlapz_migration_timestamp(value->>'createdAt'), now()),
  COALESCE(phlapz_migration_timestamp(value->>'updatedAt'), now())
FROM app_documents document
CROSS JOIN LATERAL jsonb_array_elements(document.payload) WITH ORDINALITY AS entries(value, ordinality)
WHERE document.name = 'catering-requests.json';

INSERT INTO phlapz_settings (name, payload)
SELECT name, payload
FROM app_documents
WHERE name IN ('retail-settings.json', 'payment-settings.json', 'business-settings.json');

DROP FUNCTION phlapz_migration_timestamp(text);

DO $$
BEGIN
  CREATE ROLE phlapz_runtime NOLOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_roles
    WHERE rolname = 'phlapz_runtime' AND (rolsuper OR rolbypassrls)
  ) THEN
    RAISE EXCEPTION 'phlapz_runtime must not be a superuser or bypass row-level security';
  END IF;
END
$$;

ALTER ROLE phlapz_runtime NOLOGIN NOINHERIT;
GRANT phlapz_runtime TO CURRENT_USER;
GRANT USAGE ON SCHEMA public TO phlapz_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON phlapz_users, phlapz_products, phlapz_orders, phlapz_order_items, phlapz_enquiries, phlapz_settings
  TO phlapz_runtime;
GRANT SELECT, INSERT ON data_import_runs TO phlapz_runtime;
GRANT USAGE, SELECT ON SEQUENCE data_import_runs_id_seq TO phlapz_runtime;

CREATE FUNCTION phlapz_has_division_access(required_division text, admin_only boolean DEFAULT false)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT
    COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true'
    OR CASE required_division
      WHEN 'private-shop' THEN
        CASE WHEN admin_only
          THEN current_setting('phlapz.division_roles', true)::jsonb->>'retail' = 'admin'
          ELSE current_setting('phlapz.division_roles', true)::jsonb->>'retail' IN ('admin', 'staff')
        END
      WHEN 'services' THEN
        CASE WHEN admin_only
          THEN current_setting('phlapz.division_roles', true)::jsonb->>'services' = 'admin'
          ELSE current_setting('phlapz.division_roles', true)::jsonb->>'services' IN ('admin', 'staff')
        END
      WHEN 'sandwich-shop' THEN
        CASE WHEN admin_only
          THEN current_setting('phlapz.division_roles', true)::jsonb->>'restaurant' = 'admin'
          ELSE current_setting('phlapz.division_roles', true)::jsonb->>'restaurant' IN ('admin', 'staff')
        END
      ELSE false
    END
$$;

CREATE FUNCTION phlapz_bootstrap_access()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(current_setting('phlapz.bootstrap', true), 'false') = 'true'
$$;

ALTER TABLE data_import_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE data_import_runs FORCE ROW LEVEL SECURITY;
CREATE POLICY data_import_runs_bootstrap_read ON data_import_runs FOR SELECT
  USING (phlapz_bootstrap_access());
CREATE POLICY data_import_runs_bootstrap_insert ON data_import_runs FOR INSERT
  WITH CHECK (phlapz_bootstrap_access());

ALTER TABLE phlapz_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE phlapz_users FORCE ROW LEVEL SECURITY;
CREATE POLICY phlapz_users_read ON phlapz_users FOR SELECT
  USING (
    phlapz_bootstrap_access()
    OR COALESCE(current_setting('phlapz.auth_flow', true), 'false') = 'true'
    OR COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true'
    OR id = NULLIF(current_setting('phlapz.user_id', true), '')
  );
CREATE POLICY phlapz_users_insert ON phlapz_users FOR INSERT
  WITH CHECK (
    phlapz_bootstrap_access()
    OR COALESCE(current_setting('phlapz.auth_flow', true), 'false') = 'true'
    OR COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true'
  );
CREATE POLICY phlapz_users_update ON phlapz_users FOR UPDATE
  USING (
    phlapz_bootstrap_access()
    OR COALESCE(current_setting('phlapz.auth_flow', true), 'false') = 'true'
    OR COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true'
    OR id = NULLIF(current_setting('phlapz.user_id', true), '')
  )
  WITH CHECK (
    phlapz_bootstrap_access()
    OR COALESCE(current_setting('phlapz.auth_flow', true), 'false') = 'true'
    OR COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true'
    OR id = NULLIF(current_setting('phlapz.user_id', true), '')
  );
CREATE POLICY phlapz_users_delete ON phlapz_users FOR DELETE
  USING (
    phlapz_bootstrap_access()
    OR COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true'
  );

ALTER TABLE phlapz_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE phlapz_products FORCE ROW LEVEL SECURITY;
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
CREATE POLICY phlapz_products_insert ON phlapz_products FOR INSERT
  WITH CHECK (
    phlapz_bootstrap_access()
    OR phlapz_has_division_access(division, true)
  );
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
CREATE POLICY phlapz_products_delete ON phlapz_products FOR DELETE
  USING (
    phlapz_bootstrap_access()
    OR phlapz_has_division_access(division, true)
  );

ALTER TABLE phlapz_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE phlapz_orders FORCE ROW LEVEL SECURITY;
CREATE POLICY phlapz_orders_read ON phlapz_orders FOR SELECT
  USING (
    phlapz_bootstrap_access()
    OR COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true'
    OR user_id = NULLIF(current_setting('phlapz.user_id', true), '')
    OR phlapz_has_division_access(division)
    OR (
      COALESCE(current_setting('phlapz.public_checkout', true), 'false') = 'true'
      AND lower(customer_email) = lower(COALESCE(current_setting('phlapz.customer_email', true), ''))
    )
    OR COALESCE(current_setting('phlapz.verified_webhook', true), 'false') = 'true'
  );
CREATE POLICY phlapz_orders_insert ON phlapz_orders FOR INSERT
  WITH CHECK (
    phlapz_bootstrap_access()
    OR COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true'
    OR COALESCE(current_setting('phlapz.public_checkout', true), 'false') = 'true'
  );
CREATE POLICY phlapz_orders_update ON phlapz_orders FOR UPDATE
  USING (
    phlapz_bootstrap_access()
    OR COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true'
    OR user_id = NULLIF(current_setting('phlapz.user_id', true), '')
    OR phlapz_has_division_access(division)
    OR COALESCE(current_setting('phlapz.verified_webhook', true), 'false') = 'true'
  )
  WITH CHECK (
    phlapz_bootstrap_access()
    OR COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true'
    OR user_id = NULLIF(current_setting('phlapz.user_id', true), '')
    OR phlapz_has_division_access(division)
    OR COALESCE(current_setting('phlapz.verified_webhook', true), 'false') = 'true'
  );
CREATE POLICY phlapz_orders_delete ON phlapz_orders FOR DELETE
  USING (
    phlapz_bootstrap_access()
    OR COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true'
  );

ALTER TABLE phlapz_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE phlapz_order_items FORCE ROW LEVEL SECURITY;
CREATE POLICY phlapz_order_items_read ON phlapz_order_items FOR SELECT
  USING (
    phlapz_bootstrap_access()
    OR EXISTS (SELECT 1 FROM phlapz_orders parent WHERE parent.id = order_id)
  );
CREATE POLICY phlapz_order_items_insert ON phlapz_order_items FOR INSERT
  WITH CHECK (
    phlapz_bootstrap_access()
    OR EXISTS (
      SELECT 1 FROM phlapz_orders parent
      WHERE parent.id = order_id
        AND (
          COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true'
          OR parent.user_id = NULLIF(current_setting('phlapz.user_id', true), '')
          OR phlapz_has_division_access(parent.division)
          OR COALESCE(current_setting('phlapz.public_checkout', true), 'false') = 'true'
        )
    )
  );
CREATE POLICY phlapz_order_items_delete ON phlapz_order_items FOR DELETE
  USING (
    phlapz_bootstrap_access()
    OR EXISTS (SELECT 1 FROM phlapz_orders parent WHERE parent.id = order_id)
  );

ALTER TABLE phlapz_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE phlapz_enquiries FORCE ROW LEVEL SECURITY;
CREATE POLICY phlapz_enquiries_read ON phlapz_enquiries FOR SELECT
  USING (
    phlapz_bootstrap_access()
    OR phlapz_has_division_access(division)
  );
CREATE POLICY phlapz_enquiries_insert ON phlapz_enquiries FOR INSERT
  WITH CHECK (
    phlapz_bootstrap_access()
    OR phlapz_has_division_access(division)
    OR current_setting('phlapz.public_submission_division', true) = division
  );
CREATE POLICY phlapz_enquiries_update ON phlapz_enquiries FOR UPDATE
  USING (
    phlapz_bootstrap_access()
    OR phlapz_has_division_access(division)
  )
  WITH CHECK (
    phlapz_bootstrap_access()
    OR phlapz_has_division_access(division)
  );
CREATE POLICY phlapz_enquiries_delete ON phlapz_enquiries FOR DELETE
  USING (
    phlapz_bootstrap_access()
    OR phlapz_has_division_access(division, true)
  );

ALTER TABLE phlapz_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE phlapz_settings FORCE ROW LEVEL SECURITY;
CREATE POLICY phlapz_settings_read ON phlapz_settings FOR SELECT
  USING (
    phlapz_bootstrap_access()
    OR COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true'
    OR COALESCE(current_setting('phlapz.settings_access', true), '[]')::jsonb ? name
  );
CREATE POLICY phlapz_settings_insert ON phlapz_settings FOR INSERT
  WITH CHECK (
    phlapz_bootstrap_access()
    OR COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true'
  );
CREATE POLICY phlapz_settings_update ON phlapz_settings FOR UPDATE
  USING (
    phlapz_bootstrap_access()
    OR COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true'
  )
  WITH CHECK (
    phlapz_bootstrap_access()
    OR COALESCE(current_setting('phlapz.global_admin', true), 'false') = 'true'
  );

