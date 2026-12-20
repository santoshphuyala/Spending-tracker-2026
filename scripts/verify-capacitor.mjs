import { readFile } from 'node:fs/promises';

const pluginPath = 'android/app/src/main/assets/capacitor.plugins.json';
let plugins;
try {
  plugins = JSON.parse(await readFile(pluginPath, 'utf8'));
} catch (error) {
  throw new Error(`Run "npx cap sync android" first; cannot read ${pluginPath}: ${error.message}`);
}
const entries = Array.isArray(plugins) ? plugins : [];
const packages = new Set(entries.map((entry) => entry.pkg).filter(Boolean));
for (const required of ['@capacitor/filesystem', '@capacitor/clipboard']) {
  if (!packages.has(required)) throw new Error(`${required} is missing from ${pluginPath}`);
}
console.log(`Capacitor plugins verified: ${[...packages].sort().join(', ')}`);
