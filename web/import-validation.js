const STORAGE_KEYS = Object.freeze({
  settings: 'kharcha_pro_set_v3',
  categories: 'kharcha_pro_cat_v3',
  accounts: 'kharcha_pro_acc_v3',
});

const APP_DATA_STORAGE_KEYS = new Set([
  'kharcha_pro_tx_v3',
  'kharcha_pro_shop_v3',
  'kharcha_pro_wish_v3',
  'kharcha_pro_set_v3',
  'kharcha_pro_cat_v3',
  'kharcha_pro_acc_v3',
]);

const BLOCKED_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function cloneSafe(value) {
  if (Array.isArray(value)) return value.map(cloneSafe);
  if (!isRecord(value)) return value;
  const result = {};
  for (const [key, child] of Object.entries(value)) {
    if (!BLOCKED_KEYS.has(key)) result[key] = cloneSafe(child);
  }
  return result;
}

function parseStoredValue(raw, label) {
  if (typeof raw !== 'string') return cloneSafe(raw);
  try {
    return cloneSafe(JSON.parse(raw));
  } catch {
    throw new Error(`The ${label} data in this backup is malformed.`);
  }
}

function readField(payload, names, storageKey) {
  for (const name of names) {
    if (Object.hasOwn(payload, name)) return { present: true, value: payload[name] };
  }
  const local = payload.localStorage;
  if (storageKey && isRecord(local) && Object.hasOwn(local, storageKey)) {
    return { present: true, value: parseStoredValue(local[storageKey], storageKey) };
  }
  return { present: false, value: undefined };
}

function validateObjectArray(value, label, { requireName = false, requireId = false, minimumLength = 0 } = {}) {
  if (!Array.isArray(value)) throw new Error(`The ${label} list must be an array.`);
  if (value.length < minimumLength) throw new Error(`The ${label} list cannot be empty.`);
  return value.map((entry, index) => {
    if (!isRecord(entry)) throw new Error(`${label} entry ${index + 1} must be an object.`);
    const copy = cloneSafe(entry);
    if (requireName && (typeof copy.name !== 'string' || !copy.name.trim())) {
      throw new Error(`${label} entry ${index + 1} is missing a name.`);
    }
    if (requireId && (typeof copy.id !== 'string' || !copy.id.trim())) {
      throw new Error(`${label} entry ${index + 1} is missing an ID.`);
    }
    return copy;
  });
}

function validateTransactions(value) {
  if (!Array.isArray(value)) throw new Error('The backup must contain a transaction list.');
  return value.map((entry, index) => {
    if (!isRecord(entry)) throw new Error(`Transaction ${index + 1} must be an object.`);
    if (typeof entry.date !== 'string' || !entry.date.trim()) {
      throw new Error(`Transaction ${index + 1} is missing a date.`);
    }
    const rawAmount = entry.amount;
    if (!(typeof rawAmount === 'number' || typeof rawAmount === 'string' && rawAmount.trim()) ||
        !Number.isFinite(Number(rawAmount)) || Number(rawAmount) < 0) {
      throw new Error(`Transaction ${index + 1} has an invalid amount.`);
    }
    return { ...cloneSafe(entry), amount: Number(rawAmount) };
  });
}

export function sanitizeSettingsForBackup(value) {
  if (!isRecord(value)) throw new Error('The settings data in this backup must be an object.');
  const settings = cloneSafe(value);
  // A PIN is only a local UI lock, not a security boundary. Never export or
  // import the PIN or its enabled state as part of financial-data restoration.
  delete settings.passcode;
  delete settings.passcodeEnabled;
  return settings;
}

function validateSettings(value) {
  return sanitizeSettingsForBackup(value);
}

function validateArchiveSections(payload) {
  const warnings = [];
  if (payload.omittedHeavyBlobs !== undefined && typeof payload.omittedHeavyBlobs !== 'boolean') {
    throw new Error('The omitted-heavy-data flag must be boolean.');
  }
  if (payload.partialBackup !== undefined && typeof payload.partialBackup !== 'boolean') {
    throw new Error('The partial-backup flag must be boolean.');
  }
  if (payload.partialReasons !== undefined &&
      (!Array.isArray(payload.partialReasons) || !payload.partialReasons.every((reason) => typeof reason === 'string'))) {
    throw new Error('Partial-backup details must be a list of text values.');
  }
  let containsIndexedData = false;
  let containsFiles = false;
  const localStorage = payload.localStorage;

  if (localStorage !== undefined) {
    if (!isRecord(localStorage)) throw new Error('The localStorage section in this backup must be an object.');
    const otherKeys = [];
    for (const [key, value] of Object.entries(localStorage)) {
      if (typeof value !== 'string') throw new Error(`localStorage entry ${key} must be text.`);
      if (!APP_DATA_STORAGE_KEYS.has(key) && !key.startsWith('kharcha_auto_backup_')) otherKeys.push(key);
    }
    if (otherKeys.length) warnings.push(`${otherKeys.length} other localStorage item(s) are archived but not imported.`);
  }

  if (payload.indexedDB !== undefined) {
    const indexedDB = payload.indexedDB;
    if (!isRecord(indexedDB) || typeof indexedDB.available !== 'boolean' || !isRecord(indexedDB.databases)) {
      throw new Error('The IndexedDB archive section is malformed.');
    }
    for (const stores of Object.values(indexedDB.databases)) {
      if (!isRecord(stores)) throw new Error('An IndexedDB database entry is malformed.');
      for (const records of Object.values(stores)) {
        if (!Array.isArray(records)) throw new Error('An IndexedDB object-store entry must be an array.');
        for (const record of records) {
          if (!isRecord(record) || !Object.hasOwn(record, 'key') || !Object.hasOwn(record, 'value')) {
            throw new Error('An IndexedDB record in this backup is malformed.');
          }
        }
        containsIndexedData ||= records.length > 0;
      }
    }
  }
  if (containsIndexedData) warnings.push('IndexedDB records remain in the JSON archive; this importer does not recreate them.');

  if (payload.files !== undefined) {
    const fileSection = payload.files;
    if (!isRecord(fileSection) || typeof fileSection.available !== 'boolean' ||
        !Array.isArray(fileSection.files) || !Array.isArray(fileSection.errors)) {
      throw new Error('The app-owned files archive section is malformed.');
    }
    if (!fileSection.errors.every((error) => typeof error === 'string')) {
      throw new Error('App-owned file errors must be text.');
    }
    for (const file of fileSection.files) {
      if (!isRecord(file) || typeof file.path !== 'string' ||
          !Number.isFinite(Number(file.size)) || Number(file.size) < 0 ||
          (file.data !== undefined && typeof file.data !== 'string')) {
        throw new Error('An app-owned file record in this backup is malformed.');
      }
      containsFiles = true;
    }
    containsFiles ||= fileSection.errors.length > 0;
  }
  if (containsFiles) warnings.push('App-owned files remain in the JSON archive; this importer does not write files.');
  if (payload.omittedHeavyBlobs) warnings.push('Some heavy data was omitted from this backup.');
  if (payload.partialBackup) warnings.push('The source backup reports that some data was not captured.');
  return warnings;
}

/**
 * Validate both current Kharcha snapshots and older transaction/shop/wishlist
 * exports. Optional settings, categories and accounts are restored only when
 * the file actually contains them, preserving older export compatibility.
 */
export function validateBackupImport(input) {
  if (!isRecord(input)) throw new Error('Backup file must contain a JSON object.');
  const payload = isRecord(input.data) ? input.data : input;
  if (payload.v !== undefined && ![1, 2].includes(payload.v)) {
    throw new Error(`Backup version ${payload.v} is not supported.`);
  }
  const transactionField = readField(payload, ['tx', 'transactions']);
  if (!transactionField.present) throw new Error('Backup is missing its transaction list.');

  const shoppingField = readField(payload, ['shop', 'shopping']);
  const wishlistField = readField(payload, ['wish', 'wishlist']);
  const result = {
    tx: validateTransactions(transactionField.value),
    shop: validateObjectArray(shoppingField.present ? shoppingField.value : [], 'Shopping', { requireName: true }),
    wish: validateObjectArray(wishlistField.present ? wishlistField.value : [], 'Wishlist', { requireName: true }),
    warnings: validateArchiveSections(payload),
  };

  for (const field of ['settings', 'categories', 'accounts']) {
    const candidate = readField(payload, [field], STORAGE_KEYS[field]);
    if (!candidate.present) continue;
    if (field === 'settings') {
      result.settings = validateSettings(candidate.value);
    } else {
      result[field] = validateObjectArray(candidate.value, field === 'categories' ? 'Categories' : 'Accounts', {
        requireName: true,
        requireId: true,
        minimumLength: field === 'accounts' ? 1 : 0,
      });
    }
  }
  return result;
}
