import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

if (process.env.ARTISANFLOW_BUILDING === '1' || process.env.SKIP_POSTINSTALL === '1') {
  process.exit(0);
}

const root = process.cwd();

function run(cmd, extraEnv = {}) {
  console.log(`\n[build] > ${cmd}`);
  execSync(cmd, {
    cwd: root,
    stdio: 'inherit',
    env: {
      ...process.env,
      ARTISANFLOW_BUILDING: '1',
      ...extraEnv,
    },
  });
}

// 1. Ensure devDependencies (tsc, vite) install even when NODE_ENV=production on Render
run('npm install --prefix server --include=dev --no-audit --no-fund');
run('npm install --prefix apps/web --include=dev --no-audit --no-fund');

// 2. Compile backend TypeScript -> server/dist/server.js
run('npm --prefix server run build');

// 3. Build frontend bundle in live mode -> apps/web/dist/index.html
const existingMemOpt = process.env.NODE_OPTIONS ? `${process.env.NODE_OPTIONS} ` : '';
run('npm --prefix apps/web run build', {
  VITE_API_MODE: process.env.VITE_API_MODE || 'live',
  NODE_OPTIONS: `${existingMemOpt}--max-old-space-size=460`,
});

const serverEntry = path.join(root, 'server', 'dist', 'server.js');
const webEntry = path.join(root, 'apps', 'web', 'dist', 'index.html');
if (!fs.existsSync(serverEntry)) {
  throw new Error(`Build completed but missing ${serverEntry}`);
}
if (!fs.existsSync(webEntry)) {
  throw new Error(`Build completed but missing ${webEntry}`);
}
console.log(`\n[build] Verified artifacts:\n - ${serverEntry}\n - ${webEntry}`);
