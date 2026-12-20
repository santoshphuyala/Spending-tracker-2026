import {
  BACKUP_DIRECTORY,
  downloadText,
  isAutoBackupFilename,
  nativeBridge,
} from './native-bridge.js';

export const CONFIG_KEY = 'kharcha_auto_backup_config_v1';
export const LAST_FINGERPRINT_KEY = 'kharcha_auto_backup_last_fingerprint_v1';
export const LAST_BACKUP_KEY = 'kharcha_auto_backup_last_at_v1';
export const LAST_ATTEMPT_KEY = 'kharcha_auto_backup_last_attempt_at_v1';
export const MAX_SNAPSHOT_BYTES = 32 * 1024 * 1024;
export const HEAVY_BLOB_BYTES = 4 * 1024 * 1024;
export const DEVELOPER = 'Santosh Phuyal';
export const COPYRIGHT = 'Copyright © 2026 Santosh Phuyal. All rights reserved.';

export const INTERVALS = Object.freeze({
  '30m': 30 * 60 * 1000,
  '1h': 60 * 60 * 1000,
  '6h': 6 * 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
});

export const DEFAULT_CONFIG = Object.freeze({
  enabled: false,
  interval: '24h',
  destination: 'auto',
  keep: 45,
});

const COMPATIBILITY_KEYS = {
  'kharcha_pro_tx_v3': 'tx',
  'kharcha_pro_shop_v3': 'shop',
  'kharcha_pro_wish_v3': 'wish',
  'kharcha_pro_set_v3': 'settings',
  'kharcha_pro_cat_v3': 'categories',
  'kharcha_pro_acc_v3': 'accounts',
};

function defaultStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function defaultIndexedDB() {
  try {
    return typeof indexedDB !== 'undefined' ? indexedDB : null;
  } catch {
    return null;
  }
}

function readJSON(storage, key, fallback) {
  if (!storage) return fallback;
  try {
    const value = storage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(storage, key, value) {
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function readString(storage, key, fallback = '') {
  if (!storage) return fallback;
  try {
    return storage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function defaultDestination(native) {
  if (native.capabilities?.desktop) return 'native';
  if (native.capabilities?.android) return 'documents';
  return 'downloads';
}

export function normalizeConfig(value, native = nativeBridge) {
  const input = value && typeof value === 'object' ? value : {};
  const aliases = { hourly: '1h', daily: '24h', '30 min': '30m' };
  const requestedInterval = aliases[input.interval] || input.interval;
  const interval = Object.hasOwn(INTERVALS, requestedInterval) ? requestedInterval : DEFAULT_CONFIG.interval;
  const requestedDestination = input.destination === 'auto' || !input.destination
    ? defaultDestination(native)
    : input.destination;
  const destinations = native.capabilities?.desktop
    ? ['native', 'downloads']
    : native.capabilities?.android
      ? ['documents', 'downloads']
      : ['downloads'];
  const destination = destinations.includes(requestedDestination)
    ? requestedDestination
    : defaultDestination(native);
  const requestedKeep = Number(input.keep);
  const keep = Number.isFinite(requestedKeep)
    ? Math.min(60, Math.max(30, Math.round(requestedKeep)))
    : DEFAULT_CONFIG.keep;
  return {
    enabled: Boolean(input.enabled),
    interval,
    destination,
    keep,
  };
}

export function backupFilename(date = new Date()) {
  return `kharcha-auto-${date.toISOString().replace(/[:.]/g, '-')}.json`;
}

export function byteLength(value) {
  const text = String(value ?? '');
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text).length;
  if (typeof Blob !== 'undefined') return new Blob([text]).size;
  return text.length;
}

export async function fingerprint(value) {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  if (globalThis.crypto?.subtle && typeof TextEncoder !== 'undefined') {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  // FNV-1a is a deterministic fallback for WebViews without SubtleCrypto.
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

function base64FromBytes(bytes) {
  if (typeof btoa === 'function') {
    let binary = '';
    const chunk = 0x8000;
    for (let offset = 0; offset < bytes.length; offset += chunk) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk));
    }
    return btoa(binary);
  }
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let output = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const a = bytes[index];
    const b = bytes[index + 1];
    const c = bytes[index + 2];
    const value = (a << 16) | ((b || 0) << 8) | (c || 0);
    output += alphabet[(value >> 18) & 63] + alphabet[(value >> 12) & 63];
    output += index + 1 < bytes.length ? alphabet[(value >> 6) & 63] : '=';
    output += index + 2 < bytes.length ? alphabet[value & 63] : '=';
  }
  return output;
}

function isBlob(value) {
  return value && typeof value.arrayBuffer === 'function' &&
    (typeof Blob !== 'undefined' && value instanceof Blob ||
      Object.prototype.toString.call(value) === '[object Blob]' ||
      Object.prototype.toString.call(value) === '[object File]');
}

function isArrayBuffer(value) {
  return value instanceof ArrayBuffer || ArrayBuffer.isView(value);
}

async function normalizeValue(value, context, seen = new WeakMap()) {
  if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (value === undefined || typeof value === 'function' || typeof value === 'symbol') return undefined;
  if (value instanceof Date) return { __kharchaType: 'Date', value: value.toISOString() };
  if (isBlob(value)) {
    const type = value.type || '';
    const size = Number(value.size) || 0;
    const name = value.name ? { name: value.name, lastModified: value.lastModified } : {};
    if (context.omitHeavy || size > HEAVY_BLOB_BYTES) {
      context.omitted = true;
      return { __kharchaType: value.name ? 'File' : 'Blob', ...name, type, size, omitted: true };
    }
    const bytes = new Uint8Array(await value.arrayBuffer());
    return {
      __kharchaType: value.name ? 'File' : 'Blob',
      ...name,
      type,
      size,
      encoding: 'base64',
      data: base64FromBytes(bytes),
    };
  }
  if (isArrayBuffer(value)) {
    const bytes = value instanceof ArrayBuffer
      ? new Uint8Array(value)
      : new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    if (context.omitHeavy || bytes.byteLength > HEAVY_BLOB_BYTES) {
      context.omitted = true;
      return { __kharchaType: 'Binary', byteLength: bytes.byteLength, omitted: true };
    }
    return {
      __kharchaType: value.constructor?.name || 'Binary',
      byteLength: bytes.byteLength,
      encoding: 'base64',
      data: base64FromBytes(bytes),
    };
  }
  if (value instanceof Map) {
    if (seen.has(value)) return '[Circular]';
    seen.set(value, true);
    const result = [];
    for (const [key, item] of value.entries()) {
      result.push([await normalizeValue(key, context, seen), await normalizeValue(item, context, seen)]);
    }
    return { __kharchaType: 'Map', value: result };
  }
  if (value instanceof Set) {
    if (seen.has(value)) return '[Circular]';
    seen.set(value, true);
    const result = [];
    for (const item of value.values()) result.push(await normalizeValue(item, context, seen));
    return { __kharchaType: 'Set', value: result };
  }
  if (Array.isArray(value)) {
    if (seen.has(value)) return '[Circular]';
    seen.set(value, true);
    const result = [];
    for (const item of value) result.push(await normalizeValue(item, context, seen));
    return result;
  }
  if (typeof value === 'object') {
    if (seen.has(value)) return '[Circular]';
    seen.set(value, true);
    const result = Object.create(null);
    for (const [key, item] of Object.entries(value)) {
      if (key === '__proto__' || key === 'prototype' || key === 'constructor') continue;
      const normalized = await normalizeValue(item, context, seen);
      if (normalized !== undefined) result[key] = normalized;
    }
    return result;
  }
  return String(value);
}

function readLocalStorage(storage) {
  if (!storage) return {};
  const values = {};
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (key !== null) values[key] = storage.getItem(key);
  }
  return Object.fromEntries(Object.keys(values).sort().map((key) => [key, values[key]]));
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readStoreRaw(store) {
  if (typeof store.getAll === 'function') {
    const valuesRequest = store.getAll();
    const keysRequest = typeof store.getAllKeys === 'function' ? store.getAllKeys() : null;
    // Attach both handlers before awaiting either request; IndexedDB events
    // for the keys request may otherwise fire while we wait for values.
    const valuesPromise = requestResult(valuesRequest);
    const keysPromise = keysRequest ? requestResult(keysRequest) : null;
    const values = await valuesPromise;
    const keys = keysPromise ? await keysPromise : null;
    return values.map((value, index) => ({ key: keys ? keys[index] : index, value }));
  }

  return new Promise((resolve, reject) => {
    const records = [];
    const request = store.openCursor();
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) {
        resolve(records);
        return;
      }
      records.push({ key: cursor.key, value: cursor.value });
      cursor.continue();
    };
  });
}

function openDatabase(idb, name) {
  return new Promise((resolve, reject) => {
    const request = idb.open(name);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error(`IndexedDB database ${name} is blocked`));
  });
}

async function databaseNames(idb) {
  if (typeof idb.databases === 'function') {
    try {
      const databases = await idb.databases();
      return [...new Set(databases.map((database) => database.name).filter(Boolean))].sort();
    } catch {
      // Older WebViews fall back to the database used by this app.
    }
  }
  return ['kharcha'];
}

async function readIndexedDB(idb, context) {
  if (!idb) return { available: false, databases: {} };
  const result = {};
  for (const name of await databaseNames(idb)) {
    const database = await openDatabase(idb, name);
    try {
      const stores = Array.from(database.objectStoreNames || []);
      const raw = {};
      if (stores.length) {
        const transaction = database.transaction(stores, 'readonly');
        const entries = await Promise.all(stores.map((store) => readStoreRaw(transaction.objectStore(store))));
        stores.forEach((store, index) => { raw[store] = entries[index]; });
      }
      const normalized = {};
      for (const store of stores) {
        normalized[store] = [];
        for (const record of raw[store]) {
          normalized[store].push({
            key: await normalizeValue(record.key, context),
            value: await normalizeValue(record.value, context),
          });
        }
      }
      result[name] = normalized;
    } finally {
      database.close();
    }
  }
  return { available: true, databases: result };
}

function sanitizeSnapshotLocalStorage(localValues) {
  const sanitized = { ...localValues };
  const settingsKey = 'kharcha_pro_set_v3';
  if (!Object.hasOwn(sanitized, settingsKey)) return sanitized;
  try {
    const settings = JSON.parse(sanitized[settingsKey]);
    if (settings && typeof settings === 'object' && !Array.isArray(settings)) {
      delete settings.passcode;
      delete settings.passcodeEnabled;
      sanitized[settingsKey] = JSON.stringify(settings);
    }
  } catch {
    // Keep malformed raw storage as-is for recovery; it cannot contain a
    // usable PIN/settings object and must not block the rest of the snapshot.
  }
  return sanitized;
}

function addCompatibilityFields(data, localValues) {
  for (const [storageKey, field] of Object.entries(COMPATIBILITY_KEYS)) {
    if (!Object.hasOwn(localValues, storageKey)) continue;
    try {
      data[field] = JSON.parse(localValues[storageKey]);
    } catch {
      // The raw value is still preserved in localStorage above.
    }
  }
}

export async function createSnapshot({
  storage = defaultStorage(),
  indexedDB = defaultIndexedDB(),
  native = nativeBridge,
  omitHeavy = false,
  now = () => new Date(),
} = {}) {
  const context = { omitHeavy, omitted: false };
  const localValues = sanitizeSnapshotLocalStorage(readLocalStorage(storage));
  const indexed = await readIndexedDB(indexedDB, context);
  let appFiles = { available: false, files: [], omitted: false, errors: [] };
  if (native && typeof native.readAppFiles === 'function') {
    try {
      appFiles = await native.readAppFiles({ omitHeavy: context.omitHeavy });
    } catch (error) {
      appFiles = {
        available: false,
        files: [],
        omitted: false,
        errors: [error.message || String(error)],
      };
    }
  }
  const fileList = Array.isArray(appFiles?.files) ? appFiles.files : [];
  const fileErrors = Array.isArray(appFiles?.errors) ? appFiles.errors : [];
  const expectsAppFiles = Boolean(native?.capabilities?.desktop || native?.capabilities?.android);
  const partialReasons = [];
  if (expectsAppFiles && !appFiles?.available) partialReasons.push('app-owned files could not be enumerated');
  if (fileErrors.length) partialReasons.push(`${fileErrors.length} app-owned file read error${fileErrors.length === 1 ? '' : 's'}`);
  if (appFiles?.omitted || fileList.some((file) => file.omitted)) context.omitted = true;
  const data = {
    app: 'kharcha-pro-nepal',
    v: 2,
    developer: DEVELOPER,
    copyright: COPYRIGHT,
    localStorage: localValues,
    indexedDB: indexed,
    files: {
      available: Boolean(appFiles?.available),
      files: fileList,
      errors: fileErrors,
    },
    omittedHeavyBlobs: context.omitted,
    partialBackup: partialReasons.length > 0,
    partialReasons,
  };
  addCompatibilityFields(data, localValues);
  const content = JSON.stringify({ ...data, at: now().toISOString() }, null, 2);
  // Backup bookkeeping changes after every write and must not make the next
  // snapshot look like new user data. It remains present in the JSON itself.
  const fingerprintLocalStorage = Object.fromEntries(
    Object.entries(localValues).filter(([key]) => !key.startsWith('kharcha_auto_backup_')),
  );
  return {
    data,
    content,
    bytes: byteLength(content),
    omittedHeavy: context.omitted,
    partial: partialReasons.length > 0,
    partialReasons,
    omitHeavy,
    fingerprintInput: JSON.stringify({ ...data, localStorage: fingerprintLocalStorage }),
  };
}

export function createBackupManager(options = {}) {
  const native = options.native || nativeBridge;
  const storage = options.storage === undefined ? defaultStorage() : options.storage;
  const idb = options.indexedDB === undefined ? defaultIndexedDB() : options.indexedDB;
  const now = options.now || (() => new Date());
  const timers = options.timers || { setTimeout, clearTimeout };
  const snapshotFactory = options.snapshotFactory || createSnapshot;
  const listeners = new Set();
  let config = normalizeConfig(readJSON(storage, CONFIG_KEY, DEFAULT_CONFIG), native);
  let lastFingerprint = readString(storage, LAST_FINGERPRINT_KEY);
  let lastBackupAt = readString(storage, LAST_BACKUP_KEY);
  let lastAttemptAt = readString(storage, LAST_ATTEMPT_KEY);
  let destination = '';
  let status = config.enabled ? 'Automatic backup is enabled' : 'Automatic backup is off';
  let omittedHeavy = false;
  let partial = false;
  let busy = false;
  let running = null;
  let timer = null;
  let started = false;

  function emit() {
    const state = getState();
    for (const listener of listeners) {
      try { listener(state); } catch { /* A UI listener must not break backups. */ }
    }
  }

  function getConfig() {
    return { ...config };
  }

  function getState() {
    return {
      config: getConfig(),
      status,
      destination,
      lastBackupAt,
      lastAttemptAt,
      omittedHeavy,
      partial,
      busy,
      capabilities: { ...(native.capabilities || {}) },
    };
  }

  function persistConfig() {
    const saved = writeJSON(storage, CONFIG_KEY, config);
    if (!saved) status = 'Backup settings changed for this session; localStorage is unavailable';
    return saved;
  }

  async function refresh() {
    try {
      destination = await native.getBackupDir() || '';
      if (config.destination === 'documents') destination = 'Documents/Backups';
      if (config.destination === 'downloads') destination = 'Browser download';
    } catch (error) {
      status = `Unable to read backup destination: ${error.message || error}`;
    }
    emit();
    return getState();
  }

  function schedule() {
    if (timer !== null) {
      timers.clearTimeout(timer);
      timer = null;
    }
    if (!started || !config.enabled) return;
    const interval = INTERVALS[config.interval] || INTERVALS['24h'];
    const scheduledFrom = lastAttemptAt || lastBackupAt;
    const previous = Number(scheduledFrom ? new Date(scheduledFrom).getTime() : 0) || 0;
    const delay = previous ? Math.max(1000, previous + interval - now().getTime()) : interval;
    timer = timers.setTimeout(() => {
      timer = null;
      runBackup();
    }, Math.min(delay, 2147483647));
  }

  async function updateConfig(patch) {
    config = normalizeConfig({ ...config, ...patch }, native);
    const settingsSaved = persistConfig();
    let destinationError = false;
    try {
      if (config.destination === 'native' && native.capabilities?.desktop) {
        destination = await native.getBackupDir() || '';
      } else if (config.destination === 'documents') {
        destination = 'Documents/Backups';
      } else {
        destination = 'Browser download';
      }
    } catch (error) {
      destinationError = true;
      status = `Unable to read backup destination: ${error.message || error}`;
    }
    if (!destinationError && settingsSaved) {
      status = config.enabled ? 'Automatic backup enabled' : 'Automatic backup disabled';
    }
    schedule();
    emit();
    return getConfig();
  }

  async function chooseFolder() {
    if (!native.capabilities?.desktop) {
      status = 'Folder selection is available in the Windows desktop app';
      emit();
      return getState();
    }
    busy = true;
    status = 'Choose a backup folder…';
    emit();
    try {
      const picked = await native.pickBackupDir();
      if (picked) {
        config = normalizeConfig({ ...config, destination: 'native' }, native);
        const settingsSaved = persistConfig();
        destination = picked;
        status = settingsSaved
          ? `Backup folder: ${picked}`
          : `Folder selected for this session but settings could not be saved: ${picked}`;
        schedule();
      } else {
        status = 'Folder selection cancelled';
      }
    } catch (error) {
      status = `Unable to choose folder: ${error.message || error}`;
    } finally {
      busy = false;
      emit();
    }
    return getState();
  }

  async function clearFolder() {
    if (!native.capabilities?.desktop) {
      status = 'This fixed destination does not need clearing';
      emit();
      return getState();
    }
    busy = true;
    try {
      await native.clearBackupDir();
      config = normalizeConfig({ ...config, destination: 'downloads' }, native);
      const settingsSaved = persistConfig();
      destination = 'Browser download';
      status = settingsSaved
        ? 'Desktop folder cleared; existing backups were not deleted'
        : 'Desktop folder cleared; backup settings could not be saved to localStorage';
    } catch (error) {
      status = `Unable to clear folder: ${error.message || error}`;
    } finally {
      busy = false;
      schedule();
      emit();
    }
    return getState();
  }

  async function performBackup(manual) {
    if (!manual && !config.enabled) return { written: false, reason: 'disabled' };
    lastAttemptAt = now().toISOString();
    try { storage?.setItem?.(LAST_ATTEMPT_KEY, lastAttemptAt); } catch { /* Backups still proceed if bookkeeping is full. */ }
    let selectedDestination = config.destination;
    if (selectedDestination === 'native') {
      if (!native.capabilities?.desktop) {
        selectedDestination = 'downloads';
      } else {
        let directory = await native.getBackupDir();
        if (!directory && manual) directory = await native.pickBackupDir();
        if (!directory) {
          status = 'Choose a backup folder before creating a backup';
          emit();
          return { written: false, reason: 'destination' };
        }
        destination = directory;
      }
    } else if (selectedDestination === 'documents') {
      if (!native.capabilities?.android) selectedDestination = 'downloads';
      else destination = 'Documents/Backups';
    } else {
      selectedDestination = 'downloads';
      destination = 'Browser download';
    }

    busy = true;
    status = manual ? 'Creating backup…' : 'Automatic backup running…';
    omittedHeavy = false;
    partial = false;
    emit();
    try {
      let snapshot = await snapshotFactory({ storage, indexedDB: idb, native, now });
      if (snapshot.bytes > MAX_SNAPSHOT_BYTES && !snapshot.omitHeavy) {
        snapshot = await snapshotFactory({ storage, indexedDB: idb, native, omitHeavy: true, now });
      }
      if (snapshot.bytes > MAX_SNAPSHOT_BYTES) {
        throw new Error('Snapshot exceeds 32 MB even after omitting heavy blobs');
      }
      partial = Boolean(snapshot.partial);
      omittedHeavy = Boolean(snapshot.omittedHeavy);
      const fingerprintValue = await fingerprint(`${selectedDestination}\n${snapshot.fingerprintInput}`);
      if (!manual && fingerprintValue === lastFingerprint && lastBackupAt) {
        status = `No data changes since the last backup${partial ? ' (some app-owned files remain unavailable)' : ''}`;
        return { written: false, reason: 'unchanged', fingerprint: fingerprintValue, partial };
      }

      const filename = backupFilename(now());
      if (!isAutoBackupFilename(filename)) throw new Error('Could not create a valid backup filename');
      await native.writeBackup(filename, snapshot.content, config.keep);
      await native.pruneBackups(config.keep);
      lastFingerprint = fingerprintValue;
      lastBackupAt = now().toISOString();
      try {
        storage?.setItem?.(LAST_FINGERPRINT_KEY, lastFingerprint);
        storage?.setItem?.(LAST_BACKUP_KEY, lastBackupAt);
      } catch {
        // The backup was written; a later run may simply write once more.
      }
      omittedHeavy = Boolean(snapshot.omittedHeavy);
      partial = Boolean(snapshot.partial);
      status = `Backup saved: ${filename}${partial ? ' (partial: some app-owned files were unavailable)' : ''}${omittedHeavy ? ' (heavy blobs omitted)' : ''}`;
      return { written: true, filename, fingerprint: fingerprintValue, omittedHeavy, partial };
    } catch (error) {
      status = `Backup failed: ${error.message || error}`;
      return { written: false, error: error.message || String(error) };
    } finally {
      busy = false;
      emit();
    }
  }

  function runBackup(options = {}) {
    if (running) return running;
    running = performBackup(Boolean(options.manual))
      .catch((error) => {
        busy = false;
        status = `Backup failed: ${error.message || error}`;
        emit();
        return { written: false, error: error.message || String(error) };
      })
      .finally(() => {
        running = null;
        schedule();
      });
    return running;
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function start() {
    if (started) return;
    started = true;
    refresh().then(() => {
      schedule();
      const previousAttempt = lastAttemptAt || lastBackupAt;
      if (config.enabled && previousAttempt) {
        const previousTime = new Date(previousAttempt).getTime();
        const overdue = Number.isFinite(previousTime) &&
          now().getTime() - previousTime >= INTERVALS[config.interval];
        if (overdue) runBackup();
      }
    }).catch((error) => {
      status = `Backup initialization failed: ${error.message || error}`;
      emit();
    });
  }

  function stop() {
    started = false;
    if (timer !== null) timers.clearTimeout(timer);
    timer = null;
  }

  return {
    getConfig,
    getState,
    subscribe,
    refresh,
    updateConfig,
    chooseFolder,
    clearFolder,
    runBackup,
    start,
    stop,
  };
}

export const backupManager = createBackupManager();

// Kept for browser fallback consumers that used the early prototype.
export { downloadText, BACKUP_DIRECTORY };
