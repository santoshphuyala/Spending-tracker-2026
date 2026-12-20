import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { JSDOM, VirtualConsole } from 'jsdom';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

test('all-in-one HTML renders and exposes backup controls in the existing More screen', async () => {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (error) => {
    if (!String(error.message).includes('Could not parse CSS')) errors.push(error.message);
  });
  const dom = new JSDOM(html, {
    url: 'https://kharcha.local/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole,
    beforeParse(window) {
      window.alert = () => {};
      window.confirm = () => true;
    },
  });
  try {
    const { window } = dom;
    await new Promise((resolve) => setTimeout(resolve, 1200));
    assert.ok(window.document.getElementById('root')?.children.length);
    assert.ok(window.KharchaNative);
    assert.ok(window.KharchaBackup);
    assert.match(window.document.querySelector('.kharcha-attribution')?.textContent || '', /Santosh Phuyal/);

    const more = [...window.document.querySelectorAll('button')].find((button) => button.textContent.trim() === 'More');
    assert.ok(more, 'More button should render');
    more.click();
    await new Promise((resolve) => setTimeout(resolve, 250));
    assert.equal(window.document.querySelectorAll('.kharcha-backup-panel').length, 1);
    const panel = window.document.querySelector('.kharcha-backup-panel');
    assert.match(panel.textContent, /Enable automatic backup/);
    assert.match(panel.textContent, /Every 30 minutes/);
    assert.match(panel.textContent, /Back up now/);
    assert.deepEqual(errors, []);
  } finally {
    dom.window.close();
  }
});
