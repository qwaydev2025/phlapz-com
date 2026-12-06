const fs = require('node:fs');
const path = require('node:path');
const { Pool } = require('pg');

const DOCUMENT_DEFAULTS = {
  'users.json': [],
  'products.json': [],
  'orders.json': [],
  'services-requests.json': [],
  'retail-settings.json': {},
  'catering-requests.json': [],
  'payment-settings.json': { manualMethods: [], taxRates: [] },
  'business-settings.json': {}
};

const FOOD_CATEGORIES = new Set([
  'Signature Sandwiches',
  'Loaded Sandwiches',
  'Jamaican Patties',
  'Combos',
  'Drinks',
  'Desserts'
]);

const SETTINGS_DOCUMENTS = [
  'retail-settings.json',
  'payment-settings.json',
  'business-settings.json'
];

const ORDER_FINANCIAL_FIELDS = [
  'amount',
  'subtotal',
  'shipping',
  'tax',
  'taxRate',
  'taxJurisdiction',
  'paymentMethod',
  'paymentMethodId',
  'paymentMethodName',
  'paymentInstructions',
  'paymentStatus',
  'stripeSessionId',
  'stripePaymentIntent',
  'refundId',
  'refundStatus',
  'refundAmount',
  'paymentFailure',
  'processedStripeEventIds'
];

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function productDivision(product) {
  return FOOD_CATEGORIES.has(product.category) ? 'sandwich-shop' : 'private-shop';
}

function orderDivision(order) {
  if (order.division === 'restaurant' || order.division === 'sandwich-shop') return 'sandwich-shop';
  if (order.division === 'retail' || order.division === 'private-shop') return 'private-shop';
  return order.salesChannel === 'website' ? 'sandwich-shop' : 'private-shop';
}

function cents(value, label) {
  if (value === null || value === undefined || value === '') return null;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > 9_000_000_000
    || Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-8) {
    throw new Error(`${label} must be a non-negative amount with no more than two decimal places.`);
  }
  return Math.round(amount * 100);
}

function nonNegativeInteger(value, label) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0 || number > 2_147_483_647) {
    throw new Error(`${label} must be a non-negative whole number.`);
  }
  return number;
}

function timestamp(value) {
  if (value === null || value === undefined || value === '') return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error('Timestamp value is invalid.');
  return date.toISOString();
}

function recordId(record, documentName) {
  const id = String(record?.id || '').trim();
  if (!id) throw new Error(`${documentName} contains a record without an ID.`);
  return id;
}

function recordMap(records, documentName) {
  if (!Array.isArray(records)) throw new Error(`${documentName} must contain a JSON array.`);
  const result = new Map();
  for (const record of records) {
    const id = recordId(record, documentName);
    if (result.has(id)) throw new Error(`${documentName} contains duplicate ID ${id}.`);
    result.set(id, record);
  }
  return result;
}

class PostgresStore {
  constructor({
    connectionString,
    migrationConnectionString = connectionString,
    ssl = false,
    migrationSsl = ssl,
    requireSeparateMigrationUser = false,
    migrationsDirectory
  }) {
    const poolOptions = {
      connectionString,
      ssl: ssl ? { rejectUnauthorized: true } : false,
      max: 10,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30000
    };
    this.pool = new Pool(poolOptions);
    this.migrationPool = migrationConnectionString === connectionString && migrationSsl === ssl
      ? this.pool
      : new Pool({
          ...poolOptions,
          connectionString: migrationConnectionString,
          ssl: migrationSsl ? { rejectUnauthorized: true } : false
        });
    this.migrationsDirectory = migrationsDirectory;
    this.requireSeparateMigrationUser = requireSeparateMigrationUser;
    this.pool.on('error', (error) => {
      console.error('[Database] Idle PostgreSQL connection failed:', { code: error.code || 'UNKNOWN' });
    });
  }

  async migrate() {
    const client = await this.migrationPool.connect();
    let succeeded = false;
    try {
      const migrationUser = await client.query('SELECT session_user AS name');
      const runtimeUser = await this.pool.query(`
        SELECT session_user AS name,
          (SELECT rolsuper FROM pg_roles WHERE rolname = session_user) AS is_superuser
      `);
      if (this.requireSeparateMigrationUser
        && migrationUser.rows[0].name === runtimeUser.rows[0].name) {
        throw new Error('DATABASE_MIGRATION_URL must use a separate migration login from DATABASE_URL.');
      }
      if (this.requireSeparateMigrationUser && runtimeUser.rows[0].is_superuser) {
        throw new Error('DATABASE_URL must use a non-superuser runtime login.');
      }
      await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock($1)', [728150211]);
      const applied = new Set((await client.query('SELECT name FROM schema_migrations')).rows.map((row) => row.name));
      const files = fs.readdirSync(this.migrationsDirectory)
        .filter((name) => /^\d{3}_[a-z0-9_-]+\.sql$/.test(name))
        .sort();

      for (const name of files) {
        if (applied.has(name)) continue;
        const sql = fs.readFileSync(path.join(this.migrationsDirectory, name), 'utf8');
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
      }

      await client.query('COMMIT');
      const username = String(runtimeUser.rows[0].name).replace(/"/g, '""');
      await this.migrationPool.query(`GRANT phlapz_runtime TO "${username}"`);
      const membership = await this.pool.query(
        "SELECT pg_has_role(session_user, 'phlapz_runtime', 'MEMBER') AS allowed"
      );
      if (membership.rows[0].allowed !== true) {
        throw new Error('The runtime database login is not a member of phlapz_runtime.');
      }
      succeeded = true;
      return files;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
      if (succeeded && this.migrationPool !== this.pool) {
        await this.migrationPool.end();
        this.migrationPool = null;
      }
    }
  }

  async readJsonDocuments(dataDirectory) {
    const documents = {};
    for (const [name, defaultValue] of Object.entries(DOCUMENT_DEFAULTS)) {
      let sourcePath = path.join(dataDirectory, name);
      if (!fs.existsSync(sourcePath) && name === 'products.json') {
        sourcePath = path.join(__dirname, '..', 'data', name);
      }
      if (fs.existsSync(sourcePath)) {
        documents[name] = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
      } else {
        documents[name] = cloneJson(defaultValue);
      }
      const expectedArray = Array.isArray(defaultValue);
      if (expectedArray !== Array.isArray(documents[name])
        || (!expectedArray && (documents[name] === null || typeof documents[name] !== 'object'))) {
        throw new Error(`The JSON source for ${name} has an unexpected root type.`);
      }
    }
    return documents;
  }

  documentSummary(documents) {
    return Object.fromEntries(Object.entries(documents).map(([name, value]) => [
      name,
      Array.isArray(value) ? value.length : Object.keys(value).length
    ]));
  }

  async importJsonDocuments(dataDirectory, { apply = false } = {}) {
    const documents = await this.readJsonDocuments(dataDirectory);
    const summary = this.documentSummary(documents);
    if (!apply) return { applied: false, summary };

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock($1)', [728150211]);
      const access = await this.configureAccessContext(client, { accessMode: { bootstrap: true } });
      const counts = await client.query(`
        SELECT
          (SELECT count(*) FROM phlapz_users) AS users,
          (SELECT count(*) FROM phlapz_products) AS products,
          (SELECT count(*) FROM phlapz_orders) AS orders,
          (SELECT count(*) FROM phlapz_enquiries) AS enquiries,
          (SELECT count(*) FROM phlapz_settings) AS settings
      `);
      if (Object.values(counts.rows[0]).some((count) => Number(count) > 0)) {
        throw new Error('The normalized PostgreSQL store already contains imported documents; refusing to overwrite or merge it.');
      }

      await client.query(
        'INSERT INTO data_import_runs (source, imported_at, document_counts) VALUES ($1, now(), $2::jsonb)',
        ['legacy-json-v1', JSON.stringify(summary)]
      );
      const context = {
        client,
        documents: new Map(Object.entries(documents)),
        original: new Map(Object.entries(DOCUMENT_DEFAULTS)
          .map(([name, value]) => [name, JSON.stringify(value)])),
        write: true,
        access
      };
      await this.persistChangedDocuments(context);
      for (const name of SETTINGS_DOCUMENTS) {
        await this.upsertSetting(client, name, documents[name]);
      }
      await client.query('COMMIT');
      return { applied: true, summary };
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async configureAccessContext(client, {
    principalId = null,
    accessMode = {}
  } = {}) {
    await client.query('SET LOCAL ROLE phlapz_runtime');

    const settings = {
      'phlapz.user_id': principalId || '',
      'phlapz.global_admin': accessMode.bootstrap ? 'true' : 'false',
      'phlapz.division_roles': '{}',
      'phlapz.auth_flow': accessMode.authFlow ? 'true' : 'false',
      'phlapz.bootstrap': accessMode.bootstrap ? 'true' : 'false',
      'phlapz.public_catalog': accessMode.publicCatalog ? 'true' : 'false',
      'phlapz.public_checkout': accessMode.publicCheckout ? 'true' : 'false',
      'phlapz.customer_email': String(accessMode.customerEmail || '').trim().toLowerCase(),
      'phlapz.public_submission_division': accessMode.publicSubmissionDivision || '',
      'phlapz.verified_webhook': accessMode.verifiedWebhook ? 'true' : 'false',
      'phlapz.settings_access': JSON.stringify(accessMode.settingsAccess || [])
    };

    await client.query(`
      SELECT
        set_config('phlapz.user_id', $1, true),
        set_config('phlapz.global_admin', $2, true),
        set_config('phlapz.division_roles', $3, true),
        set_config('phlapz.auth_flow', $4, true),
        set_config('phlapz.bootstrap', $5, true),
        set_config('phlapz.public_catalog', $6, true),
        set_config('phlapz.public_checkout', $7, true),
        set_config('phlapz.customer_email', $8, true),
        set_config('phlapz.public_submission_division', $9, true),
        set_config('phlapz.verified_webhook', $10, true),
        set_config('phlapz.settings_access', $11, true)
    `, [
      settings['phlapz.user_id'],
      settings['phlapz.global_admin'],
      settings['phlapz.division_roles'],
      settings['phlapz.auth_flow'],
      settings['phlapz.bootstrap'],
      settings['phlapz.public_catalog'],
      settings['phlapz.public_checkout'],
      settings['phlapz.customer_email'],
      settings['phlapz.public_submission_division'],
      settings['phlapz.verified_webhook'],
      settings['phlapz.settings_access']
    ]);

    let globalAdmin = Boolean(accessMode.bootstrap);
    let divisionRoles = {};
    if (principalId && !accessMode.bootstrap) {
      const user = await client.query(
        'SELECT role, division_roles FROM phlapz_users WHERE id = $1',
        [principalId]
      );
      if (user.rowCount) {
        globalAdmin = user.rows[0].role === 'admin';
        divisionRoles = user.rows[0].division_roles || {};
        settings['phlapz.global_admin'] = globalAdmin ? 'true' : 'false';
        settings['phlapz.division_roles'] = JSON.stringify(divisionRoles);
      }
      await client.query(`
        SELECT
          set_config('phlapz.global_admin', $1, true),
          set_config('phlapz.division_roles', $2, true)
      `, [settings['phlapz.global_admin'], settings['phlapz.division_roles']]);
    }
    return {
      bootstrap: Boolean(accessMode.bootstrap),
      globalAdmin,
      divisionRoles,
      verifiedWebhook: Boolean(accessMode.verifiedWebhook),
      publicCheckout: Boolean(accessMode.publicCheckout)
    };
  }

  async loadDocuments(client, access = {}) {
    const documents = new Map(Object.entries(DOCUMENT_DEFAULTS)
      .map(([name, value]) => [name, cloneJson(value)]));
    const users = await client.query('SELECT payload FROM phlapz_users ORDER BY sort_order, id');
    const products = await client.query('SELECT payload FROM phlapz_products ORDER BY sort_order, id');
    const orders = await client.query('SELECT id, payload FROM phlapz_orders ORDER BY sort_order, id');
    const settings = await client.query('SELECT name, payload FROM phlapz_settings ORDER BY name');
    const enquiries = await client.query('SELECT division, sort_order, payload FROM phlapz_enquiries ORDER BY division, sort_order, id');

    if ((access.bootstrap || access.globalAdmin)
      && !SETTINGS_DOCUMENTS.every((name) => settings.rows.some((row) => row.name === name))) {
      throw new Error('PostgreSQL store is not initialized. Import JSON documents first.');
    }

    documents.set('users.json', users.rows.map((row) => row.payload));
    documents.set('products.json', products.rows.map((row) => row.payload));
    const ordersById = new Map(orders.rows.map((row) => [
      row.id,
      { ...row.payload, items: [] }
    ]));
    const orderIds = [...ordersById.keys()];
    if (orderIds.length) {
      const items = await client.query(
        'SELECT order_id, payload FROM phlapz_order_items WHERE order_id = ANY($1::text[]) ORDER BY order_id, line_number',
        [orderIds]
      );
      for (const item of items.rows) {
        ordersById.get(item.order_id).items.push(item.payload);
      }
    }
    const finances = await client.query(`
      SELECT order_id, amount_cents, payment_status, payload
      FROM phlapz_order_financial
      WHERE order_id = ANY($1::text[])
    `, [orderIds]);
    for (const finance of finances.rows) {
      const order = ordersById.get(finance.order_id);
      if (!order) continue;
      Object.assign(order, finance.payload || {});
      if (finance.amount_cents !== null) order.amount = Number(finance.amount_cents) / 100;
      order.paymentStatus = finance.payment_status;
    }
    documents.set('orders.json', [...ordersById.values()]);

    documents.set('services-requests.json', enquiries.rows
      .filter((row) => row.division === 'services')
      .map((row) => row.payload));
    documents.set('catering-requests.json', enquiries.rows
      .filter((row) => row.division === 'sandwich-shop')
      .map((row) => row.payload));
    for (const setting of settings.rows) {
      documents.set(setting.name, setting.payload);
    }
    return documents;
  }

  async beginRequest({
    write,
    principalId = null,
    accessMode = {}
  }) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      if (write) await client.query('SELECT pg_advisory_xact_lock($1)', [728150211]);
      const access = await this.configureAccessContext(client, { principalId, accessMode });
      const documents = await this.loadDocuments(client, access);
      return {
        client,
        documents,
        original: new Map([...documents].map(([key, value]) => [key, JSON.stringify(value)])),
        write,
        access
      };
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      client.release();
      throw error;
    }
  }

  async persistChangedDocuments(context) {
    for (const [name, payload] of context.documents) {
      if (context.original.get(name) === JSON.stringify(payload)) continue;
      const originalPayload = JSON.parse(context.original.get(name));
      if (name === 'users.json') {
        await this.syncCollection(context.client, name, originalPayload, payload, this.upsertUser.bind(this), context.access);
      } else if (name === 'products.json') {
        await this.syncCollection(context.client, name, originalPayload, payload, this.upsertProduct.bind(this), context.access);
      } else if (name === 'orders.json') {
        await this.syncCollection(context.client, name, originalPayload, payload, this.upsertOrder.bind(this), context.access);
      } else if (name === 'services-requests.json') {
        await this.syncCollection(context.client, name, originalPayload, payload,
          (client, record, _previous, sortOrder) => this.upsertEnquiry(client, record, 'services', sortOrder), context.access);
      } else if (name === 'catering-requests.json') {
        await this.syncCollection(context.client, name, originalPayload, payload,
          (client, record, _previous, sortOrder) => this.upsertEnquiry(client, record, 'sandwich-shop', sortOrder), context.access);
      } else {
        await this.upsertSetting(context.client, name, payload);
      }
    }
  }

  async syncCollection(client, name, before, after, upsert, access) {
    const oldRecords = recordMap(before, name);
    const newRecords = recordMap(after, name);
    const oldOrder = new Map([...oldRecords.keys()].map((id, index) => [id, index]));
    for (const id of oldRecords.keys()) {
      if (!newRecords.has(id)) {
        const table = {
          'users.json': 'phlapz_users',
          'products.json': 'phlapz_products',
          'orders.json': 'phlapz_orders',
          'services-requests.json': 'phlapz_enquiries',
          'catering-requests.json': 'phlapz_enquiries'
        }[name];
        const division = name === 'services-requests.json' ? 'services'
          : name === 'catering-requests.json' ? 'sandwich-shop' : null;
        await client.query(
          `DELETE FROM ${table} WHERE id = $1${division ? ' AND division = $2' : ''}`,
          division ? [id, division] : [id]
        );
      }
    }
    for (const [sortOrder, [id, record]] of [...newRecords.entries()].entries()) {
      const previous = oldRecords.get(id);
      if (previous && oldOrder.get(id) === sortOrder
        && JSON.stringify(previous) === JSON.stringify(record)) continue;
      await upsert(client, record, previous, sortOrder, access);
    }
  }

  async upsertUser(client, user, _previous, sortOrder) {
    const id = recordId(user, 'users.json');
    const email = String(user.email || '').trim().toLowerCase() || null;
    const authVersion = nonNegativeInteger(user.authVersion || 0, 'authVersion');
    const resetExpiresAt = user.resetExpiresAt
      ? timestamp(typeof user.resetExpiresAt === 'number' ? Number(user.resetExpiresAt) : user.resetExpiresAt)
      : null;
    await client.query(`
      INSERT INTO phlapz_users (
        id, sort_order, email, role, approved, auth_version, division_roles, password_hash,
        reset_token_hash, reset_expires_at, payload, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10, $11::jsonb, COALESCE($12::timestamptz, now()), COALESCE($13::timestamptz, now()))
      ON CONFLICT (id) DO UPDATE SET
        sort_order = EXCLUDED.sort_order,
        email = EXCLUDED.email,
        role = EXCLUDED.role,
        approved = EXCLUDED.approved,
        auth_version = EXCLUDED.auth_version,
        division_roles = EXCLUDED.division_roles,
        password_hash = EXCLUDED.password_hash,
        reset_token_hash = EXCLUDED.reset_token_hash,
        reset_expires_at = EXCLUDED.reset_expires_at,
        payload = EXCLUDED.payload,
        updated_at = EXCLUDED.updated_at
    `, [
      id,
      sortOrder,
      email,
      user.role === 'admin' ? 'admin' : 'member',
      user.approved === true,
      authVersion,
      JSON.stringify(user.divisionRoles || {}),
      user.passwordHash || user.password || '',
      user.resetTokenHash || null,
      resetExpiresAt,
      JSON.stringify(user),
      timestamp(user.createdAt),
      timestamp(user.updatedAt)
    ]);
  }

  async upsertProduct(client, product, _previous, sortOrder) {
    const id = recordId(product, 'products.json');
    const category = String(product.category || 'Uncategorized').slice(0, 80);
    await client.query(`
      INSERT INTO phlapz_products (
        id, sort_order, division, category, published, price_cents, available_stock, payload, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, COALESCE($9::timestamptz, now()), COALESCE($10::timestamptz, now()))
      ON CONFLICT (id) DO UPDATE SET
        sort_order = EXCLUDED.sort_order,
        division = EXCLUDED.division,
        category = EXCLUDED.category,
        published = EXCLUDED.published,
        price_cents = EXCLUDED.price_cents,
        available_stock = EXCLUDED.available_stock,
        payload = EXCLUDED.payload,
        updated_at = EXCLUDED.updated_at
    `, [
      id,
      sortOrder,
      productDivision(product),
      category,
      product.published !== false,
      cents(product.price, 'Product price'),
      nonNegativeInteger(product.stock, 'Product stock'),
      JSON.stringify(product),
      timestamp(product.createdAt),
      timestamp(product.updatedAt)
    ]);
  }

  async upsertOrder(client, order, previous, sortOrder, access = {}) {
    const id = recordId(order, 'orders.json');
    const items = Array.isArray(order.items) ? order.items : [];
    const payload = { ...order };
    delete payload.items;
    const financialPayload = {};
    for (const field of ORDER_FINANCIAL_FIELDS) {
      if (Object.hasOwn(order, field)) {
        financialPayload[field] = order[field];
        delete payload[field];
      }
    }
    await client.query(`
      INSERT INTO phlapz_orders (
        id, sort_order, user_id, division, customer_email, order_status,
        fulfillment_status, payload, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, COALESCE($9::timestamptz, now()), COALESCE($10::timestamptz, now()))
      ON CONFLICT (id) DO UPDATE SET
        sort_order = EXCLUDED.sort_order,
        user_id = EXCLUDED.user_id,
        division = EXCLUDED.division,
        customer_email = EXCLUDED.customer_email,
        order_status = EXCLUDED.order_status,
        fulfillment_status = EXCLUDED.fulfillment_status,
        payload = EXCLUDED.payload,
        updated_at = EXCLUDED.updated_at
    `, [
      id,
      sortOrder,
      order.userId || null,
      orderDivision(order),
      String(order.customerEmail || '').trim().toLowerCase(),
      String(order.orderStatus || order.status || 'PENDING_CONFIRMATION'),
      String(order.fulfillmentStatus || 'NOT_STARTED'),
      JSON.stringify(payload),
      timestamp(order.createdAt),
      timestamp(order.updatedAt)
    ]);

    const divisionRole = orderDivision(order) === 'sandwich-shop'
      ? access.divisionRoles?.restaurant
      : access.divisionRoles?.retail;
    const canWriteFinancial = access.bootstrap || access.globalAdmin || access.verifiedWebhook
      || (access.publicCheckout && !previous)
      || divisionRole === 'admin';
    if (canWriteFinancial && Object.keys(financialPayload).length) {
      await client.query(`
        INSERT INTO phlapz_order_financial (order_id, amount_cents, payment_status, payload, updated_at)
        VALUES ($1, $2, $3, $4::jsonb, COALESCE($5::timestamptz, now()))
        ON CONFLICT (order_id) DO UPDATE SET
          amount_cents = EXCLUDED.amount_cents,
          payment_status = EXCLUDED.payment_status,
          payload = EXCLUDED.payload,
          updated_at = EXCLUDED.updated_at
      `, [
        id,
        cents(order.amount, 'Order amount'),
        String(order.paymentStatus || 'PENDING'),
        JSON.stringify(financialPayload),
        timestamp(order.updatedAt)
      ]);
    }

    if (previous && JSON.stringify(previous.items || []) === JSON.stringify(items)) return;
    await client.query('DELETE FROM phlapz_order_items WHERE order_id = $1', [id]);
    for (const [lineNumber, item] of items.entries()) {
      const quantity = item.quantity === undefined
        ? 1
        : nonNegativeInteger(item.quantity, 'Order item quantity');
      if (quantity === 0) throw new Error('Order item quantity must be greater than zero.');
      await client.query(`
        INSERT INTO phlapz_order_items (
          order_id, line_number, product_id, product_name, quantity, unit_price_cents, payload
        ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
      `, [
        id,
        lineNumber,
        item.id || null,
        String(item.name || ''),
        quantity,
        cents(item.price, 'Order item price'),
        JSON.stringify(item)
      ]);
    }
  }

  async upsertEnquiry(client, enquiry, division, sortOrder) {
    const id = recordId(enquiry, `${division} enquiries`);
    await client.query(`
      INSERT INTO phlapz_enquiries (id, sort_order, division, email, status, payload, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6::jsonb, COALESCE($7::timestamptz, now()), COALESCE($8::timestamptz, now()))
      ON CONFLICT (id) DO UPDATE SET
        sort_order = EXCLUDED.sort_order,
        division = EXCLUDED.division,
        email = EXCLUDED.email,
        status = EXCLUDED.status,
        payload = EXCLUDED.payload,
        updated_at = EXCLUDED.updated_at
    `, [
      id,
      sortOrder,
      division,
      String(enquiry.email || '').trim().toLowerCase(),
      String(enquiry.status || 'NEW'),
      JSON.stringify(enquiry),
      timestamp(enquiry.createdAt),
      timestamp(enquiry.updatedAt)
    ]);
  }

  async upsertSetting(client, name, payload) {
    if (!SETTINGS_DOCUMENTS.includes(name)) {
      throw new Error(`Unknown PostgreSQL settings document: ${name}`);
    }
    await client.query(`
      INSERT INTO phlapz_settings (name, payload)
      VALUES ($1, $2::jsonb)
      ON CONFLICT (name) DO UPDATE SET
        payload = EXCLUDED.payload,
        updated_at = now()
    `, [name, JSON.stringify(payload)]);
  }

  async commit(context) {
    try {
      if (context.write) await this.persistChangedDocuments(context);
      await context.client.query('COMMIT');
    } catch (error) {
      await context.client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      context.client.release();
    }
  }

  async rollback(context) {
    try {
      await context.client.query('ROLLBACK');
    } finally {
      context.client.release();
    }
  }

  async close() {
    if (this.migrationPool === this.pool) {
      await this.pool.end();
      return;
    }
    const pools = [this.pool];
    if (this.migrationPool) pools.push(this.migrationPool);
    await Promise.all(pools.map((pool) => pool.end()));
  }
}

module.exports = { DOCUMENT_DEFAULTS, PostgresStore };
