const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const envPath = path.join(root, '.env.pgtest');
const containerName = 'phlapz-pg-milestone';
const volumeName = 'phlapz-pg-milestone-data';

function runDocker(args, options = {}) {
  const result = spawnSync('docker', args, {
    cwd: root,
    encoding: 'utf8',
    ...options
  });
  if (result.error) throw result.error;
  return result;
}

function failIfUnreachable() {
  const result = runDocker(['version', '--format', '{{.Server.Version}}']);
  if (result.status !== 0 || !result.stdout.trim()) {
    throw new Error('Docker Desktop is not running or its engine is unavailable.');
  }
}

async function waitForDatabase() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const ready = runDocker([
      'exec', containerName, 'pg_isready',
      '--username', 'phlapz_test',
      '--dbname', 'phlapz_test'
    ], { stdio: 'ignore' });
    if (ready.status === 0) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('PostgreSQL container started but did not become ready within 30 seconds.');
}

async function main() {
  failIfUnreachable();

  const container = runDocker(['container', 'inspect', containerName, '--format', '{{.State.Running}}']);
  if (container.status === 0) {
    if (container.stdout.trim() !== 'true') {
      const start = runDocker(['start', containerName]);
      if (start.status !== 0) throw new Error('Unable to start the existing PostgreSQL test container.');
    }
    if (!fs.existsSync(envPath)) {
      throw new Error('The PostgreSQL test container exists but .env.pgtest is missing; refusing to replace credentials.');
    }
    await waitForDatabase();
    console.log('The localhost PostgreSQL test container is running.');
    return;
  }

  if (fs.existsSync(envPath)) {
    throw new Error('A .env.pgtest file exists without its container; inspect the saved test database before recreating anything.');
  }
  const volume = runDocker(['volume', 'inspect', volumeName]);
  if (volume.status === 0) {
    throw new Error('The PostgreSQL test volume already exists; inspect it before reusing or replacing it.');
  }

  const password = crypto.randomBytes(32).toString('hex');
  const contents = [
    `DATABASE_URL=postgresql://phlapz_test:${password}@127.0.0.1:55432/phlapz_test`,
    'DATABASE_SSL=false',
    ''
  ].join('\n');
  fs.writeFileSync(envPath, contents, { encoding: 'ascii', flag: 'wx', mode: 0o600 });

  const started = runDocker([
    'run',
    '--name', containerName,
    '--publish', '127.0.0.1:55432:5432',
    '--env', 'POSTGRES_USER=phlapz_test',
    '--env', 'POSTGRES_PASSWORD',
    '--env', 'POSTGRES_DB=phlapz_test',
    '--volume', `${volumeName}:/var/lib/postgresql/data`,
    '--detach',
    'postgres:16-alpine'
  ], {
    env: { ...process.env, POSTGRES_PASSWORD: password }
  });
  if (started.status !== 0) {
    throw new Error('Unable to create the PostgreSQL test container. Check Docker output and the local port.');
  }

  await waitForDatabase();
  console.log('Started PostgreSQL 16 bound to 127.0.0.1:55432.');
  console.log('A generated local credential was saved in ignored .env.pgtest; it was not printed.');
}

main().catch((error) => {
  console.error('[PostgreSQL test database]', error.message);
  process.exitCode = 1;
});
