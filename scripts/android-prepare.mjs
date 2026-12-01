import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync, readdirSync, renameSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
for (const args of [['tsc','--noEmit'],['vite','build','--config','vite.apk.config.ts']]) {
  const result = spawnSync(process.execPath, ['node_modules/' + (args[0] === 'tsc' ? 'typescript/bin/tsc' : 'vite/bin/vite.js'), ...args.slice(1)], {
    cwd: root, stdio: 'inherit', env: { ...process.env, VITE_MOBILE_APP: 'true' },
  });
  if (result.status !== 0) process.exit(result.status || 1);
}
renameSync(new URL('../dist-mobile/index.apk.html',import.meta.url),new URL('../dist-mobile/index.html',import.meta.url));
// Public homepage photographs are not used by the portal-only APK.
for (const file of readdirSync(new URL('../dist-mobile/images/', import.meta.url))) {
  if (!['school-logo.jpeg','dashboard-campus.svg'].includes(file)) rmSync(new URL('../dist-mobile/images/' + file, import.meta.url));
}
const assets = new URL('../android/app/src/main/assets/web/', import.meta.url);
rmSync(assets, { recursive: true, force: true });
mkdirSync(assets, { recursive: true });
cpSync(new URL('../dist-mobile/', import.meta.url), assets, { recursive: true });
console.log('Android portal assets prepared for https://www.openmindspublicschool.in');
