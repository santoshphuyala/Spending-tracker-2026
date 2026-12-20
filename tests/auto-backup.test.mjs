import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CONFIG_KEY,
  LAST_FINGERPRINT_KEY,
  MAX_SNAPSHOT_BYTES,
  backupFilename,
  createBackupManager,
  createSnapshot,
  normalizeConfig,
} from '../web/auto-backup.js';
import { isAutoBackupFilename } from '../web/native-bridge.js';

class MemoryStorage {
  constructor(initial = {}) { this.values = new Map(Object.entries(initial)); }
  get length() { return this.values.size; }
  key(index) { return [...this.values.keys()][index] ?? null; }
  getItem(key) { return this.values.has(key) ? this.values.get(key) : null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}

function fakeNative(overrides = {}) {
  const writes = [];
  return {
    writes,
    capabilities: { desktop: false, android: false, browser: true },
    getBackupDir: async () => null,
    pickBackupDir: async () => null,
    clearBackupDir: async () => {},
    writeBackup: async (filename, content, keep) => {
      writes.push({ filename, content, keep });
      return filename;
    },
    pruneBackups: async () => {},
    ...overrides,
  };
}

function managerFor(native, storage, extra = {}) {
  let time = new Date('2026-12-20T03:00:00.000Z').getTime();
  return createBackupManager({
    native,
    storage,
    indexedDB: null,
    now: () => new Date(time),
    advance: (milliseconds) => { time += milliseconds; },
    timers: { setTimeout: () => 1, clearTimeout: () => {} },
    ...extra,
  });
}

test('configuration defaults and limits match each runtime', () => {
  assert.equal(normalizeConfig({}, { capabilities: { desktop: true } }).destination, 'native');
  assert.equal(normalizeConfig({}, { capabilities: { android: true } }).destination, 'documents');
  assert.equal(normalizeConfig({}, { capabilities: {} }).destination, 'downloads');
  assert.deepEqual(normalizeConfig({ interval: 'hourly', keep: 100 }, { capabilities: {} }), {
    enabled: false,
    interval: '1h',
    destination: 'downloads',
    keep: 60,
  });
  assert.equal(normalizeConfig({ keep: 1 }, { capabilities: {} }).keep, 30);
});

test('automatic filenames are timestamped and match the native validator', () => {
  const filename = backupFilename(new Date('2026-12-20T03:27:47.123Z'));
  assert.equal(filename, 'kharcha-auto-2026-12-20T03-27-47-123Z.json');
  assert.equal(isAutoBackupFilename(filename), true);
  assert.equal(isAutoBackupFilename('kharcha-backup-manual.json'), false);
  assert.equal(isAutoBackupFilename('../kharcha-auto-2026-12-20T03-27-47-123Z.json'), false);
});

test('snapshots include raw storage and restore-compatible fields without self-noise', async () => {
  const storage = new MemoryStorage({
    kharcha_pro_tx_v3: '[{"id":"tx-1","amount":12}]',
    kharcha_pro_shop_v3: '[]',
    unrelated: 'keep me',
  });
  const first = await createSnapshot({ storage, indexedDB: null, now: () => new Date('2026-12-20T03:00:00Z') });
  assert.equal(first.data.tx[0].id, 'tx-1');
  assert.equal(first.data.localStorage.unrelated, 'keep me');
  assert.equal(first.data.developer, 'Santosh Phuyal');
  storage.setItem(LAST_FINGERPRINT_KEY, 'bookkeeping');
  const second = await createSnapshot({ storage, indexedDB: null, now: () => new Date('2026-12-21T03:00:00Z') });
  assert.equal(first.fingerprintInput, second.fingerprintInput);
  assert.equal(second.data.localStorage[LAST_FINGERPRINT_KEY], 'bookkeeping');
});

test('IndexedDB records and blobs are included in snapshots', async () => {
  const request = (result) => {
    const value = { result };
    queueMicrotask(() => value.onsuccess?.());
    return value;
  };
  const database = {
    objectStoreNames: ['tx'],
    transaction: () => ({
      objectStore: () => ({
        getAll: () => request([{ id: 'tx-1', blob: new Blob(['hello'], { type: 'text/plain' }) }]),
        getAllKeys: () => request(['tx-1']),
      }),
    }),
    close: () => {},
  };
  const idb = {
    databases: async () => [{ name: 'kharcha' }],
    open: () => request(database),
  };
  const snapshot = await createSnapshot({ storage: null, indexedDB: idb });
  const record = snapshot.data.indexedDB.databases.kharcha.tx[0];
  assert.equal(record.key, 'tx-1');
  assert.equal(record.value.blob.__kharchaType, 'Blob');
  assert.equal(record.value.blob.data, 'aGVsbG8=');
  const omitted = await createSnapshot({ storage: null, indexedDB: idb, omitHeavy: true });
  assert.equal(omitted.data.indexedDB.databases.kharcha.tx[0].value.blob.omitted, true);
  assert.equal(omitted.omittedHeavy, true);
});

test('snapshots include app-owned files and omit their payloads when requested', async () => {
  const native = {
    readAppFiles: async ({ omitHeavy }) => ({
      available: true,
      omitted: omitHeavy,
      errors: [],
      files: [{
        __kharchaType: 'File',
        path: 'data/nested/note.txt',
        size: 5,
        mtime: 123,
        ...(omitHeavy ? { omitted: true } : { encoding: 'base64', data: 'aGVsbG8=' }),
      }],
    }),
  };
  const first = await createSnapshot({ storage: null, indexedDB: null, native });
  assert.equal(first.data.files.available, true);
  assert.equal(first.data.files.files[0].path, 'data/nested/note.txt');
  assert.equal(first.data.files.files[0].data, 'aGVsbG8=');
  assert.equal(first.omittedHeavy, false);
  const second = await createSnapshot({ storage: null, indexedDB: null, native, omitHeavy: true });
  assert.equal(second.data.files.files[0].omitted, true);
  assert.equal(second.data.files.files[0].data, undefined);
  assert.equal(second.omittedHeavy, true);
});

test('automatic backups skip unchanged data but manual backups still write', async () => {
  const storage = new MemoryStorage({ kharcha_pro_tx_v3: '[]' });
  const native = fakeNative();
  let time = new Date('2026-12-20T03:00:00.000Z').getTime();
  const manager = createBackupManager({
    native,
    storage,
    indexedDB: null,
    now: () => new Date(time),
    timers: { setTimeout: () => 1, clearTimeout: () => {} },
  });
  await manager.updateConfig({ enabled: true, interval: '1h', destination: 'downloads' });
  await manager.runBackup({ manual: true });
  assert.equal(native.writes.length, 1);
  time += 1000;
  const unchanged = await manager.runBackup();
  assert.equal(unchanged.reason, 'unchanged');
  assert.equal(native.writes.length, 1);
  await manager.runBackup({ manual: true });
  assert.equal(native.writes.length, 2);
  storage.setItem('kharcha_pro_tx_v3', '[{"id":"new"}]');
  time += 1000;
  await manager.runBackup();
  assert.equal(native.writes.length, 3);
});

test('oversized snapshots retry once without heavy blobs', async () => {
  const storage = new MemoryStorage();
  const native = fakeNative();
  let calls = 0;
  const manager = createBackupManager({
    native,
    storage,
    indexedDB: null,
    now: () => new Date('2026-12-20T03:00:00.000Z'),
    timers: { setTimeout: () => 1, clearTimeout: () => {} },
    snapshotFactory: async ({ omitHeavy = false }) => {
      calls += 1;
      return calls === 1
        ? { bytes: MAX_SNAPSHOT_BYTES + 1, omitHeavy, omittedHeavy: false, content: 'large', fingerprintInput: 'large' }
        : { bytes: 100, omitHeavy, omittedHeavy: true, content: 'small', fingerprintInput: 'small' };
    },
  });
  const result = await manager.runBackup({ manual: true });
  assert.equal(calls, 2);
  assert.equal(result.written, true);
  assert.equal(result.omittedHeavy, true);
  assert.equal(native.writes[0].content, 'small');
});

test('settings are persisted in localStorage', async () => {
  const storage = new MemoryStorage();
  const manager = managerFor(fakeNative(), storage);
  await manager.updateConfig({ enabled: true, interval: '6h', destination: 'downloads', keep: 30 });
  const saved = JSON.parse(storage.getItem(CONFIG_KEY));
  assert.equal(saved.enabled, true);
  assert.equal(saved.interval, '6h');
  assert.equal(saved.keep, 30);
});
