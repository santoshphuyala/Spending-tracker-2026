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

// `cap sync` regenerates capacitor.build.gradle, so core must live in app/build.gradle.
const appGradle = await readFile('android/app/build.gradle', 'utf8');
if (!appGradle.includes("implementation project(':capacitor-android')")) {
  throw new Error('Capacitor core is missing from android/app/build.gradle');
}
const settingsGradle = await readFile('android/capacitor.settings.gradle', 'utf8');
if (!settingsGradle.includes("include ':capacitor-android'")) {
  throw new Error('Capacitor core project is missing from android/capacitor.settings.gradle');
}
console.log(`Capacitor plugins and core verified: ${[...packages].sort().join(', ')}`);
