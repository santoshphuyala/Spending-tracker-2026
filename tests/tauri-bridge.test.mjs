import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { JSDOM, VirtualConsole } from 'jsdom';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

test('Tauri runtime exposes the native backup commands through IPC', async () => {
  const calls = [];
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (error) => {
    if (!String(error.message).includes('Could not parse CSS')) errors.push(error.message);
  });
  const dom = new JSDOM(html, {
    url: 'tauri://localhost/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole,
    beforeParse(window) {
      window.alert = () => {};
      window.confirm = () => true;
      window.__TAURI_INTERNALS__ = {
        invoke: async (command, args) => {
          calls.push({ command, args });
          if (command === 'backup_dir') return 'C:\\KharchaBackups';
          if (command === 'pick_backup_dir') return 'D:\\Sync\\Kharcha';
          return 'ok';
        },
        transformCallback: () => 1,
        unregisterCallback: () => {},
      };
    },
  });
  try {
    const { window } = dom;
    await new Promise((resolve) => setTimeout(resolve, 1200));
    assert.equal(window.KharchaNative.capabilities.desktop, true);
    assert.equal(window.KharchaNative.capabilities.android, false);
    const filename = 'kharcha-auto-2026-12-20T03-27-47-123Z.json';
    await window.KharchaNative.writeBackup(filename, '{"ok":true}', 45);
    await window.KharchaNative.pickBackupDir();
    const write = calls.find((call) => call.command === 'write_backup');
    assert.deepEqual(JSON.parse(JSON.stringify(write.args)), { filename, content: '{"ok":true}', keep: 45 });
    assert.ok(calls.some((call) => call.command === 'pick_backup_dir'));
    assert.ok(calls.some((call) => call.command === 'backup_dir'));
    assert.deepEqual(errors, []);
  } finally {
    dom.window.close();
  }
});
