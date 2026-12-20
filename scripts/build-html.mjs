import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => readFile(path.join(root, name), 'utf8');
const replaceOnce = (value, search, replacement, label) => {
  const first = value.indexOf(search);
  if (first < 0) throw new Error(`Could not find ${label}`);
  if (value.indexOf(search, first + search.length) >= 0) throw new Error(`Ambiguous ${label}`);
  return value.slice(0, first) + replacement + value.slice(first + search.length);
};
const scriptSafe = (code) => code.replace(/<\/script/gi, '<\\/script');

const [template, components, styles] = await Promise.all([
  read('web/template.html'),
  read('web/react-components.js'),
  read('web/backup-styles.css'),
]);
const frontendResult = await build({
  entryPoints: [path.join(root, 'web/frontend.js')],
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  target: ['es2020'],
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'warning',
});
const frontend = frontendResult.outputFiles[0].text;
// Parse the generated browser bundle and the bundle-scope React components
// before writing any deliverable.
new Function(frontend);
new Function(components);

let html = replaceOnce(
  template,
  '<head>',
  `<head>\n    <meta name="author" content="Santosh Phuyal" />\n    <meta name="developer" content="Santosh Phuyal" />\n    <meta name="copyright" content="Copyright © 2026 Santosh Phuyal. All rights reserved." />\n    <meta name="application-name" content="Kharcha Tracker" />`,
  'document head',
);
html = replaceOnce(
  html,
  '</head>',
  `<style id="kharcha-backup-styles">\n${styles}\n</style>\n  </head>`,
  'style insertion point',
);
html = replaceOnce(
  html,
  '<div id="root"></div>',
  `<div id="root"></div>\n  <!-- Shared native bridge and automatic backup. Developer: Santosh Phuyal. -->\n  <script>${scriptSafe(frontend)}</script>`,
  'root element',
);
html = replaceOnce(
  html,
  'const hy=',
  `${components}\nconst hy=`,
  'More screen component insertion point',
);
html = replaceOnce(
  html,
  'c.jsxs("div",{className:"bg-emerald-50 dark:bg-emerald-950/30 rounded-2xl p-4 border border-emerald-200/60',
  'c.jsx(KharchaBackupPanel,{key:"kharcha-backup-panel"}),c.jsxs("div",{className:"bg-emerald-50 dark:bg-emerald-950/30 rounded-2xl p-4 border border-emerald-200/60',
  'backup card insertion point',
);
html = replaceOnce(
  html,
  'c.jsx(ly,{activeTab:G,lang:y.language,onTabChange:C,onOpenAddModal:()=>f("expense")})',
  'c.jsx(ly,{activeTab:G,lang:y.language,onTabChange:C,onOpenAddModal:()=>f("expense")}),c.jsx(KharchaAttribution,{key:"kharcha-attribution"})',
  'attribution insertion point',
);

await Promise.all([
  mkdir(path.join(root, 'dist'), { recursive: true }),
  mkdir(path.join(root, 'android/app/src/main/assets'), { recursive: true }),
]);
await Promise.all([
  writeFile(path.join(root, 'index.html'), html),
  writeFile(path.join(root, 'dist/index.html'), html),
  writeFile(path.join(root, 'android/app/src/main/assets/index.html'), html),
]);
console.log(`Built all-in-one HTML (${Buffer.byteLength(html)} bytes) for browser, Tauri, and Capacitor.`);
