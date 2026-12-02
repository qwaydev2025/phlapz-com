require('dotenv').config();

const path = require('node:path');
const { PostgresStore } = require('../lib/postgres-store');

async function main() {
  const isProduction = process.env.NODE_ENV === 'production' || process.env.RENDER === 'true';
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('Set DATABASE_URL to a private PostgreSQL database before running migrations.');
  }
  const migrationConnectionString = process.env.DATABASE_MIGRATION_URL;
  if (isProduction && !migrationConnectionString) {
    throw new Error('DATABASE_MIGRATION_URL must be configured for production migrations.');
  }

  const store = new PostgresStore({
    connectionString,
    migrationConnectionString: migrationConnectionString || connectionString,
    requireSeparateMigrationUser: isProduction,
    ssl: process.env.DATABASE_SSL === 'true',
    migrationSsl: process.env.DATABASE_MIGRATION_SSL === undefined
      ? process.env.DATABASE_SSL === 'true'
      : process.env.DATABASE_MIGRATION_SSL === 'true',
    migrationsDirectory: path.join(__dirname, '..', 'migrations')
  });
  try {
    const migrations = await store.migrate();
    console.log(JSON.stringify({ migrations }, null, 2));
  } finally {
    await store.close();
  }
}

main().catch((error) => {
  console.error('[Database migrations] Failed:', error.message);
  process.exitCode = 1;
});
