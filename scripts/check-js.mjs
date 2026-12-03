import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const frontendDir = path.resolve(import.meta.dirname, '..', 'frontend');
const require = createRequire(path.join(frontendDir, 'package.json'));
const esbuild = require('esbuild');

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walk(full));
    } else if (entry.name.endsWith('.js') || entry.name.endsWith('.jsx')) {
      out.push(full);
    }
  }
  return out;
}

const files = walk(frontendDir);
for (const file of files) {
  const code = fs.readFileSync(file, 'utf8');
  esbuild.transformSync(code, {
    loader: file.endsWith('.jsx') ? 'jsx' : 'js',
    jsx: 'preserve',
  });
}
console.log(`Checked ${files.length} JS/JSX files in frontend/ with zero syntax errors.`);
