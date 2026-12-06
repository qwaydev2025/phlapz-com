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
  throw new Error('Set PHLAPZ_TEST_DATABASE_URL or configure the test database in .env.pgtest.');
}

const parsedConnection = new URL(connectionString);
const databaseName = decodeURIComponent(parsedConnection.pathname.slice(1));
if (!databaseName.toLowerCase().includes('test')) {
  throw new Error('PostgreSQL integration tests only run against a database whose name contains "test".');
}
const localHosts = new Set(['127.0.0.1', 'localhost', '::1']);
if (!localHosts.has(parsedConnection.hostname) && process.env.PHLAPZ_ALLOW_REMOTE_TEST_DATABASE !== '1') {
  throw new Error('Refusing to run PostgreSQL integration tests against a remote database without explicit test-database approval.');
}
const localDockerContainer = parsedConnection.hostname === '127.0.0.1'
  && parsedConnection.port === '55432'
  ? 'phlapz-pg-milestone' : undefined;
const result = spawnSync(process.execPath, ['--test', path.join('test', 'postgres.integration.test.js')], {
  cwd: path.join(__dirname, '..'),
  env: {
    ...process.env,
    DATABASE_URL: '',
    PHLAPZ_TEST_DATABASE_URL: connectionString,
    PHLAPZ_POSTGRES_CONTAINER: process.env.PHLAPZ_POSTGRES_CONTAINER || localDockerContainer || '',
    PHLAPZ_REQUIRE_POSTGRES_TESTS: '1'
  },
  stdio: 'inherit'
});

if (result.error) throw result.error;
process.exitCode = result.status === null ? 1 : result.status;
