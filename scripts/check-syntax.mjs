import { spawnSync } from 'node:child_process';

const files = [
  'web/native-bridge.js',
  'web/auto-backup.js',
  'web/arithmetic.js',
  'web/import-validation.js',
  'web/frontend.js',
  'web/react-components.js',
  'scripts/build-html.mjs',
  'scripts/check-syntax.mjs',
  'scripts/verify-capacitor.mjs',
];
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status || 1);
  console.log(`Syntax OK: ${file}`);
}
