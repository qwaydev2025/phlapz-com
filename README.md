# Phlapz.com

Legal entity details for Phlapz.com must be verified before public launch.

## Deploy to Render

### Launch status: not ready to accept public orders

The site can be deployed for review, but it is **not ready for a public business launch**. Runtime records now use per-entity PostgreSQL tables with row-level security (RLS); order line items and financial records are separately stored, and division access is applied inside each request transaction. The local synthetic PostgreSQL suite passes, including direct RLS and financial-data isolation checks. No hosted production database has been provisioned, no real business JSON has been imported, and no provider backup schedule or public-domain deployment has been verified. Sessions and rate limits remain file/process-local. Keep customer checkout, food ordering, and staff access disabled until the production database, least-privilege credentials, source reconciliation, and backup/restore runbook have been configured and tested.

Stripe Checkout now requires both valid Stripe credentials and `STRIPE_CHECKOUT_ENABLED=true`. Keep it `false` in production until payment testing and launch are explicitly approved. The Render Blueprint and `.env.example` default it to `false`; credentials alone will not enable checkout. Keep `FOOD_ORDERING_ENABLED=false` as well. Stripe webhooks remain available when configured so existing transactions can still be reconciled.

PostgreSQL is required in production. The app applies versioned SQL migrations at startup and reads/writes per-user, product, order, order-item, financial, enquiry, and settings rows. A JSON `payload` remains on entity rows to preserve existing route shapes; it is not a shared whole-collection document store. Order financial fields are stored in `phlapz_order_financial`, whose RLS policy allows global admins, the relevant division admins, and verified Stripe webhooks—not division staff. Settings rows are restricted to global admins or route-specific public access. Request roles are reloaded from PostgreSQL, then set as transaction-local RLS context. Production requires separate `DATABASE_URL` (a non-superuser runtime login) and `DATABASE_MIGRATION_URL` (a distinct privileged migration login); the migration pool is closed after migrations and the runtime app must not use a superuser account. Use `npm run db:migrate` to apply migrations without importing records.

The JSON importer is dry-run by default and prints counts only. Back up the source first, configure `DATABASE_URL` to a private database, then run `npm run db:import-json -- --apply` against that database. It refuses to overwrite or merge into a non-empty normalized store and leaves every source JSON file unchanged. Production startup fails if the database is unavailable or the required data has not been imported. Never point a staging database at production customer data; use synthetic or masked fixtures for staging tests.

0. Push this repository to GitHub.
1. In Render, select **New** then **Blueprint**, connect the GitHub repository, and approve `render.yaml`.
2. Configure the `www.phlapz.com` DNS record at your domain provider using the target shown in Render, then verify the domain in the service's **Settings > Custom Domains** section. Render redirects the apex domain to `www` when the `www` domain is added.
3. Set `APP_URL` and `SITE_ORIGIN` to `https://www.phlapz.com` in the Render environment settings.
4. Provision a private PostgreSQL database. Set `DATABASE_URL` to a non-superuser app login and `DATABASE_MIGRATION_URL` to a separate migration credential with permission to apply schema changes and grant the runtime role. Set `DATABASE_SSL` according to the provider's connection requirements. Keep `DATA_DIR` mounted until the import is reconciled and the JSON files have been retained as a rollback source.
5. In a private maintenance window, back up the mounted data disk and the database. Run `npm run db:import-json` first and review document counts; only then run `npm run db:import-json -- --apply`. Verify counts, account sign-in, product/menu records, orders and enquiries before treating the migration as accepted. Do not delete the JSON sources.
6. Keep `STRIPE_CHECKOUT_ENABLED=false` and `FOOD_ORDERING_ENABLED=false`. Do not add live Stripe credentials or enable either flag before the production-readiness blockers above are closed and payment testing is explicitly approved.
7. Configure email only when the production data protections and customer-facing policies are ready. If Stripe is configured for approved test-mode validation, point its webhook to `https://www.phlapz.com/api/stripe/webhook` and use the matching test-mode signing secret.
8. To enable the owner-only AI CEO research panel, set `XAI_API_KEY` and `PHLAPZ_OWNER_USER_ID` in the Render environment settings. Set the owner ID to the verified admin account's internal ID. `XAI_MODEL` defaults to `grok-4.7`.

The Render disk at `/var/data` keeps orders, users, inventory changes, product uploads, retail settings, Services enquiries, and catering enquiries between deploys. The app copies `data/products.json` and `data/orders.json` into an empty data directory only when each source file exists in the deployed bundle. Product data is tracked; private order data is not and must never be added to Git. Transfer any required source orders to the mounted disk only through a controlled, private migration process. User records and operational settings are not tracked or copied from the repository. When provisioning a new empty data disk, set `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` in Render's environment settings. The app creates that first admin with a salted password hash and removes the bootstrap credentials from use; existing user records on a persistent disk are left unchanged. Choose a unique password of at least 12 characters and clear the bootstrap variables after the first successful startup.

## Local development

Copy `.env.example` to `.env`. For JSON-backed local development, leave `DATABASE_URL` empty:

```sh
npm install
npm start
```

For local PostgreSQL, first configure a private database and set `DATABASE_URL`. Then preview the import, review the counts, and apply it:

```sh
npm run db:import-json
npm run db:import-json -- --apply
npm start
```

`npm test` explicitly clears `DATABASE_URL` and uses synthetic temporary JSON fixtures; it does not connect to, or import data into, a configured customer database.

### Local PostgreSQL integration tests

Docker Desktop is required. The test database publishes only on `127.0.0.1:55432`, uses a generated credential stored in the ignored `.env.pgtest`, and persists in a named Docker volume. It is not a production database. Do not copy production customer data into this test database.

```sh
npm run db:pg:start
npm run db:pg:migrate
npm run test:postgres
npm run db:pg:stop
```

The PostgreSQL integration test requires an empty, dedicated database whose name contains `test`. It imports synthetic fixtures, reconciles normalized counts and relationships, checks RLS reads/writes for global admins, division admins and staff, confirms staff cannot query financial rows, and exercises concurrent writes, app/session restart, connection recovery, migration rollback, and (with the local Docker instance) a custom-format backup restored into a separate temporary database. It removes only known synthetic rows and the temporary restore database. Configure `PHLAPZ_TEST_DATABASE_URL` and optionally `PHLAPZ_POSTGRES_CONTAINER` for a different private test instance; remote test databases additionally require `PHLAPZ_ALLOW_REMOTE_TEST_DATABASE=1`. Never run it against a database containing customer data or production records.

## PostgreSQL import and recovery

- `npm run db:import-json` applies versioned files under `migrations/` and prints source counts only; it does not import until passed `--apply`.
- Import is all-or-nothing. It refuses to merge into a database with existing normalized records. Resolve conflicts in a separate verified process; do not clear tables to retry.
- The import leaves source JSON untouched. The database is the runtime source of truth when `DATABASE_URL` is set; the production server refuses to start without it or before the required settings/data have been imported.
- Production `DATABASE_URL` must use a private, non-superuser PostgreSQL login. Migrations create the non-login `phlapz_runtime` role and grant membership to the runtime connection user so request transactions can `SET LOCAL ROLE` and enforce RLS. `DATABASE_MIGRATION_URL` is a separate privileged credential used only to apply schema changes and grant that membership. Do not connect the public app using a PostgreSQL superuser.
- Before import, create an access-controlled backup of the full `DATA_DIR` disk. For PostgreSQL, enable provider-managed automated backups and point-in-time recovery where offered. Periodically export a custom-format dump from a secured operator shell using `pg_dump --format=custom --no-owner --file <protected-path> "$DATABASE_URL"`. Never place dumps in the repository or a public web directory.
- Restore a dump only into a new, isolated recovery database using `pg_restore --no-owner --dbname "$RECOVERY_DATABASE_URL" <protected-path>`. Validate migrations, record counts, order totals, inventory and representative authentication using synthetic accounts before a controlled cutover. Do not overwrite the source database during a recovery test.
- No provider backup schedule or restore drill has been configured or verified yet. Keep the existing JSON and disk backup read-only until reconciliation and a tested rollback window are complete.

## PHLAPZ Sandwich Shop

The parent-brand landing page is at `/`; the Toronto sandwich storefront is at `/Sandwiches` (`/menu` remains an alias). The public `/api/menu` endpoint serves published food products separately from the non-food `/api/shop` catalog endpoint. The divisions share the database and user directory, but entity rows are isolated by RLS and request-scoped division roles. Staff cannot read the separate order financial table; division admins can access only their division's financial records and can update permitted product fields. The global administrator remains cross-division. Product descriptions, ingredients, allergens, stock, price, preparation time, and images remain configurable; do not enter unverified prices or allergen information.

Food ordering is disabled by default. Keep `FOOD_ORDERING_ENABLED=false` until the kitchen is legally and operationally ready, Stripe, email, and tax settings have been verified, and the kitchen's hours and order handling have been confirmed. Guest checkout uses Stripe; the customer receives a thank-you email and the owner receives the order details after Stripe confirms payment. Enable delivery, list the supported cities, select a per-sandwich or per-order fee, and configure Toronto kitchen hours in the admin settings. To offer 24-hour service, enter `00:00` to `24:00` for each day. Delivery is ASAP during posted hours; pickup remains available if enabled and requires a requested time. `STORE_TAX_JURISDICTION` selects the configured tax jurisdiction for pickup orders (default `CA-ON`); delivery taxes use the configured address jurisdiction. Matching tax rates must be configured in admin settings.

The website's availability is independent of kitchen operations. Food ordering and delivery start disabled. Delivery has no default service areas or fee; an administrator must enter confirmed cities and an explicit fee (including an intentional zero) before delivery can be enabled. Admins configure kitchen hours, temporary closure, order acceptance, pickup notice, delivery areas, and delivery fee in **Settings**; delivery is rejected outside the posted hours or configured cities. Marketplace channels are not connected, and no marketplace orders or menu data are synchronized by this application.

Legacy auto-seeded sandwich listings are excluded from the public menu and remain stored for administrator review; create new listings only with verified recipes, allergens, images, prices, and stock. Unpriced or unstocked products cannot be ordered. Catering is an email inquiry only; POS integration, catering order management, multi-location operations, and a dedicated restaurant contact form are not implemented.

In JSON-backed mode, if `data/users.json` does not exist, the server creates an empty user store unless `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` are configured. In PostgreSQL mode, startup preserves users already in the database and does not replace them when a local `users.json` file is absent. If the PostgreSQL user collection is empty while a local file contains accounts, startup stops and requires import/reconciliation. Existing local files are preserved.

## Security notes

- On startup, legacy plaintext user passwords are converted to salted `scrypt` hashes without changing account IDs or passwords. New signups and password resets also store only hashes.
- Password reset links are one-time tokens, expire after 30 minutes, and are emailed only when SMTP is configured. Configure SMTP before offering account recovery. A successful reset invalidates existing user sessions.
- Sign-in failures are rate-limited by client IP to reduce password-guessing attempts; this is an in-process limit and should be supplemented by edge-level protection if traffic scales.
- PostgreSQL contains the application data after import, while sessions remain on disk under `DATA_DIR/sessions` so they survive app restarts on Render's persistent disk. Use a private, random `SESSION_SECRET` of at least 32 characters in production; Render generates one for a Blueprint deployment.
- Orders keep order approval, payment, and fulfillment in separate fields. Every new order starts `PENDING_CONFIRMATION`; Stripe webhooks can set payment to `PAID`, but only an authenticated owner can confirm or reject it. Manual payment methods and instructions are configured in the admin **Settings** panel. Manual payments remain `AWAITING_PAYMENT` until the owner verifies them. Unpaid orders cannot be fulfilled; the owner must explicitly choose the unpaid-confirmation exception to approve one.
- Checkout totals are calculated from server-side catalog prices and customization prices. Food delivery adds the configured fee per sandwich or per order and calculates tax on merchandise plus delivery; the customer pays the full amount in Stripe. Retail checkout uses the customer's Canadian address; food pickup uses `STORE_TAX_JURISDICTION`. The owner configures exact jurisdiction rates (for example `CA-ON | 0.13`, fractional form) in **Settings**; checkout refuses jurisdictions without an explicit configured rate. Configure accurate rates before accepting orders; this implementation is not tax advice or a tax-service integration.
- Signed Stripe Checkout and refund webhooks are verified and deduplicated. Stripe-paid rejected orders can be refunded through the owner dashboard; a refund is shown as complete only after Stripe confirms success. Manual refunds are performed outside the site and must be explicitly confirmed by the owner in the dashboard.
- PostgreSQL API requests use transactions, a database advisory lock for writes, and transaction-local RLS identity/role settings. Repositories map normalized rows back to current route shapes; the per-row JSON payload is retained for compatibility, so this is not yet a complete typed relational domain model. Email delivery outcomes are saved per order and failed messages can be retried from the dashboard.
- Keep `.env` out of Git and store production secrets in Render's Environment settings. Credential-shaped values were previously present in a tracked environment template; treat any real values as exposed, revoke/rotate them with their providers, and assess repository history/access. Do not copy old values into new deployments.
- User records, including password hashes, are intentionally excluded from Git. Removing the file from the current Git index does not erase it from prior commits; if repository history was shared, restrict access and assess password resets/history cleanup separately.
- The Git history includes commits containing `data/users.json` password hashes. Treat those hashes as exposed: rotate passwords for accounts represented in that history, and assess repository access/history replacement separately. The history check did not find committed `.env`, `.env.local`, or `.env.production` files; this is not proof that no secret was ever shared elsewhere.
- HTTP APIs use security headers, same-origin checks for browser mutations, authenticated member catalog access, and per-process rate limits. Rate limits remain local to each process and must be moved to shared storage before scaling horizontally.
- Global administrators can assign `admin` or `staff` access for `private-shop`, `services`, and `sandwich-shop` from **Admin > Members**. Division staff can view their division's enquiries and orders and update permitted operational statuses; only division administrators can edit product price, stock, and publish status or read division financial records. Division roles do not grant access to global administrator APIs.
- Keep the original JSON files and a protected full-disk backup until post-import reconciliation is signed off. Configure provider-managed PostgreSQL backups and test restores into an isolated database before production cutover; no automated PostgreSQL backup/restore job has been validated by this project yet.
- Stripe Checkout and manual orders reserve stock, and cancelled/rejected orders release reservations. Stripe payment failures/expiry release stock; webhook payment success does not approve the order. The owner dashboard records approval, manual payment verification, fulfillment progress, notes, refund outcomes, and email delivery history separately.

The catalog includes an unpublished snowblower draft with no price, stock, or photo. It is hidden from shoppers and rejected by checkout until an admin adds verified details, a photo, a price, and a quantity. Purchase cost is not stored in the public product listing.

## PHLAPZ divisions and launch readiness

The parent-brand directory is `/`. Division pages are `/private-shop`, `/services`, and `/Sandwiches`; the shop pages retain links back to the parent brand and other divisions. Public contact details, service coverage, street addresses, and operating hours remain placeholders until verified.

The public `/careers` page accepts callback requests with a resume and cover letter, both PDF files up to 5 MB each. Global administrators can review and download applications under **Admin > Career applications**; division staff cannot. PDF signature checks do not scan documents for malware, so handle downloads cautiously. Applications expire after 90 days and are purged at startup and hourly while the app runs; an outage can delay physical deletion. Provider backups and downloaded copies require separate retention controls. Applications do not generate email notifications.

The Private Shop catalog is managed in **Admin > Products**; add only verified product details, photos, prices, and stock. Retail checkout is intentionally unavailable until an admin accepts orders, configures a shipping fee (including an intentional zero fee), configures applicable tax rates, and production Stripe credentials and webhook are set. Customers must sign in to purchase retail items. The checkout requests a shipping address and uses server-side product prices; verify tax treatment, shipping policy, terms, privacy notices, fulfillment capacity, and Stripe live-mode behavior before enabling orders.

PHLAPZ Services quote requests and Sandwich Shop catering requests are captured as enquiries and reviewed in separate admin panels. They are not confirmed quotes, service bookings, catering bookings, or paid orders. Contact details and service areas should be added only after the business confirms them. Sandwich custom options are admin-configured by product as `Group | option name | price`; use groups such as Bread, Meat, Cheese, Vegetables, Sauces, and Extras only after recipes, availability, and pricing are verified. Bread, Meat, and Cheese groups are presented as single-choice; other groups allow multiple selections. No options are pre-filled.

For a public launch:

0. Run `npm test` locally and resolve any failures.
1. Deploy the Render Blueprint and configure the persistent disk and bootstrap admin credentials using the steps above. Confirm the first admin can sign in, then remove the bootstrap credentials from the environment.
2. Configure `APP_URL`, `SITE_ORIGIN`, production `SESSION_SECRET`, and required email settings in the hosting environment. Keep payment checkout disabled. Only use Stripe test-mode credentials and `STRIPE_CHECKOUT_ENABLED=true` in an isolated staging environment after explicit approval; do not switch to live mode as part of this checklist.
3. In admin settings, configure tax rates, retail shipping, and any food pickup/delivery hours and fees. Keep food order acceptance and `FOOD_ORDERING_ENABLED` off until the restaurant is ready. Ensure each division's checkout remains closed until its policies and fulfillment are ready.
4. Add verified catalog/menu details, images, stock, pricing, recipes, and allergens. Check all three public routes, forms, account/admin access, and mobile layouts on the deployed domain.
5. Publish finalized contact, privacy, terms, returns, shipping, allergen, and cancellation policies before taking public orders.

This version does not provide POS or delivery-partner integrations, multi-location operations, catering payment/booking, division-specific product creation/deletion, or provider-configured backups. Signed-in customers can view their own order statuses; carrier tracking numbers are not integrated. PostgreSQL RLS and local backup/restore tests are implemented, but hosted database migration, production credentials, provider backup schedules, and public deployment remain unverified. Keep Stripe checkout and food ordering disabled until those launch blockers are complete.
