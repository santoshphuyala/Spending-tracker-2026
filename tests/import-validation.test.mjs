import assert from 'node:assert/strict';
import test from 'node:test';

import { validateBackupImport } from '../web/import-validation.js';

const transactions = [{ id: 'tx-1', type: 'expense', date: '2026-12-20', amount: 125.5 }];
const categories = [{ id: 'cat-food', name: 'Food', type: 'expense' }];
const accounts = [{ id: 'acc-cash', name: 'Cash', initialBalance: 0 }];

test('validates and restores every field from a current full backup', () => {
  const result = validateBackupImport({
    app: 'kharcha-pro-nepal',
    v: 2,
    tx: transactions,
    shop: [{ id: 'shop-1', name: 'Rice', qty: 1, price: 100 }],
    wish: [{ id: 'wish-1', name: 'Bicycle' }],
    settings: { language: 'ne', passcode: '1234', passcodeEnabled: true },
    categories,
    accounts,
  });

  assert.equal(result.tx[0].amount, 125.5);
  assert.equal(result.shop[0].name, 'Rice');
  assert.equal(result.wish[0].name, 'Bicycle');
  assert.deepEqual(result.categories, categories);
  assert.deepEqual(result.accounts, accounts);
  assert.deepEqual(result.settings, { language: 'ne' });
});

test('reads restore-compatible data from raw localStorage snapshot entries', () => {
  const result = validateBackupImport({
    tx: transactions,
    localStorage: {
      kharcha_pro_set_v3: JSON.stringify({ language: 'en', passcode: 'hidden' }),
      kharcha_pro_cat_v3: JSON.stringify(categories),
      kharcha_pro_acc_v3: JSON.stringify(accounts),
    },
  });

  assert.deepEqual(result.settings, { language: 'en' });
  assert.deepEqual(result.categories, categories);
  assert.deepEqual(result.accounts, accounts);
});

test('accepts legacy transaction-only exports without overwriting optional app state', () => {
  const result = validateBackupImport({ transactions, shop: [], wishlist: [] });
  assert.deepEqual(result.tx, transactions);
  assert.deepEqual(result.shop, []);
  assert.deepEqual(result.wish, []);
  assert.equal(Object.hasOwn(result, 'settings'), false);
  assert.equal(Object.hasOwn(result, 'accounts'), false);
});

test('reports archive-only IndexedDB and app-file content so restore is not overstated', () => {
  const result = validateBackupImport({
    tx: transactions,
    indexedDB: {
      available: true,
      databases: { kharcha: { records: [{ key: 'record-1', value: { amount: 3 } }] } },
    },
    files: {
      available: true,
      files: [{ __kharchaType: 'File', path: 'data/note.txt', size: 5, encoding: 'base64', data: 'aGVsbG8=' }],
      errors: [],
    },
    omittedHeavyBlobs: true,
  });
  assert.equal(result.warnings.length, 3);
  assert.match(result.warnings.join(' '), /IndexedDB records remain/);
  assert.match(result.warnings.join(' '), /App-owned files remain/);
  assert.match(result.warnings.join(' '), /heavy data was omitted/);
});

test('rejects malformed structures and invalid financial records instead of dropping them', () => {
  assert.throws(() => validateBackupImport([]), /JSON object/);
  assert.throws(() => validateBackupImport({ tx: {} }), /transaction list/);
  assert.throws(() => validateBackupImport({ tx: [{ date: '2026-12-20', amount: 'oops' }] }), /invalid amount/);
  assert.throws(() => validateBackupImport({ v: 99, tx: transactions }), /not supported/);
  assert.throws(() => validateBackupImport({ tx: transactions, settings: [] }), /settings data/);
  assert.throws(() => validateBackupImport({ tx: transactions, accounts: [{ name: 'Cash' }] }), /missing an ID/);
  assert.throws(() => validateBackupImport({ tx: transactions, accounts: [] }), /cannot be empty/);
});
