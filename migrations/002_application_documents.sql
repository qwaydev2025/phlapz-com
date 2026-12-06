CREATE TABLE app_documents (
  name text PRIMARY KEY CHECK (name IN (
    'users.json',
    'products.json',
    'orders.json',
    'services-requests.json',
    'retail-settings.json',
    'catering-requests.json',
    'payment-settings.json',
    'business-settings.json'
  )),
  payload jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE data_import_runs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source text NOT NULL UNIQUE,
  imported_at timestamptz NOT NULL DEFAULT now(),
  document_counts jsonb NOT NULL
);
