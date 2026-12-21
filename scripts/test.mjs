// Roda os testes contra um banco SQLite separado (test.db),
// sem tocar no banco de desenvolvimento.
import { spawnSync } from 'node:child_process';

const env = {
  ...process.env,
  NODE_ENV: 'test',
  DATABASE_URL: 'file:./test.db',
  JWT_SECRET: 'segredo-de-teste-com-pelo-menos-32-caracteres',
};

function run(command, args) {
  const result = spawnSync(command, args, {
    env,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run('npx', ['prisma', 'db', 'push', '--skip-generate']);
run('npx', ['tsx', '--test', 'tests/api.test.ts']);
