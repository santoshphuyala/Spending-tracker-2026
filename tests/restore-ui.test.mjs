import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { JSDOM, VirtualConsole } from 'jsdom';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

test('full backup restore updates transactions, shopping, wishlist, categories, accounts, and settings', async () => {
  const alerts = [];
  const virtualConsole = new VirtualConsole();
  const dom = new JSDOM(html, {
    url: 'https://kharcha.local/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole,
    beforeParse(window) {
      window.alert = (message) => alerts.push(String(message));
      window.confirm = () => true;
    },
  });

  try {
    const { window } = dom;
    await new Promise((resolve) => setTimeout(resolve, 1200));
    const more = [...window.document.querySelectorAll('button')]
      .find((button) => button.textContent.trim() === 'More');
    assert.ok(more, 'More screen should be available');
    more.click();
    await new Promise((resolve) => setTimeout(resolve, 200));

    const exports = [];
    window.KharchaAndroid.saveFile = (filename, content, mimeType) => exports.push({ filename, content, mimeType });
    const exportButton = [...window.document.querySelectorAll('button')]
      .find((button) => button.textContent.trim() === 'Export JSON');
    assert.ok(exportButton, 'Manual JSON export should be available');
    exportButton.click();
    const manualBackup = JSON.parse(exports[0].content);
    assert.equal(manualBackup.v, 2);
    assert.ok(Array.isArray(manualBackup.categories));
    assert.ok(Array.isArray(manualBackup.accounts));
    assert.equal(Object.hasOwn(manualBackup.settings, 'passcode'), false);
    assert.equal(Object.hasOwn(manualBackup.settings, 'passcodeEnabled'), false);

    let payload = {
      app: 'kharcha-pro-nepal',
      v: 2,
      tx: [{ id: 'restore-tx', type: 'expense', amount: 42, date: '2026-12-20', notes: 'Restored' }],
      shop: [{ id: 'restore-shop', name: 'Rice', qty: 1, price: 100 }],
      wish: [{ id: 'restore-wish', name: 'Bicycle' }],
      settings: { language: 'ne', currency: 'Rs', passcode: '1234', passcodeEnabled: true },
      categories: [{ id: 'restore-cat', name: 'Food', type: 'expense' }],
      accounts: [{ id: 'restore-account', name: 'Cash', initialBalance: 0 }],
    };
    let restoreCompleted;
    window.HTMLInputElement.prototype.click = function clickFilePicker() {
      if (this.type === 'file' && this.accept === '.json') {
        Object.defineProperty(this, 'files', {
          configurable: true,
          value: [{ text: async () => JSON.stringify(payload) }],
        });
        restoreCompleted = this.onchange();
      }
    };

    const restore = [...window.document.querySelectorAll('button')]
      .find((button) => button.textContent.trim() === 'Restore JSON');
    assert.ok(restore, 'Restore control should be available');
    restore.click();
    await restoreCompleted;

    assert.deepEqual(JSON.parse(window.localStorage.getItem('kharcha_pro_tx_v3')), payload.tx);
    assert.deepEqual(JSON.parse(window.localStorage.getItem('kharcha_pro_shop_v3')), payload.shop);
    assert.deepEqual(JSON.parse(window.localStorage.getItem('kharcha_pro_wish_v3')), payload.wish);
    assert.deepEqual(JSON.parse(window.localStorage.getItem('kharcha_pro_cat_v3')), payload.categories);
    assert.deepEqual(JSON.parse(window.localStorage.getItem('kharcha_pro_acc_v3')), payload.accounts);
    const restoredSettings = JSON.parse(window.localStorage.getItem('kharcha_pro_set_v3'));
    assert.equal(restoredSettings.language, 'ne');
    assert.equal(restoredSettings.passcodeEnabled, false, 'PIN state is kept local, not imported');
    assert.equal(alerts.at(-1), 'Restore complete');

    const savedTransactions = window.localStorage.getItem('kharcha_pro_tx_v3');
    payload = { ...payload, tx: [{ id: 'must-not-commit', type: 'expense', amount: 9, date: '2026-12-21' }] };
    const originalSetItem = window.Storage.prototype.setItem;
    window.Storage.prototype.setItem = function setItemWithQuotaFailure(key, value) {
      if (key === 'kharcha_pro_acc_v3') throw new Error('quota exceeded');
      return originalSetItem.call(this, key, value);
    };
    const restoreAgain = [...window.document.querySelectorAll('button')]
      .find((button) => button.textContent.trim() === 'Restore JSON');
    assert.ok(restoreAgain);
    restoreAgain.click();
    await restoreCompleted;
    assert.equal(window.localStorage.getItem('kharcha_pro_tx_v3'), savedTransactions, 'a failed multi-key restore rolls back earlier writes');
    assert.match(alerts.at(-1), /could not be saved/);
  } finally {
    dom.window.close();
  }
});
