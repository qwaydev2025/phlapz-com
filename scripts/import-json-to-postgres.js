require('dotenv').config();

const path = require('node:path');
const { PostgresStore } = require('../lib/postgres-store');

async function main() {
  const isProduction = process.env.NODE_ENV === 'production' || process.env.RENDER === 'true';
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('Set DATABASE_URL to a private PostgreSQL database before running the import.');
  }
  const migrationConnectionString = process.env.DATABASE_MIGRATION_URL;
  if (isProduction && !migrationConnectionString) {
    throw new Error('DATABASE_MIGRATION_URL must be configured for production imports.');
  }

  const apply = process.argv.includes('--apply');
  const dataDirectory = path.resolve(process.env.DATA_DIR || path.join(__dirname, '..', 'data'));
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
    await store.migrate();
    const result = await store.importJsonDocuments(dataDirectory, { apply });
    console.log(JSON.stringify({
      mode: apply ? 'apply' : 'dry-run',
      dataDirectory,
      documents: result.summary,
      applied: result.applied
    }, null, 2));
    if (!apply) {
      console.log('Dry run only. Re-run with --apply after reviewing the counts and verifying a protected source backup.');
    } else {
      console.log('Import committed. Source JSON files were left unchanged.');
    }
  } finally {
    await store.close();
  }
}

main().catch((error) => {
  console.error('[JSON import] Failed:', error.message);
  process.exitCode = 1;
});
