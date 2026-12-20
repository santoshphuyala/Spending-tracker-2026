# Kharcha Tracker

Developer and copyright: **Santosh Phuyal**

Copyright © 2026 Santosh Phuyal. All rights reserved.

Kharcha Tracker is an offline Nepali spending tracker shared by a browser, a Windows Tauri desktop app, and a Capacitor Android app. The self-contained web app is generated as `index.html`; the same file is used by Tauri and Capacitor.

## Automatic backups

Open **More → Backup & restore → Automatic backup**. The optional feature is disabled by default and works without OAuth, cloud API keys, or a cloud service.

- Choose **Every 30 minutes**, **Hourly**, **Every 6 hours**, or **Daily**.
- The snapshot includes app localStorage (excluding the optional UI-lock PIN), readable IndexedDB databases/object stores (including blobs), and app-owned files, plus restore-compatible transaction, shopping, wishlist, settings, category, and account fields. File capture never scans the whole device or accepts a page-supplied path. If native app-file capture fails, the snapshot is still written but is explicitly marked **partial** in the backup panel and JSON.
- JSON restore validates and restores the six core app data groups (transactions, shopping, wishlist, settings, categories, accounts). IndexedDB records and app-owned file payloads are retained in the archive but are not re-created by the current importer; the restore dialog warns when those archive-only sections contain data.
- **Windows desktop:** choose a native sync folder once. The folder can be a Dropbox, Google Drive, or other desktop-sync folder; the cloud client uploads the JSON files automatically. The selected path is stored by Rust in Tauri's app config directory, not supplied by the page.
- **Android:** automatic backups are written with `@capacitor/filesystem` to public **Documents/Backups**.
- **Browser:** backups fall back to timestamped JSON downloads.
- Automatic files use the `kharcha-auto-` prefix and are limited to 45 tracked automatic backups by default (configurable from 30–60 in the manager). Manual exports and unrelated files are not pruning candidates.
- Unchanged automatic snapshots are skipped using a SHA-256 fingerprint (with a deterministic fallback). **Back up now** always creates a new timestamped file.
- If a snapshot exceeds 32 MB, the app retries without heavy blob/binary payloads and reports that omission in the status line. Backups can also be partial if native app-owned file capture encounters read errors.
- The scheduler runs only while the browser tab or native app process is alive. Closing the app stops it; mobile/desktop operating systems may pause timers in the background. It is not a guaranteed background job or off-device sync service.
- **Clear folder** only forgets the desktop folder selection; it does not delete backup files.

Backup configuration is persisted in localStorage under `kharcha_auto_backup_config_v1`. No backup data is sent to a cloud API by the app itself.

## Security and recovery limits

- Transactions and settings are stored locally without encryption. The optional PIN is a convenience UI lock only; it is stored on-device and is **not** a security boundary or encryption. The PIN is not included in new backup exports.
- Automatic and manual JSON backups are unencrypted and contain financial data. Store them only in a location you trust; a selected Dropbox/Google Drive folder is synchronized by that provider's client.
- Android disables operating-system app-data backups (`allowBackup=false`) to avoid silently copying local financial records to a device backup. User-created exports in Documents remain ordinary files and are not encrypted.
- The browser scheduler cannot run after the tab or browser is closed. Use **Back up now** before closing if you need a fresh copy.
- The AD/BS table labels years 2100–2199 as indicative projections; these future dates are not verified for financial reporting. Prefer dates in the verified range and confirm important dates against an authoritative Nepali calendar.

## Web

Open `index.html` in a modern browser, or serve the repository with any static HTTP server. No web build step is needed to use the generated file.

## Development and tests

Use Node.js 22 or newer. Native builds also need JDK 21 and Android SDK 36 (Android), or the pinned Rust 1.100.1 toolchain and Tauri build prerequisites (Windows).

```bash
npm ci
npm audit --audit-level=high
npm run build       # regenerate index.html, dist/index.html, and the Android asset
npm test            # unit tests + all-in-one HTML smoke test
npm run check       # syntax checks + tests
npx cap sync android
node scripts/verify-capacitor.mjs
```

`web/template.html` is the source template; run the build rather than editing generated copies. Shared runtime modules live in `web/native-bridge.js`, `web/auto-backup.js`, `web/import-validation.js`, and `web/arithmetic.js`. The imported legacy React application is still a minified bundle because its original source was not supplied; the few integration points use explicit markers checked by the build instead of matching arbitrary minifier output. Recovering and modularizing the original UI source remains a separate follow-up.

## Android

The Capacitor project is in `android/`. Its WebView origin remains `https://kharcha.local/`, preserving the origin used by the earlier Android wrapper and its localStorage/IndexedDB data.

```bash
npm run build
npx cap sync android
cd android
./gradlew :app:assembleDebug
```

The Android build uses Capacitor 8, Android Gradle Plugin 8.13, compile SDK 36, and JDK 21. The debug APK is generated at `android/app/build/outputs/apk/debug/app-debug.apk`. Android 10 may require legacy external-storage compatibility for public Documents; the manifest includes the required compatibility setting and permissions. On Android 11+, Capacitor limits Documents access to files/folders created by this app. OS-level app-data backup is disabled; user-created exports remain ordinary Documents files.

## Windows desktop

The Tauri project is in `src-tauri/`. It provides these native commands through the shared bridge:

- `backup_dir`
- `pick_backup_dir` (rfd folder picker parented to the calling window)
- `clear_backup_dir`
- `write_backup`
- `read_app_files` (app-owned data/config files only; no caller-supplied path)

The Rust side validates automatic filenames, writes UTF-8 JSON, persists the chosen folder in `app.path().app_config_dir()`, and prunes only tracked automatic backups. Retention is restricted to 30–60 files, and manual backup files are never deletion candidates. File snapshots exclude backup bookkeeping and automatic backup files to avoid recursive growth.

```bash
npm run build
npm run tauri build
```

The Windows NSIS setup is generated under `src-tauri/target/release/bundle/nsis/`.

## GitHub Actions artifacts

- [Android workflow](.github/workflows/android-apk.yml) builds and uploads `kharcha-native-apk`.
- [Windows workflow](.github/workflows/windows-installer.yml) tests the Rust commands, builds the NSIS installer, and uploads `kharcha-windows-installer`.

See [REVIEW.md](REVIEW.md) for the review history, [docs/device-acceptance.md](docs/device-acceptance.md) for platform test steps, and [NOTICE](NOTICE) for attribution.
