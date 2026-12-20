// Developer and copyright: Santosh Phuyal, 2026.
import { Capacitor } from '@capacitor/core';
import { Clipboard } from '@capacitor/clipboard';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { invoke } from '@tauri-apps/api/core';

export const BACKUP_PREFIX = 'kharcha-auto-';
export const BACKUP_DIRECTORY = 'Backups';
export const MANUAL_EXPORT_DIRECTORY = 'KharchaTracker/exports';
export const ANDROID_MANIFEST_KEY = 'kharcha_auto_backup_manifest_v1';

const hasWindow = typeof window !== 'undefined';
const platform = hasWindow && typeof Capacitor?.getPlatform === 'function'
  ? Capacitor.getPlatform()
  : 'web';

// Capture the old wrapper before frontend.js installs its compatibility shim.
const legacyAndroid = hasWindow && window.KharchaAndroid &&
  (typeof window.KharchaAndroid.saveFile === 'function' ||
    typeof window.KharchaAndroid.copyText === 'function')
  ? window.KharchaAndroid
  : null;

export const isAndroid = platform === 'android';
// Tauri commands are never invoked from a plain browser or Capacitor Android.
export const isDesktop = hasWindow && Boolean(window.__TAURI_INTERNALS__) && !isAndroid;

export function isAutoBackupFilename(value) {
  return /^kharcha-auto-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.json$/.test(String(value ?? ''));
}

export function safeFilename(value, fallback = 'export.txt') {
  const name = String(value ?? '');
  if (
    !name || name === '.' || name === '..' || name.length > 180 ||
    /[\\/\u0000-\u001f\u007f]/.test(name)
  ) {
    return fallback;
  }
  return name;
}

export function downloadText(filename, content, mimeType = 'text/plain') {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    throw new Error('Downloads are not available in this runtime');
  }
  const name = safeFilename(filename);
  const blob = new Blob([String(content ?? '')], { type: mimeType || 'text/plain' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return { downloaded: true, filename: name };
}

async function browserCopy(text) {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Some WebViews require a user-gesture fallback.
    }
  }
  if (typeof document === 'undefined') throw new Error('Clipboard is not available');
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const copied = typeof document.execCommand === 'function' && document.execCommand('copy');
  textarea.remove();
  if (!copied) throw new Error('Unable to copy to clipboard');
}

function readAndroidManifest() {
  if (typeof localStorage === 'undefined') return new Set();
  try {
    const value = JSON.parse(localStorage.getItem(ANDROID_MANIFEST_KEY) || '[]');
    return new Set(Array.isArray(value) ? value.filter(isAutoBackupFilename) : []);
  } catch {
    return new Set();
  }
}

function writeAndroidManifest(filenames) {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(ANDROID_MANIFEST_KEY, JSON.stringify([...filenames].sort()));
  }
}

async function pruneAndroidBackups(keep) {
  const tracked = readAndroidManifest();
  let result;
  try {
    result = await Filesystem.readdir({
      path: BACKUP_DIRECTORY,
      directory: Directory.Documents,
    });
  } catch (error) {
    // A missing folder is equivalent to an empty backup folder.
    if (String(error).toLowerCase().includes('not found')) {
      writeAndroidManifest(tracked);
      return;
    }
    throw error;
  }

  const candidates = (result.files || [])
    .filter((file) => tracked.has(file.name) && isAutoBackupFilename(file.name))
    .sort((left, right) => left.name.localeCompare(right.name));
  const present = new Set((result.files || []).map((file) => file.name));
  for (const name of tracked) {
    if (!present.has(name)) tracked.delete(name);
  }

  while (candidates.length > keep) {
    const oldest = candidates.shift();
    await Filesystem.deleteFile({
      path: `${BACKUP_DIRECTORY}/${oldest.name}`,
      directory: Directory.Documents,
    });
    tracked.delete(oldest.name);
  }
  writeAndroidManifest(tracked);
}

const APP_FILE_HEAVY_BYTES = 4 * 1024 * 1024;
const APP_FILE_TOTAL_BYTES = 32 * 1024 * 1024;
const MAX_APP_FILES = 500;
const MAX_APP_FILE_DEPTH = 8;

function missingDirectory(error) {
  return /not found|does not exist|enoent|directory not found/i.test(String(error));
}

function appFileRecord(file, data) {
  const record = {
    __kharchaType: 'File',
    path: file.path,
    size: Number(file.size) || 0,
  };
  if (Number.isFinite(Number(file.mtime)) && Number(file.mtime) > 0) {
    record.mtime = Number(file.mtime);
  }
  if (file.omitted || data === undefined || data === null) {
    record.omitted = true;
  } else {
    record.encoding = 'base64';
    record.data = data;
  }
  return record;
}

async function readAndroidAppFiles(omitHeavy) {
  const files = [];
  const errors = [];
  let omitted = false;
  let truncated = false;
  let totalBytes = 0;
  const roots = [
    { directory: Directory.Data, path: '', prefix: 'data' },
    { directory: Directory.External, path: '', prefix: 'external' },
    { directory: Directory.Documents, path: 'KharchaTracker', prefix: 'documents/KharchaTracker' },
  ];

  async function walk(root, relative, depth) {
    if (depth > MAX_APP_FILE_DEPTH) {
      truncated = true;
      return;
    }
    if (files.length >= MAX_APP_FILES) {
      truncated = true;
      return;
    }
    let listing;
    try {
      listing = await Filesystem.readdir({ path: relative, directory: root.directory });
    } catch (error) {
      if (!missingDirectory(error)) errors.push(`${root.prefix}: ${error.message || error}`);
      return;
    }
    const entries = [...(listing.files || [])].sort((left, right) =>
      String(left.name).localeCompare(String(right.name)));
    for (const entry of entries) {
      if (files.length >= MAX_APP_FILES) {
        truncated = true;
        break;
      }
      const name = String(entry.name || '');
      if (!name || name === '.' || name === '..' || /[\\/\u0000-\u001f\u007f]/.test(name)) continue;
      const child = relative ? `${relative}/${name}` : name;
      if (entry.type === 'directory') {
        await walk(root, child, depth + 1);
        continue;
      }
      if (entry.type !== 'file' || isInternalAndroidFile(name)) continue;
      const size = Number(entry.size) || 0;
      let shouldOmit = omitHeavy || size > APP_FILE_HEAVY_BYTES ||
        size > APP_FILE_TOTAL_BYTES - totalBytes;
      let data;
      if (!shouldOmit) {
        try {
          const result = await Filesystem.readFile({ path: child, directory: root.directory });
          data = typeof result.data === 'string' ? result.data : undefined;
          if (data === undefined) shouldOmit = true;
          else totalBytes += size;
        } catch (error) {
          errors.push(`${root.prefix}/${child}: ${error.message || error}`);
          shouldOmit = true;
        }
      }
      omitted ||= shouldOmit;
      files.push(appFileRecord({
        path: `${root.prefix}/${child}`,
        size,
        mtime: entry.mtime,
        omitted: shouldOmit,
      }, data));
    }
  }

  for (const root of roots) await walk(root, root.path, 0);
  if (truncated) errors.push('app-owned file traversal limit reached; additional files were not included');
  return { available: true, files, omitted, errors };
}

function isInternalAndroidFile(name) {
  return name === 'backup-destination.txt' || name === 'auto-backup-manifest.txt' ||
    name.startsWith('kharcha_auto_backup_') || isAutoBackupFilename(name);
}

async function readDesktopAppFiles(omitHeavy) {
  const result = await invoke('read_app_files', { omitHeavy });
  const files = Array.isArray(result) ? result : Array.isArray(result?.files) ? result.files : [];
  const errors = Array.isArray(result?.errors) ? result.errors.filter((error) => typeof error === 'string') : [];
  if (files.length >= MAX_APP_FILES && !errors.some((error) => error.includes('traversal limit'))) {
    errors.push('app-owned file traversal limit may have been reached; additional files may be absent');
  }
  return {
    available: true,
    files: files.map((file) => appFileRecord(file, file.data)),
    omitted: files.some((file) => file.omitted || file.data === null || file.data === undefined),
    errors,
  };
}

export const nativeBridge = {
  platform,
  capabilities: {
    desktop: isDesktop,
    android: isAndroid,
    browser: !isDesktop && !isAndroid,
  },

  async saveFile(filename, content, mimeType = 'text/plain') {
    const name = safeFilename(filename);
    const text = String(content ?? '');
    if (isAndroid) {
      const path = `${MANUAL_EXPORT_DIRECTORY}/${name}`;
      await Filesystem.writeFile({
        path,
        data: text,
        directory: Directory.Documents,
        encoding: Encoding.UTF8,
        recursive: true,
      });
      return { path: `Documents/${path}` };
    }
    if (legacyAndroid && typeof legacyAndroid.saveFile === 'function') {
      return legacyAndroid.saveFile(name, text, mimeType);
    }
    if (isDesktop && isAutoBackupFilename(name)) {
      return invoke('write_backup', { filename: name, content: text, keep: 45 });
    }
    return downloadText(name, text, mimeType);
  },

  async copyText(text) {
    const value = String(text ?? '');
    if (isAndroid) {
      await Clipboard.write({ string: value });
      return;
    }
    if (legacyAndroid && typeof legacyAndroid.copyText === 'function') {
      return legacyAndroid.copyText(value);
    }
    return browserCopy(value);
  },

  async readAppFiles({ omitHeavy = false } = {}) {
    if (isDesktop) return readDesktopAppFiles(omitHeavy);
    if (isAndroid) return readAndroidAppFiles(omitHeavy);
    return { available: false, files: [], omitted: false, errors: [] };
  },

  async getBackupDir() {
    if (isDesktop) return invoke('backup_dir');
    if (isAndroid) return 'Documents/Backups';
    return null;
  },

  async pickBackupDir() {
    if (isDesktop) return invoke('pick_backup_dir');
    if (isAndroid) return 'Documents/Backups';
    return null;
  },

  async clearBackupDir() {
    // Clearing only forgets the desktop folder. It never deletes backup files.
    if (isDesktop) return invoke('clear_backup_dir');
    return null;
  },

  async writeBackup(filename, content, keep = 45) {
    if (!isAutoBackupFilename(filename)) throw new Error('Invalid automatic backup filename');
    const text = String(content ?? '');
    if (isDesktop) {
      return invoke('write_backup', { filename, content: text, keep });
    }
    if (isAndroid) {
      const path = `${BACKUP_DIRECTORY}/${filename}`;
      await Filesystem.writeFile({
        path,
        data: text,
        directory: Directory.Documents,
        encoding: Encoding.UTF8,
        recursive: true,
      });
      const tracked = readAndroidManifest();
      tracked.add(filename);
      writeAndroidManifest(tracked);
      return `Documents/${path}`;
    }
    return downloadText(filename, text, 'application/json');
  },

  async pruneBackups(keep) {
    // Rust write_backup performs desktop pruning using its private manifest.
    if (isAndroid) await pruneAndroidBackups(keep);
  },
};
