// Developer and copyright: Santosh Phuyal, 2026.
import { backupManager, COPYRIGHT, DEVELOPER } from './auto-backup.js';
import { evaluateArithmetic } from './arithmetic.js';
import { sanitizeSettingsForBackup, validateBackupImport } from './import-validation.js';
import { nativeBridge } from './native-bridge.js';

if (typeof window !== 'undefined') {
  window.KharchaNative = nativeBridge;
  window.KharchaBackup = backupManager;
  window.KharchaImport = {
    validate: validateBackupImport,
    sanitizeSettings: sanitizeSettingsForBackup,
  };
  window.KharchaArithmetic = { evaluate: evaluateArithmetic };
  window.KharchaAppInfo = { developer: DEVELOPER, copyright: COPYRIGHT };

  // Main-app persistence is legacy code. Keep failures visible instead of
  // letting its storage helper silently discard them.
  window.addEventListener('kharcha-storage-error', (event) => {
    let toast = document.getElementById('kharcha-storage-error-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'kharcha-storage-error-toast';
      toast.setAttribute('role', 'alert');
      toast.setAttribute('aria-live', 'assertive');
      Object.assign(toast.style, {
        position: 'fixed',
        left: '50%',
        bottom: '5.5rem',
        transform: 'translateX(-50%)',
        zIndex: '10000',
        maxWidth: 'min(92vw, 34rem)',
        padding: '0.85rem 1rem',
        borderRadius: '0.85rem',
        background: '#7f1d1d',
        color: '#fff',
        boxShadow: '0 8px 24px rgba(0,0,0,.25)',
        font: '600 14px/1.4 system-ui, sans-serif',
      });
      document.body.appendChild(toast);
    }
    const detail = event.detail || {};
    toast.textContent = `This change could not be saved to this device${detail.key ? ` (${detail.key})` : ''}. Export a backup and check available storage.`;
    clearTimeout(toast.dismissTimer);
    toast.dismissTimer = setTimeout(() => toast.remove(), 8000);
  });

  // The uploaded app already uses these two hooks for manual export/copy.
  // Keep them working on every runtime without modifying its minified bundle.
  if (!window.KharchaAndroid) {
    window.KharchaAndroid = {
      saveFile: (filename, content, mimeType) => nativeBridge.saveFile(filename, content, mimeType),
      copyText: (text) => nativeBridge.copyText(text),
    };
  }
  backupManager.start();
}
