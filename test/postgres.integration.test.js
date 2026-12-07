const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { test } = require('node:test');
const { Pool } = require('pg');
const { DOCUMENT_DEFAULTS, PostgresStore } = require('../lib/postgres-store');

const connectionString = process.env.PHLAPZ_TEST_DATABASE_URL;
const enabled = Boolean(connectionString);
if (!enabled && process.env.PHLAPZ_REQUIRE_POSTGRES_TESTS === '1') {
  throw new Error('PostgreSQL integration tests require PHLAPZ_TEST_DATABASE_URL.');
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const listener = net.createServer();
    listener.once('error', reject);
    listener.listen(0, '127.0.0.1', () => {
      const address = listener.address();
      listener.close((error) => error ? reject(error) : resolve(address.port));
    });
  });
}

async function startApplication(
  port,
  dataDirectory,
  sessionSecret = crypto.randomBytes(32).toString('hex'),
  runtimeConnectionString = connectionString,
  migrationConnectionString = connectionString
) {
  let output = '';
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    cwd: path.join(__dirname, '..'),
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: String(port),
      DATA_DIR: dataDirectory,
      APP_URL: `http://127.0.0.1:${port}`,
      SITE_ORIGIN: `127.0.0.1:${port}`,
      SESSION_SECRET: sessionSecret,
      DATABASE_URL: runtimeConnectionString,
      DATABASE_MIGRATION_URL: migrationConnectionString,
      DATABASE_SSL: 'false',
      DATABASE_MIGRATION_SSL: 'false',
      STRIPE_CHECKOUT_ENABLED: 'false',
      FOOD_ORDERING_ENABLED: 'false',
      INITIAL_ADMIN_EMAIL: '',
      INITIAL_ADMIN_PASSWORD: '',
      SMTP_HOST: '',
      SMTP_USER: '',
      SMTP_PASS: ''
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.stdout.on('data', (chunk) => { output += chunk.toString(); });
  child.stderr.on('data', (chunk) => { output += chunk.toString(); });

  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (child.exitCode !== null) {
      throw new Error(`PostgreSQL-backed app exited before readiness:\n${output}`);
    }
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/health`);
      if (response.ok) return child;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  child.kill();
  throw new Error(`PostgreSQL-backed app did not become ready:\n${output}`);
}

function stopApplication(child) {
  if (!child || child.exitCode !== null) return Promise.resolve();
  return new Promise((resolve) => {
    child.once('exit', resolve);
    child.kill();
  });
}

async function login(port, email) {
  const response = await fetch(`http://127.0.0.1:${port}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'Synthetic-only-Pass123!' })
  });
  assert.equal(response.status, 200);
  return response.headers.get('set-cookie')?.split(';')[0];
}

async function getDivisionResource(port, route, cookie) {
  return fetch(`http://127.0.0.1:${port}${route}`, {
    headers: { Cookie: cookie }
  });
}

test('PostgreSQL migrations, JSON import, transaction persistence, concurrency, and rollback', {
  skip: !enabled
}, async () => {
  const dataDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'phlapz-postgres-fixture-'));
  const migrationDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'phlapz-postgres-migration-'));
  const pool = new Pool({ connectionString, connectionTimeoutMillis: 1000 });
  let store;
  let importedSyntheticData = false;
  let appChild;
  let runtimeRoleName;
  let runtimeConnectionString;

  const fixtures = {
    'users.json': [
      {
        id: 'synthetic-admin',
        name: 'Synthetic Admin',
        email: 'admin@example.test',
        password: 'Synthetic-only-Pass123!',
        role: 'admin',
        approved: true
      },
      ...[
        ['retail', 'retail-staff'],
        ['services', 'services-staff'],
        ['restaurant', 'restaurant-staff']
      ].map(([division, id]) => ({
        id,
        name: `Synthetic ${division} Staff`,
        email: `${id}@example.test`,
        password: 'Synthetic-only-Pass123!',
        role: 'member',
        approved: true,
        divisionRoles: { [division]: 'staff' }
      })),
      ...[
        ['retail', 'retail-admin'],
        ['services', 'services-admin'],
        ['restaurant', 'restaurant-admin']
      ].map(([division, id]) => ({
        id,
        name: `Synthetic ${division} Admin`,
        email: `${id}@example.test`,
        password: 'Synthetic-only-Pass123!',
        role: 'member',
        approved: true,
        divisionRoles: { [division]: 'admin' }
      }))
    ],
    'products.json': [
      {
        id: 'synthetic-product-001',
        name: 'Synthetic Retail Product',
        category: 'Test',
        price: 12.5,
        stock: 7,
        published: true
      },
      {
        id: 'synthetic-food-001',
        name: 'Synthetic Menu Item',
        category: 'Signature Sandwiches',
        price: 8,
        stock: 4,
        published: true
      }
    ],
    'orders.json': [
      {
        id: 'synthetic-retail-order',
        division: 'retail',
        customerName: 'Synthetic Retail Customer',
        customerEmail: 'retail-customer@example.test',
        amount: 20,
        subtotal: 15,
        shipping: 2,
        tax: 3,
        taxRate: 0.13,
        taxJurisdiction: 'CA-ON',
        paymentMethod: 'stripe',
        paymentStatus: 'PAID',
        paymentInstructions: 'Synthetic-only payment instruction',
        stripeSessionId: 'synthetic-session',
        orderStatus: 'CONFIRMED',
        fulfillmentStatus: 'NOT_STARTED',
        createdAt: '2025-01-02T03:04:05.000Z',
        items: [{ id: 'synthetic-product-001', quantity: 1 }]
      },
      {
        id: 'synthetic-restaurant-order',
        division: 'restaurant',
        customerName: 'Synthetic Food Customer',
        customerEmail: 'food-customer@example.test',
        amount: 8,
        subtotal: 8,
        shipping: 0,
        tax: 0,
        taxRate: 0,
        taxJurisdiction: 'CA-ON',
        paymentMethod: 'manual',
        paymentStatus: 'AWAITING_PAYMENT',
        paymentInstructions: 'Synthetic-only food payment instruction',
        orderStatus: 'PENDING_CONFIRMATION',
        fulfillmentStatus: 'NOT_STARTED',
        createdAt: '2025-01-03T03:04:05.000Z',
        items: [{ id: 'synthetic-food-001', quantity: 1 }]
      }
    ],
    'services-requests.json': [{
      id: 'synthetic-service-enquiry',
      name: 'Synthetic Services Contact',
      email: 'services-customer@example.test',
      city: 'Toronto',
      details: 'Synthetic service request for access-control testing.',
      status: 'NEW'
    }],
    'retail-settings.json': {},
    'catering-requests.json': [{
      id: 'synthetic-catering-enquiry',
      name: 'Synthetic Catering Contact',
      email: 'catering-customer@example.test',
      city: 'Toronto',
      details: 'Synthetic catering request for access-control testing.',
      status: 'NEW'
    }],
    'payment-settings.json': { manualMethods: [], taxRates: [] },
    'business-settings.json': {}
  };
  const sourceBytes = new Map();
  for (const [name, value] of Object.entries(fixtures)) {
    const contents = JSON.stringify(value);
    fs.writeFileSync(path.join(dataDirectory, name), contents);
    sourceBytes.set(name, contents);
  }

  try {
    runtimeRoleName = `phlapz_app_test_${crypto.randomBytes(6).toString('hex')}`;
    const runtimePassword = crypto.randomBytes(32).toString('hex');
    await pool.query(`
      CREATE ROLE "${runtimeRoleName}"
      LOGIN PASSWORD '${runtimePassword}'
      NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT
    `);
    const runtimeUrl = new URL(connectionString);
    runtimeUrl.username = runtimeRoleName;
    runtimeUrl.password = runtimePassword;
    runtimeConnectionString = runtimeUrl.toString();

    const unsafeMigrationStore = new PostgresStore({
      connectionString: runtimeConnectionString,
      migrationConnectionString: runtimeConnectionString,
      requireSeparateMigrationUser: true,
      migrationsDirectory: path.join(__dirname, '..', 'migrations')
    });
    try {
      await assert.rejects(
        unsafeMigrationStore.migrate(),
        /separate migration login/
      );
    } finally {
      await unsafeMigrationStore.close();
    }

    store = new PostgresStore({
      connectionString: runtimeConnectionString,
      migrationConnectionString: connectionString,
      migrationsDirectory: path.join(__dirname, '..', 'migrations')
    });
    const preexistingTables = await pool.query(`
      SELECT
        to_regclass('public.app_documents') AS documents_table,
        to_regclass('public.data_import_runs') AS import_runs_table
    `);
    if (preexistingTables.rows[0].documents_table) {
      const existing = await pool.query('SELECT count(*)::int AS count FROM app_documents');
      assert.equal(existing.rows[0].count, 0, 'Use an empty, dedicated PostgreSQL test database.');
    }
    if (preexistingTables.rows[0].import_runs_table) {
      const importRuns = await pool.query('SELECT count(*)::int AS count FROM data_import_runs');
      assert.equal(importRuns.rows[0].count, 0, 'Use a PostgreSQL test database without prior imports.');
    }
    const normalizedSchema = await pool.query(`
      SELECT to_regclass('public.phlapz_users') AS users_table
    `);
    if (normalizedSchema.rows[0].users_table) {
      const [users, products, orders, enquiries, settings] = await Promise.all([
        pool.query('SELECT id FROM phlapz_users'),
        pool.query('SELECT id FROM phlapz_products'),
        pool.query('SELECT id FROM phlapz_orders'),
        pool.query('SELECT id FROM phlapz_enquiries'),
        pool.query('SELECT name FROM phlapz_settings')
      ]);
      const allowedUsers = new Set(fixtures['users.json'].map((user) => user.id));
      const allowedProducts = new Set([
        ...fixtures['products.json'].map((product) => product.id),
        'synthetic-concurrent-1',
        'synthetic-concurrent-2',
        'synthetic-concurrent-3',
        'snowblower-draft-001',
        'PHLAPZ-SIG-BREAKFAST',
        'PHLAPZ-SIG-TUNA',
        'PHLAPZ-SIG-TURKEY',
        'PHLAPZ-SIG-BLT'
      ]);
      const allowedOrders = new Set(fixtures['orders.json'].map((order) => order.id));
      const allowedEnquiries = new Set([
        ...fixtures['services-requests.json'].map((enquiry) => enquiry.id),
        ...fixtures['catering-requests.json'].map((enquiry) => enquiry.id)
      ]);
      assert.equal(users.rows.every((row) => allowedUsers.has(row.id)), true, 'Refusing to clear non-test users.');
      assert.equal(products.rows.every((row) => allowedProducts.has(row.id)), true, 'Refusing to clear non-test products.');
      assert.equal(orders.rows.every((row) => allowedOrders.has(row.id)), true, 'Refusing to clear non-test orders.');
      assert.equal(enquiries.rows.every((row) => allowedEnquiries.has(row.id)), true, 'Refusing to clear non-test enquiries.');
      assert.equal(settings.rows.every((row) => Object.hasOwn(DOCUMENT_DEFAULTS, row.name)), true,
        'Refusing to clear unknown test settings.');
      await pool.query('DELETE FROM phlapz_order_items');
      await pool.query('DELETE FROM phlapz_orders');
      await pool.query('DELETE FROM phlapz_enquiries');
      await pool.query('DELETE FROM phlapz_products');
      await pool.query('DELETE FROM phlapz_users');
      await pool.query('DELETE FROM phlapz_settings');
    }
    await store.migrate();

    const existing = await pool.query('SELECT count(*)::int AS count FROM app_documents');
    assert.equal(existing.rows[0].count, 0, 'Use an empty, dedicated PostgreSQL test database.');

    const schema = await pool.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
    `);
    const tableNames = new Set(schema.rows.map((row) => row.table_name));
    for (const tableName of [
      'users', 'products', 'orders', 'order_items', 'inventory_reservations',
      'stripe_events', 'sessions', 'app_documents', 'data_import_runs',
      'phlapz_users', 'phlapz_products', 'phlapz_orders', 'phlapz_order_items',
      'phlapz_enquiries', 'phlapz_settings', 'phlapz_order_financial'
    ]) {
      assert.equal(tableNames.has(tableName), true, `Expected migrated table ${tableName}.`);
    }

    const imported = await store.importJsonDocuments(dataDirectory, { apply: true });
    importedSyntheticData = true;
    assert.deepEqual(imported.summary, Object.fromEntries(
      Object.entries(fixtures).map(([name, value]) => [name, Array.isArray(value) ? value.length : Object.keys(value).length])
    ));

    const importedContext = await store.beginRequest({
      write: false,
      accessMode: { bootstrap: true }
    });
    try {
      const importedDocuments = importedContext.documents;
      assert.deepEqual(importedDocuments.get('users.json'), fixtures['users.json']);
      assert.deepEqual(importedDocuments.get('products.json'), fixtures['products.json']);
      assert.deepEqual(importedDocuments.get('orders.json'), fixtures['orders.json']);
      assert.deepEqual(importedDocuments.get('retail-settings.json'), fixtures['retail-settings.json']);
      assert.deepEqual(importedDocuments.get('payment-settings.json'), fixtures['payment-settings.json']);
      assert.deepEqual(importedDocuments.get('business-settings.json'), fixtures['business-settings.json']);
    } finally {
      await store.rollback(importedContext);
    }

    const relationalCounts = await pool.query(`
      SELECT
        (SELECT count(*)::int FROM phlapz_users) AS users,
        (SELECT count(*)::int FROM phlapz_products) AS products,
        (SELECT count(*)::int FROM phlapz_orders) AS orders,
        (SELECT count(*)::int FROM phlapz_order_items) AS order_items,
        (SELECT count(*)::int FROM phlapz_enquiries) AS enquiries,
        (SELECT count(*)::int FROM phlapz_settings) AS settings,
        (SELECT count(*)::int FROM phlapz_order_financial) AS financial_records
    `);
    assert.deepEqual(relationalCounts.rows[0], {
      users: fixtures['users.json'].length,
      products: fixtures['products.json'].length,
      orders: fixtures['orders.json'].length,
      order_items: 2,
      enquiries: 2,
      settings: 3,
      financial_records: 2
    });

    const retailContext = await store.beginRequest({
      write: false,
      principalId: 'retail-staff'
    });
    try {
      assert.deepEqual(
        retailContext.documents.get('products.json').map((product) => product.id),
        ['synthetic-product-001']
      );
      assert.deepEqual(
        retailContext.documents.get('orders.json').map((order) => order.id),
        ['synthetic-retail-order']
      );
      assert.equal(Object.hasOwn(retailContext.documents.get('orders.json')[0], 'amount'), false);
      assert.equal(Object.hasOwn(retailContext.documents.get('orders.json')[0], 'paymentStatus'), false);
      assert.equal((await retailContext.client.query(
        "SELECT order_id FROM phlapz_order_financial WHERE order_id = 'synthetic-retail-order'"
      )).rowCount, 0, 'Staff must not read isolated payment/financial rows.');
      assert.equal((await retailContext.client.query(
        "UPDATE phlapz_order_financial SET payment_status = 'PAID' WHERE order_id = 'synthetic-retail-order'"
      )).rowCount, 0, 'Staff must not update isolated payment/financial rows.');
      const activeRole = await retailContext.client.query(`
        SELECT
          session_user,
          current_user,
          (SELECT rolsuper FROM pg_roles WHERE rolname = session_user) AS session_is_superuser,
          (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) AS current_is_superuser
      `);
      assert.equal(activeRole.rows[0].current_user, 'phlapz_runtime');
      assert.equal(activeRole.rows[0].session_user, runtimeRoleName);
      assert.equal(activeRole.rows[0].session_is_superuser, false, 'Runtime database credentials must not be superuser.');
      assert.equal(activeRole.rows[0].current_is_superuser, false, 'RLS transactions must not run as a superuser.');
      assert.deepEqual(
        retailContext.documents.get('services-requests.json'),
        []
      );
      assert.deepEqual(
        retailContext.documents.get('catering-requests.json'),
        []
      );
      assert.deepEqual(
        retailContext.documents.get('users.json').map((user) => user.id),
        ['retail-staff']
      );
      assert.deepEqual(
        retailContext.documents.get('payment-settings.json'),
        DOCUMENT_DEFAULTS['payment-settings.json']
      );
      assert.equal((await retailContext.client.query(
        "SELECT name FROM phlapz_settings WHERE name = 'payment-settings.json'"
      )).rowCount, 0, 'Staff must not read protected payment settings.');
      assert.equal((await retailContext.client.query(
        "SELECT id FROM phlapz_products WHERE id = 'synthetic-food-001'"
      )).rowCount, 0, 'RLS must hide products from another division.');
      assert.equal((await retailContext.client.query(
        "UPDATE phlapz_products SET category = 'Tampered' WHERE id = 'synthetic-food-001' RETURNING id"
      )).rowCount, 0, 'RLS must prevent writes to another division.');
      await assert.rejects(
        retailContext.client.query(`
          INSERT INTO phlapz_enquiries (id, division, email, payload)
          VALUES ('synthetic-cross-division-write', 'services', 'x@example.test', '{}'::jsonb)
        `),
        (error) => error.code === '42501'
      );
    } finally {
      await store.rollback(retailContext);
    }

    const globalAdminContext = await store.beginRequest({
      write: false,
      principalId: 'synthetic-admin'
    });
    try {
      assert.equal(globalAdminContext.documents.get('products.json').length, 2);
      assert.equal(globalAdminContext.documents.get('orders.json').length, 2);
      assert.equal((await globalAdminContext.client.query(
        'SELECT order_id FROM phlapz_order_financial'
      )).rowCount, 2, 'Global admins should access financial records.');
      assert.equal(globalAdminContext.documents.get('services-requests.json').length, 1);
      assert.equal(globalAdminContext.documents.get('catering-requests.json').length, 1);
      assert.equal((await globalAdminContext.client.query(
        'SELECT name FROM phlapz_settings'
      )).rowCount, 3);
    } finally {
      await store.rollback(globalAdminContext);
    }

    const publicOptionsContext = await store.beginRequest({
      write: false,
      accessMode: { settingsAccess: ['payment-settings.json'] }
    });
    try {
      assert.equal((await publicOptionsContext.client.query(
        'SELECT name FROM phlapz_settings'
      )).rowCount, 1, 'Public payment-options access should be limited to its one required settings row.');
    } finally {
      await store.rollback(publicOptionsContext);
    }

    const retailAdminContext = await store.beginRequest({
      write: false,
      principalId: 'retail-admin'
    });
    try {
      assert.deepEqual(
        retailAdminContext.documents.get('orders.json').map((order) => order.id),
        ['synthetic-retail-order']
      );
      assert.equal((await retailAdminContext.client.query(
        "SELECT order_id FROM phlapz_order_financial WHERE order_id = 'synthetic-retail-order'"
      )).rowCount, 1, 'Division admins should access their division financial records.');
      assert.equal((await retailAdminContext.client.query(
        "SELECT order_id FROM phlapz_order_financial WHERE order_id = 'synthetic-restaurant-order'"
      )).rowCount, 0, 'Division admins must not access another division financial records.');
      assert.equal((await retailAdminContext.client.query(
        "UPDATE phlapz_order_financial SET payment_status = 'PAID' WHERE order_id = 'synthetic-retail-order' RETURNING order_id"
      )).rowCount, 1, 'Division admins should be able to update their division financial records.');
    } finally {
      await store.rollback(retailAdminContext);
    }

    const servicesAdminContext = await store.beginRequest({
      write: false,
      principalId: 'services-admin'
    });
    try {
      assert.deepEqual(
        servicesAdminContext.documents.get('services-requests.json').map((enquiry) => enquiry.id),
        ['synthetic-service-enquiry']
      );
      assert.deepEqual(servicesAdminContext.documents.get('catering-requests.json'), []);
      assert.deepEqual(servicesAdminContext.documents.get('orders.json'), []);
    } finally {
      await store.rollback(servicesAdminContext);
    }

    const addConcurrentProduct = async (id) => {
      const context = await store.beginRequest({
        write: true,
        accessMode: { bootstrap: true }
      });
      try {
        context.documents.get('products.json').push({
          id,
          name: 'Synthetic concurrent product',
          category: 'Test',
          price: 1,
          stock: 1,
          published: true
        });
        await store.commit(context);
      } catch (error) {
        await store.rollback(context);
        throw error;
      }
    };
    await Promise.all(['synthetic-concurrent-1', 'synthetic-concurrent-2', 'synthetic-concurrent-3']
      .map(addConcurrentProduct));

    await store.close();
    store = new PostgresStore({
      connectionString: runtimeConnectionString,
      migrationConnectionString: connectionString,
      migrationsDirectory: path.join(__dirname, '..', 'migrations')
    });
    const restartedContext = await store.beginRequest({
      write: false,
      accessMode: { bootstrap: true }
    });
    try {
      const products = restartedContext.documents.get('products.json');
      assert.equal(products.length, 5, 'Concurrent writes must persist without lost updates after reopening the pool.');
      assert.equal(products.some((product) => product.id === 'synthetic-concurrent-2'), true);
    } finally {
      await store.rollback(restartedContext);
    }

    const interruptedClient = await store.pool.connect();
    const backendPid = (await interruptedClient.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
    interruptedClient.release();
    const connectionKiller = new Pool({ connectionString });
    try {
      const terminated = await connectionKiller.query(
        'SELECT pg_terminate_backend($1) AS terminated',
        [backendPid]
      );
      assert.equal(terminated.rows[0].terminated, true);
    } finally {
      await connectionKiller.end();
    }
    let recoveredConnection;
    let recoveryError;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        recoveredConnection = await store.pool.query('SELECT 1 AS recovered');
        break;
      } catch (error) {
        recoveryError = error;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    assert.equal(recoveredConnection?.rows[0].recovered, 1, `PostgreSQL pool did not recover: ${recoveryError?.code || recoveryError?.message || 'unknown error'}`);

    if (process.env.PHLAPZ_POSTGRES_CONTAINER) {
      const freshDatabase = `phlapz_fresh_test_${crypto.randomBytes(6).toString('hex')}`;
      const freshMigrator = `phlapz_migrator_test_${crypto.randomBytes(6).toString('hex')}`;
      const freshMigratorPassword = crypto.randomBytes(32).toString('hex');
      let freshStore;
      let freshDatabaseCreated = false;
      let freshMigratorCreated = false;
      try {
        await pool.query(`CREATE ROLE "${freshMigrator}" LOGIN CREATEROLE NOSUPERUSER PASSWORD '${freshMigratorPassword}'`);
        freshMigratorCreated = true;
        await pool.query(`GRANT phlapz_runtime TO "${freshMigrator}" WITH ADMIN OPTION`);
        await pool.query(`CREATE DATABASE "${freshDatabase}" OWNER "${freshMigrator}"`);
        freshDatabaseCreated = true;
        const freshRuntimeUrl = new URL(runtimeConnectionString);
        freshRuntimeUrl.pathname = `/${freshDatabase}`;
        const freshMigrationUrl = new URL(connectionString);
        freshMigrationUrl.pathname = `/${freshDatabase}`;
        freshMigrationUrl.username = freshMigrator;
        freshMigrationUrl.password = freshMigratorPassword;
        freshStore = new PostgresStore({
          connectionString: freshRuntimeUrl.toString(),
          migrationConnectionString: freshMigrationUrl.toString(),
          migrationsDirectory: path.join(__dirname, '..', 'migrations')
        });
        await freshStore.migrate();
        const enforcedTables = await freshStore.pool.query(`
          SELECT relname, relrowsecurity, relforcerowsecurity
          FROM pg_class
          WHERE relname IN (
            'phlapz_users', 'phlapz_products', 'phlapz_orders',
            'phlapz_order_items', 'phlapz_enquiries',
            'phlapz_order_financial', 'phlapz_settings'
          )
        `);
        assert.equal(enforcedTables.rowCount, 7);
        assert.equal(enforcedTables.rows.every((row) => row.relrowsecurity && row.relforcerowsecurity), true);
        const orderColumns = await freshStore.pool.query(`
          SELECT column_name
          FROM information_schema.columns
          WHERE table_name = 'phlapz_orders'
            AND column_name IN ('amount_cents', 'payment_status')
        `);
        assert.equal(orderColumns.rowCount, 0, 'Financial fields must not remain on the staff-readable order table.');
      } finally {
        if (freshStore) await freshStore.close();
        if (freshDatabaseCreated) {
          await pool.query(`DROP DATABASE "${freshDatabase}"`);
        }
        if (freshMigratorCreated) {
          await pool.query(`DROP ROLE "${freshMigrator}"`);
        }
      }
    }

    const port = await getFreePort();
    const appSessionSecret = crypto.randomBytes(32).toString('hex');
    appChild = await startApplication(
      port,
      dataDirectory,
      appSessionSecret,
      runtimeConnectionString,
      connectionString
    );
    for (const route of [
      '/api/menu',
      '/api/shop',
      '/api/retail-status',
      '/api/storefront-status',
      '/api/payment-options'
    ]) {
      assert.equal((await fetch(`http://127.0.0.1:${port}${route}`)).status, 200,
        `${route} should remain available with scoped PostgreSQL settings/catalog access.`);
    }
    const publicMenu = await fetch(`http://127.0.0.1:${port}/api/menu`).then((response) => response.json());
    assert.deepEqual(publicMenu.map((product) => product.id), ['synthetic-food-001']);
    const storefrontStatus = await fetch(`http://127.0.0.1:${port}/api/storefront-status`).then((response) => response.json());
    assert.equal(storefrontStatus.deliveryEnabled, false);
    assert.deepEqual(storefrontStatus.deliveryAreas, []);
    assert.equal(storefrontStatus.deliveryFeePerItem, null);
    const disabledCheckout = await fetch(`http://127.0.0.1:${port}/api/create-checkout-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idempotencyKey: crypto.randomUUID(),
        items: [{ id: 'synthetic-product-001', quantity: 1 }]
      })
    });
    assert.equal(disabledCheckout.status, 503, 'PostgreSQL mode must keep Stripe checkout fail-closed in this test.');
    const staffByDivision = [
      { division: 'private-shop', email: 'retail-staff@example.test', allowed: 'products', denied: 'services/enquiries' },
      { division: 'services', email: 'services-staff@example.test', allowed: 'enquiries', denied: 'private-shop/products' },
      { division: 'sandwich-shop', email: 'restaurant-staff@example.test', allowed: 'orders', denied: 'private-shop/orders' }
    ];
    for (const staff of staffByDivision) {
      const cookie = await login(port, staff.email);
      const allowedResponse = await getDivisionResource(
        port,
        `/api/division-admin/${staff.division}/${staff.allowed}`,
        cookie
      );
      assert.equal(allowedResponse.status, 200, `${staff.division} staff should access assigned data.`);
      const deniedResponse = await getDivisionResource(
        port,
        `/api/division-admin/${staff.denied}`,
        cookie
      );
      assert.equal(deniedResponse.status, 403, `${staff.division} staff must not access another division.`);
    }

    const retailCookie = await login(port, 'retail-staff@example.test');
    assert.equal((await getDivisionResource(port, '/api/products', retailCookie)).status, 200,
      'Approved members should retain access to the private catalog.');
    const retailOrders = await getDivisionResource(port, '/api/division-admin/private-shop/orders', retailCookie);
    const retailOrderList = await retailOrders.json();
    assert.equal(retailOrderList.length, 1);
    for (const field of [
      'amount', 'subtotal', 'shipping', 'tax', 'taxRate', 'taxJurisdiction',
      'paymentMethod', 'paymentStatus', 'paymentInstructions', 'stripeSessionId'
    ]) {
      assert.equal(Object.hasOwn(retailOrderList[0], field), false, `Staff API exposed ${field}.`);
    }
    const adminCookie = await login(port, 'admin@example.test');
    const careerForm = new FormData();
    careerForm.set('name', 'Synthetic Applicant');
    careerForm.set('email', 'applicant@example.test');
    careerForm.set('phone', '555-0101');
    careerForm.set('interest', 'Services');
    careerForm.set('consent', 'yes');
    const pdf = new Blob(['%PDF-1.4\nsynthetic'], { type: 'application/pdf' });
    careerForm.set('resume', pdf, 'resume.pdf');
    careerForm.set('coverLetter', pdf, 'cover.pdf');
    assert.equal((await fetch(`http://127.0.0.1:${port}/api/careers/applications`, {
      method: 'POST', body: careerForm
    })).status, 201);
    assert.equal((await getDivisionResource(port, '/api/admin/careers/applications', retailCookie)).status, 403);
    const applicationsResponse = await getDivisionResource(port, '/api/admin/careers/applications', adminCookie);
    assert.equal(applicationsResponse.status, 200);
    const applications = await applicationsResponse.json();
    assert.equal(applications.length, 1);
    assert.equal(Object.hasOwn(applications[0], 'resume'), false);
    const careerDocument = await getDivisionResource(
      port, `/api/admin/careers/applications/${applications[0].id}/resume`, adminCookie
    );
    assert.equal(await careerDocument.text(), '%PDF-1.4\nsynthetic');
    const publicCareerContext = await store.beginRequest({ write: false });
    try {
      assert.equal((await publicCareerContext.client.query('SELECT id FROM phlapz_career_applications')).rowCount, 0);
    } finally {
      await store.rollback(publicCareerContext);
    }
    for (const division of ['private-shop', 'services', 'sandwich-shop']) {
      assert.equal((await getDivisionResource(
        port,
        `/api/division-admin/${division}/enquiries`,
        adminCookie
      )).status, 200, 'Global admin should access each division dashboard.');
    }
    const persistedCookie = await login(port, 'retail-staff@example.test');
    const usersFixturePath = path.join(dataDirectory, 'users.json');
    const usersFixtureContents = fs.readFileSync(usersFixturePath, 'utf8');
    fs.unlinkSync(usersFixturePath);
    await stopApplication(appChild);
    appChild = null;

    appChild = await startApplication(
      port,
      dataDirectory,
      appSessionSecret,
      runtimeConnectionString,
      connectionString
    );
    assert.equal(fs.existsSync(usersFixturePath), false, 'PostgreSQL startup must not recreate local user data.');
    const usersAfterRestart = await pool.query('SELECT id FROM phlapz_users ORDER BY id');
    assert.deepEqual(usersAfterRestart.rows.map((row) => row.id), fixtures['users.json']
      .map((user) => user.id).sort());
    fs.writeFileSync(usersFixturePath, usersFixtureContents);
    const persistedSession = await getDivisionResource(port, '/api/me', persistedCookie);
    assert.equal(persistedSession.status, 200);
    assert.equal((await persistedSession.json()).user.id, 'retail-staff');
    await stopApplication(appChild);
    appChild = null;

    if (process.env.PHLAPZ_POSTGRES_CONTAINER) {
      const container = process.env.PHLAPZ_POSTGRES_CONTAINER;
      const suffix = crypto.randomBytes(6).toString('hex');
      const restoreDatabase = `phlapz_restore_${suffix}`;
      const dumpPath = `/tmp/phlapz_${suffix}.dump`;
      let restorePool;
      let restoreDatabaseCreated = false;
      try {
        const dump = spawn('docker', [
          'exec', container, 'pg_dump',
          '--format=custom',
          '--no-owner',
          '--file', dumpPath,
          '--username', 'phlapz_test',
          'phlapz_test'
        ], { stdio: 'ignore' });
        await new Promise((resolve, reject) => {
          dump.once('error', reject);
          dump.once('exit', (code) => code === 0 ? resolve() : reject(new Error('pg_dump failed.')));
        });

        const createDatabase = spawn('docker', [
          'exec', container, 'createdb', '--username', 'phlapz_test', restoreDatabase
        ], { stdio: 'ignore' });
        await new Promise((resolve, reject) => {
          createDatabase.once('error', reject);
          createDatabase.once('exit', (code) => {
            if (code === 0) {
              restoreDatabaseCreated = true;
              resolve();
            } else {
              reject(new Error('Unable to create isolated restore database.'));
            }
          });
        });

        const restore = spawn('docker', [
          'exec', container, 'pg_restore',
          '--exit-on-error',
          '--no-owner',
          '--username', 'phlapz_test',
          '--dbname', restoreDatabase,
          dumpPath
        ], { stdio: 'ignore' });
        await new Promise((resolve, reject) => {
          restore.once('error', reject);
          restore.once('exit', (code) => code === 0 ? resolve() : reject(new Error('pg_restore failed.')));
        });

        const restoredUrl = new URL(connectionString);
        restoredUrl.pathname = `/${restoreDatabase}`;
        restorePool = new Pool({ connectionString: restoredUrl.toString() });
        const restoredData = await restorePool.query(`
          SELECT
            (SELECT count(*)::int FROM phlapz_users) AS users,
            (SELECT count(*)::int FROM phlapz_products) AS products,
            (SELECT count(*)::int FROM phlapz_orders) AS orders,
            (SELECT count(*)::int FROM phlapz_order_items) AS order_items,
            (SELECT count(*)::int FROM phlapz_enquiries) AS enquiries,
            (SELECT count(*)::int FROM phlapz_settings) AS settings,
            (SELECT count(*)::int FROM phlapz_order_financial) AS financial_records
        `);
        assert.deepEqual(restoredData.rows[0], {
          users: fixtures['users.json'].length,
          products: 6,
          orders: fixtures['orders.json'].length,
          order_items: 2,
          enquiries: 2,
          settings: 3,
          financial_records: 2
        });
        const restoredOrder = await restorePool.query(
          "SELECT created_at FROM phlapz_orders WHERE id = 'synthetic-retail-order'"
        );
        assert.equal(restoredOrder.rows[0].created_at.toISOString(), '2025-01-02T03:04:05.000Z');
      } finally {
        if (restorePool) await restorePool.end();
        if (restoreDatabaseCreated) {
          const dropDatabase = spawn('docker', [
            'exec', container, 'dropdb', '--if-exists', '--username', 'phlapz_test', restoreDatabase
          ], { stdio: 'ignore' });
          await new Promise((resolve) => dropDatabase.once('exit', resolve));
        }
        const removeDump = spawn('docker', ['exec', container, 'rm', '-f', '--', dumpPath], { stdio: 'ignore' });
        await new Promise((resolve) => removeDump.once('exit', resolve));
      }
    }

    await assert.rejects(
      store.importJsonDocuments(dataDirectory, { apply: true }),
      /already contains imported documents/
    );
    for (const [name, contents] of sourceBytes) {
      assert.equal(fs.readFileSync(path.join(dataDirectory, name), 'utf8'), contents);
    }

    fs.writeFileSync(path.join(migrationDirectory, '999_test_failure.sql'), `
      CREATE TABLE rollback_probe (id integer PRIMARY KEY);
      SELECT 1 / 0;
    `);
    const failingMigrator = new PostgresStore({
      connectionString: runtimeConnectionString,
      migrationConnectionString: connectionString,
      migrationsDirectory: migrationDirectory
    });
    try {
      await assert.rejects(failingMigrator.migrate());
    } finally {
      await failingMigrator.close();
    }
    const rollbackProbe = await pool.query(`
      SELECT to_regclass('public.rollback_probe') IS NOT NULL AS exists
    `);
    assert.equal(rollbackProbe.rows[0].exists, false, 'Failed migration must roll back DDL.');
    const failedMigration = await pool.query(
      'SELECT count(*)::int AS count FROM schema_migrations WHERE name = $1',
      ['999_test_failure.sql']
    );
    assert.equal(failedMigration.rows[0].count, 0, 'Failed migration must not be recorded as applied.');

    for (const name of Object.keys(DOCUMENT_DEFAULTS)) {
      assert.equal(sourceBytes.has(name), true);
    }
  } finally {
    await stopApplication(appChild);
    if (store) await store.close();
    if (importedSyntheticData) {
      await pool.query('DELETE FROM phlapz_career_applications').catch(() => undefined);
      await pool.query('DELETE FROM phlapz_order_items').catch(() => undefined);
      await pool.query('DELETE FROM phlapz_orders').catch(() => undefined);
      await pool.query('DELETE FROM phlapz_enquiries').catch(() => undefined);
      await pool.query('DELETE FROM phlapz_products').catch(() => undefined);
      await pool.query('DELETE FROM phlapz_users').catch(() => undefined);
      await pool.query('DELETE FROM phlapz_settings').catch(() => undefined);
      await pool.query("DELETE FROM data_import_runs WHERE source = 'legacy-json-v1'").catch(() => undefined);
      await pool.query('DELETE FROM app_documents').catch(() => undefined);
    }
    if (runtimeRoleName) {
      await pool.query(`REVOKE phlapz_runtime FROM "${runtimeRoleName}"`).catch(() => undefined);
      await pool.query(`DROP ROLE IF EXISTS "${runtimeRoleName}"`).catch(() => undefined);
    }
    await pool.end();
    fs.rmSync(dataDirectory, { recursive: true, force: true });
    fs.rmSync(migrationDirectory, { recursive: true, force: true });
  }
});
