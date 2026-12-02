const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const dotenv = require('dotenv');

const envPath = path.resolve(process.env.PHLAPZ_TEST_ENV_FILE || '.env.pgtest');
const fileConfig = fs.existsSync(envPath)
  ? dotenv.parse(fs.readFileSync(envPath))
  : {};
const connectionString = process.env.PHLAPZ_TEST_DATABASE_URL
  || fileConfig.PHLAPZ_TEST_DATABASE_URL
  || fileConfig.DATABASE_URL;
if (!connectionString) {
  throw new Error('Configure a test database in .env.pgtest or PHLAPZ_TEST_DATABASE_URL.');
}

const parsedConnection = new URL(connectionString);
const databaseName = decodeURIComponent(parsedConnection.pathname.slice(1));
if (!databaseName.toLowerCase().includes('test')) {
  throw new Error('Local PostgreSQL test migrations only run against a database whose name contains "test".');
}
const localHosts = new Set(['127.0.0.1', 'localhost', '::1']);
if (!localHosts.has(parsedConnection.hostname) && process.env.PHLAPZ_ALLOW_REMOTE_TEST_DATABASE !== '1') {
  throw new Error('Refusing to apply local test migrations to a remote database without explicit test-database approval.');
}

const result = spawnSync(process.execPath, [path.join(__dirname, 'migrate-database.js')], {
  cwd: path.join(__dirname, '..'),
  env: {
    ...process.env,
    DATABASE_URL: connectionString,
    DATABASE_MIGRATION_URL: connectionString,
    DATABASE_SSL: process.env.PHLAPZ_TEST_DATABASE_SSL || fileConfig.DATABASE_SSL || 'false',
    DATABASE_MIGRATION_SSL: process.env.PHLAPZ_TEST_DATABASE_SSL || fileConfig.DATABASE_SSL || 'false'
  },
  stdio: 'inherit'
});

if (result.error) throw result.error;
process.exitCode = result.status === null ? 1 : result.status;
