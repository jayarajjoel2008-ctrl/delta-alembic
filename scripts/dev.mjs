import { spawn } from 'node:child_process';
import path from 'node:path';

const rootDir = path.resolve(import.meta.dirname, '..');
const backendDir = path.join(rootDir, 'backend');
const frontendDir = path.join(rootDir, 'frontend');

const tsxCli = path.join(backendDir, 'node_modules', 'tsx', 'dist', 'cli.mjs');
const viteCli = path.join(frontendDir, 'node_modules', 'vite', 'bin', 'vite.js');

const children = [
  spawn(process.execPath, [tsxCli, 'watch', 'src/index.ts'], {
    cwd: backendDir,
    stdio: ['ignore', 'inherit', 'inherit'],
  }),
  spawn(process.execPath, [viteCli, '--port=3000', '--host=0.0.0.0'], {
    cwd: frontendDir,
    stdio: ['ignore', 'inherit', 'inherit'],
  }),
];

let shuttingDown = false;
function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGTERM');
    }
  }
  process.exit(code);
}

for (const child of children) {
  child.on('exit', (code) => {
    if (!shuttingDown && code && code !== 0) {
      shutdown(code);
    }
  });
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
