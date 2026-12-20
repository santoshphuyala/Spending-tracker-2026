# Code review and platform notes

## Original uploaded app

The uploaded file was a self-contained, minified React 19 and Tailwind application (approximately 391 KB). It included localStorage persistence, IndexedDB legacy-data migration, AD/BS calendar features, loans, shopping, wishlist, budgets, reports, and backup tools. No external runtime script or stylesheet dependency was found.

Earlier fixes retained in this branch:

1. **Erase all** clears transactions instead of restoring demo data.
2. Viewport zoom is allowed for accessibility.
3. The bundled script is a classic end-of-body script for broader WebView compatibility.
4. Manual JSON/CSV export and clipboard behavior are routed through the shared native bridge.

## Desktop and Android integration

- Added a Tauri 2 Windows desktop wrapper and NSIS installer configuration.
- Added Capacitor 6 Android integration while preserving the `https://kharcha.local/` WebView origin.
- Added `@capacitor/filesystem` and `@capacitor/clipboard`; `cap sync` generates the plugin manifest used by CI verification.
- Added original app-icon artwork and Santosh Phuyal developer/copyright metadata in the web UI, package metadata, Android manifest/resources, Tauri bundle metadata, README, and NOTICE.

## Automatic backup review

The optional scheduler snapshots localStorage, IndexedDB (including blobs), and app-owned files, uses native desktop/Android destinations, and downloads in a plain browser. It does not use OAuth or cloud API keys. Desktop sync-folder cloud uploading is performed by the user's chosen desktop cloud client, not by this app. File enumeration is restricted to Tauri app data/config directories and fixed Android app-owned folders; it never scans the whole device or accepts a page-supplied path.

The Rust commands accept no destination path from JavaScript. Automatic filenames are strictly validated, and a private manifest ensures pruning only touches files written as automatic backups. Android uses a corresponding local manifest for retention. Browser downloads cannot be pruned by a browser and are left to the user.

## Remaining improvements recommended

- **Security:** the optional PIN is stored in localStorage and defaults to `1234`. This is only a UI lock, not encryption. Use Android Keystore or device biometric authentication for sensitive financial data, and remove the default-PIN hint.
- **Maintainability:** recover the unminified React source and source maps, split the large bundle into modules, and expand automated tests. The current minified file is difficult to audit and maintain.
- **Calculator safety:** the calculator uses `Function` after a character check. Replace it with a small arithmetic parser rather than dynamic code evaluation.
- **Import and storage robustness:** validate the complete backup schema, handle malformed records explicitly, and surface localStorage quota/write failures instead of failing silently.
- **Calendar accuracy:** BS years 2100–2199 are described as indicative projections. Verify them against an authoritative calendar before relying on them for financial records.
- **Device testing:** test the native folder picker, public Documents permissions, IndexedDB migration, printing/PDF behavior, and Windows WebView2 behavior on physical devices. Automated CI verifies compilation and the shared HTML, not every device-specific interaction.

## Validation performed locally

- JavaScript syntax checks passed for the new shared modules and build scripts.
- Ten Node tests passed: configuration, filenames, localStorage/IndexedDB/app-file snapshots, blob and heavy-file handling, unchanged-data skipping, manual backups, oversized-snapshot retry, settings persistence, the all-in-one HTML smoke test, and mocked Tauri IPC commands.
- The generated all-in-one HTML passed jsdom render smoke tests in browser and mocked Tauri runtimes, exposing the More-screen backup panel and attribution footer without JavaScript errors.
- `npx cap sync android` completed and `capacitor.plugins.json` contains both Filesystem and Clipboard plugins.
- Android compilation and Windows NSIS compilation are delegated to the GitHub Actions workflows because this sandbox has no Java or Rust toolchain.
