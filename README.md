# Kharcha Tracker

Developer and copyright: **Santosh Phuyal**

Copyright © 2026 Santosh Phuyal. All rights reserved.

Kharcha Tracker is an offline Nepali spending tracker shared by a browser, a Windows Tauri desktop app, and a Capacitor Android app. The self-contained web app is generated as `index.html`; the same file is used by Tauri and Capacitor.

## Automatic backups

Open **More → Backup & restore → Automatic backup**. The optional feature is disabled by default and works without OAuth, cloud API keys, or a cloud service.

- Choose **Every 30 minutes**, **Hourly**, **Every 6 hours**, or **Daily**.
- The snapshot includes all localStorage entries, all readable IndexedDB databases/object stores (including blobs), and files from app-owned storage, plus restore-compatible transaction, shopping, wishlist, settings, category, and account fields. File capture never scans the whole device or accepts a page-supplied path.
- **Windows desktop:** choose a native sync folder once. The folder can be a Dropbox, Google Drive, or other desktop-sync folder; the cloud client uploads the JSON files automatically. The selected path is stored by Rust in Tauri's app config directory, not supplied by the page.
- **Android:** automatic backups are written with `@capacitor/filesystem` to public **Documents/Backups**.
- **Browser:** backups fall back to timestamped JSON downloads.
- Automatic files use the `kharcha-auto-` prefix and are limited to 45 tracked automatic backups by default (configurable from 30–60 in the manager). Manual exports and unrelated files are not pruning candidates.
- Unchanged automatic snapshots are skipped using a SHA-256 fingerprint (with a deterministic fallback). **Back up now** always creates a new timestamped file.
- If a snapshot exceeds 32 MB, the app retries without heavy blob/binary payloads and reports that omission in the status line.
- **Clear folder** only forgets the desktop folder selection; it does not delete backup files.

Backup configuration is persisted in localStorage under `kharcha_auto_backup_config_v1`. No backup data is sent to a cloud API by the app itself.

## Web

Open `index.html` in a modern browser, or serve the repository with any static HTTP server. No web build step is needed to use the generated file.

## Development and tests

```bash
npm ci
npm run build       # regenerate index.html, dist/index.html, and the Android asset
npm test            # unit tests + all-in-one HTML smoke test
npm run check       # syntax checks + tests
npx cap sync android
node scripts/verify-capacitor.mjs
```

The HTML template is `web/template.html`. Shared runtime code is in `web/native-bridge.js` and `web/auto-backup.js`; the build uses esbuild to bundle the Capacitor and Tauri APIs into the classic script expected by the uploaded app.

## Android

The Capacitor project is in `android/`. Its WebView origin remains `https://kharcha.local/`, preserving the origin used by the earlier Android wrapper and its localStorage/IndexedDB data.

```bash
npm run build
npx cap sync android
cd android
./gradlew :app:assembleDebug
```

The debug APK is generated at `android/app/build/outputs/apk/debug/app-debug.apk`. Android 10 may require legacy external-storage compatibility for public Documents; the manifest includes the appropriate legacy setting and permissions. Newer Android versions allow the app-created backup folder through Capacitor Filesystem.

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

See [REVIEW.md](REVIEW.md) for the original review and remaining platform-testing notes. See [NOTICE](NOTICE) for attribution.
