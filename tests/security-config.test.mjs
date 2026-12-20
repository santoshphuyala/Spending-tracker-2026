import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const [tauriConfig, androidManifest, html] = await Promise.all([
  readFile(new URL('../src-tauri/tauri.conf.json', import.meta.url), 'utf8'),
  readFile(new URL('../android/app/src/main/AndroidManifest.xml', import.meta.url), 'utf8'),
  readFile(new URL('../index.html', import.meta.url), 'utf8'),
]);

test('desktop CSP does not permit dynamic evaluation and Android disables OS app-data backup', () => {
  assert.doesNotMatch(tauriConfig, /unsafe-eval/);
  assert.match(androidManifest, /android:allowBackup="false"/);
});

test('Android declares a visible launcher activity and explicit launcher icons', () => {
  assert.match(androidManifest, /android:icon="@mipmap\/ic_launcher"/);
  assert.match(androidManifest, /android:name="\.MainActivity"[\s\S]*?android:exported="true"[\s\S]*?android:icon="@mipmap\/ic_launcher"/);
  assert.match(androidManifest, /android:name="android\.intent\.action\.MAIN"/);
  assert.match(androidManifest, /android:name="android\.intent\.category\.LAUNCHER"/);
  assert.match(androidManifest, /android:roundIcon="@mipmap\/ic_launcher_round"/);
});

test('generated app removes the default-PIN hint and hard-coded default PIN', () => {
  assert.doesNotMatch(html, /Hint: default PIN is/);
  assert.doesNotMatch(html, /passcode:"1234"/);
  assert.match(html, /convenience lock, not encryption/i);
});
