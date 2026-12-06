# PostgreSQL runtime and migration

The application requires PostgreSQL in production. Versioned migrations create normalized per-entity tables and the runtime maps those rows to the existing route object shapes. Individual rows retain a JSONB `payload` for compatibility; accounts, products, orders, order items, enquiries, and settings are no longer stored as shared collection documents. Order payment and financial fields are stored separately from operational order data.

## Database access model

- Every API request runs in a PostgreSQL transaction, sets a non-login `phlapz_runtime` role, and installs transaction-local identity and division-role settings from the current database user record.
- Row-level security is forced on users, products, orders, order items, enquiries, settings, and order financial records.
- Global admins can access all divisions. Division staff can access their assigned operational data. Division admins can manage their division and see its financial records. Staff cannot read the separate `phlapz_order_financial` table. Customers are scoped to their own user/order records.
- Stripe webhook access is elevated only after the request signature is verified. Public catalog, checkout insertion, and enquiry creation use distinct limited RLS contexts.
- Production uses separate credentials: `DATABASE_URL` is a private, non-superuser runtime login; `DATABASE_MIGRATION_URL` is a distinct privileged migration login with schema and role-management authority. Migrations grant the runtime login membership in `phlapz_runtime`; the migration pool is closed after startup migrations. Do not run the public app with a PostgreSQL superuser.
- Existing application routes still use their historical object fields through the repository adapter. JSONB payloads remain on individual rows, so this is not yet a fully typed relational model for every domain field.

## Import and preservation

`npm run db:import-json` applies migrations and performs a dry run that prints only record counts. It does not import data unless `--apply` is passed. The import is one transaction, preserves entity IDs and supported timestamps/order, refuses a non-empty normalized store, and does not change or delete source JSON files.

Before any real migration:

1. Provision a private PostgreSQL instance and a separate empty test database. Never put customer information in staging.
2. Take and verify an access-controlled backup of the complete source `DATA_DIR`. Keep the original JSON files unchanged.
3. Configure `DATABASE_URL`, `DATABASE_MIGRATION_URL`, and their SSL requirements securely in the hosting provider; do not put credentials in the repository or chat. The runtime login needs only database connection access and membership in the runtime role; the migration credential is used only for schema changes and role grants.
4. Run `npm run db:import-json`, retain the count report, and reconcile each source collection.
5. In a private maintenance window, run `npm run db:import-json -- --apply`. Verify user/product/order/enquiry/settings counts, relationship/item counts, IDs, timestamps, product inventory and order totals.
6. Confirm the application can authenticate and read each division with least-privilege test accounts. Keep payments and food ordering disabled.
7. Retain the source backup read-only through the rollback window. Do not remove JSON data until reconciliation is signed off.

The actual business JSON files have not been previewed or imported by the local synthetic tests. No production database has been provisioned or connected.

## Backups and recovery

- Configure provider-managed automated backups and point-in-time recovery before public launch.
- Export custom-format dumps from a secured operator shell to a protected path. Restore only into a new isolated recovery database; never overwrite the source during a restore drill.
- Validate the restored schema, migration ledger, entity counts, order-item relationships, financial records, and representative sign-in with synthetic accounts before cutover.
- The local integration test runs `pg_dump` and `pg_restore` against a separate temporary database and verifies normalized entity counts. This validates the local test instance only; it does not configure or verify a hosted backup policy.

## Test commands

```sh
npm run db:pg:start
npm run db:pg:migrate
npm test
npm run test:postgres
npm run db:pg:stop
```

The local PostgreSQL test uses synthetic fixtures and a dedicated database whose name contains `test`; it refuses remote databases unless explicitly allowed. It verifies source preservation, normalized counts and relationships, RLS behavior for global admins/division admins/staff, staff financial-data denial, concurrent writes, app restart/session persistence, backend reconnection, failed-migration rollback, and a backup restored into a separate temporary database. It cleans only known test rows and the temporary restore database. Do not point it at customer or production data.

## Remaining production work

- Provision and validate the private production database and a dedicated least-privilege credential.
- Preview/import the actual JSON source from a verified backup and reconcile its contents; local tests use synthetic fixtures only.
- Configure and run hosted backup/restore drills and document operator access.
- Move sessions and rate limits to shared production-safe services before horizontal scaling.
- Complete deployment, domain, accessibility/mobile browser, payment/email, legal-policy, and launch checks. Keep `STRIPE_CHECKOUT_ENABLED=false` and `FOOD_ORDERING_ENABLED=false`.
