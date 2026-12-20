// Developer and copyright: Santosh Phuyal, 2026.
import { backupManager, COPYRIGHT, DEVELOPER } from './auto-backup.js';
import { nativeBridge } from './native-bridge.js';

if (typeof window !== 'undefined') {
  window.KharchaNative = nativeBridge;
  window.KharchaBackup = backupManager;
  window.KharchaAppInfo = { developer: DEVELOPER, copyright: COPYRIGHT };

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
