const { spawnSync } = require('node:child_process');

const stopped = spawnSync('docker', ['stop', 'phlapz-pg-milestone'], {
  encoding: 'utf8',
  stdio: 'ignore'
});

if (stopped.error) throw stopped.error;
if (stopped.status !== 0) {
  throw new Error('Unable to stop the PostgreSQL test container. It may already be stopped.');
}

console.log('Stopped the PostgreSQL test container. Its named volume and ignored .env.pgtest file were preserved.');
