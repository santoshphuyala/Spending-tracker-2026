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

const packageJson = JSON.parse(await readFile('package.json', 'utf8'));
const declaredPackages = { ...packageJson.dependencies, ...packageJson.devDependencies };
const capacitorPackages = [
  '@capacitor/android',
  '@capacitor/cli',
  '@capacitor/clipboard',
  '@capacitor/core',
  '@capacitor/filesystem',
];
const coreMajor = Number.parseInt(declaredPackages['@capacitor/core'], 10);
for (const name of capacitorPackages) {
  const major = Number.parseInt(declaredPackages[name], 10);
  if (!Number.isInteger(major) || major !== coreMajor) {
    throw new Error(`${name} must use the same major version as @capacitor/core`);
  }
}

// `cap sync` regenerates capacitor.build.gradle, so core must live in app/build.gradle.
const appGradle = await readFile('android/app/build.gradle', 'utf8');
if (!appGradle.includes("implementation project(':capacitor-android')")) {
  throw new Error('Capacitor core is missing from android/app/build.gradle');
}
if (!/compileSdk\s+36\b/.test(appGradle) || !appGradle.includes('JavaVersion.VERSION_21')) {
  throw new Error('Capacitor 8 requires compile SDK 36 and Java 21 settings in android/app/build.gradle');
}
const rootGradle = await readFile('android/build.gradle', 'utf8');
if (!rootGradle.includes("version '8.13.0'")) {
  throw new Error('Android Gradle Plugin must be pinned to 8.13.0');
}
const settingsGradle = await readFile('android/capacitor.settings.gradle', 'utf8');
if (!settingsGradle.includes("include ':capacitor-android'")) {
  throw new Error('Capacitor core project is missing from android/capacitor.settings.gradle');
}
console.log(`Capacitor plugins and core verified: ${[...packages].sort().join(', ')}`);
