# Native and browser acceptance checklist

Automated CI verifies the JavaScript, generated HTML, Rust backup helpers, Android compilation, and Windows installer compilation. It does not exercise Android storage permissions, real Windows dialogs/WebView2, or background scheduling on a device. Record the OS/device, app build, result, and notes for each release candidate.

## Browser

- [ ] Add/edit/delete a transaction; reload and verify it persists.
- [ ] Simulate unavailable/quota-exceeded localStorage and verify a visible save warning appears.
- [ ] Export JSON, import it into a clean profile, and verify transactions, shopping, wishlist, categories, accounts, and settings are restored.
- [ ] Import malformed JSON and verify no app state is changed.
- [ ] Enable automatic backup, leave the tab open through an interval, and verify a timestamped download; close the browser and confirm the scheduler is not represented as a background job.
- [ ] Verify the backup JSON contains no `passcode` or `passcodeEnabled` settings and is treated as unencrypted financial data.

## Android

- [ ] Install and upgrade the app; confirm the `https://kharcha.local/` origin preserves existing localStorage/IndexedDB data.
- [ ] Test Android 8/9, 10, 11+, and the current supported API: create a manual export and an automatic backup under Documents; verify file contents in a file manager.
- [ ] On Android 10, test the storage-permission prompt and denial path; on Android 11+, verify access stays within app-created files.
- [ ] Create more than the configured retention count; verify only manifest-tracked `kharcha-auto-*` files are pruned, never manual exports.
- [ ] Revoke storage permission or simulate a file read failure; verify the generated backup is clearly reported as partial or failed rather than complete.
- [ ] Background and resume the app; confirm timers may be delayed and the UI reports the last attempt accurately.
- [ ] Confirm clipboard, CSV export, print/PDF, PIN convenience lock, and full JSON restore work in the WebView.
- [ ] Confirm system app-data backup is disabled and Documents exports remain user-managed files.

## Windows desktop

- [ ] Choose, change, and clear a backup folder; verify that clearing forgets the path but leaves files untouched.
- [ ] Save to a normal folder and a desktop-sync folder; validate UTF-8 JSON and confirm synchronization is performed by the provider client.
- [ ] Verify retention prunes only manifest-tracked automatic backups and never deletes manual or unrelated files.
- [ ] Test folder-picker cancellation, inaccessible/read-only destinations, missing folders, and a full disk; confirm errors are visible and future attempts remain scheduled.
- [ ] Test backup collection with nested files, symlinks, and oversized files; verify traversal stays under app-owned roots and omissions are reported.
- [ ] Test WebView2 startup, lock/unlock, import/export, clipboard, and print/PDF.

## Release sign-off

| Platform / OS version | Build identifier | Tester | Result | Notes |
| --- | --- | --- | --- | --- |
|  |  |  |  |  |
