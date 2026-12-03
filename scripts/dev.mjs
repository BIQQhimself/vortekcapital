import { spawn } from 'node:child_process';

const children = [
  spawn(process.execPath, ['server/index.ts', '--watch'], { stdio: 'inherit', env: { ...process.env, PORT: '12001' } }),
  spawn('npx', ['vite', '--port', '12000', '--strictPort'], { stdio: 'inherit', env: process.env }),
];

const shutdown = () => {
  for (const child of children) child.kill('SIGTERM');
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
for (const child of children) child.on('exit', (code) => {
  if (code !== 0) shutdown();
});
