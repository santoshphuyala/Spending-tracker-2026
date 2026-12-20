# Review status and remaining platform checks

## Improvements applied

- The backup scheduler records the last attempt independently of the last successful backup, backs off after unchanged/failed attempts, and reschedules when a destination is missing.
- Native file-read errors and traversal limits are recorded in snapshots and surfaced as partial-backup status instead of a misleading success message.
- JSON restore now validates transaction/list/settings and archive-section shapes, supports current and legacy formats, restores the six core app data groups, and rolls back localStorage writes if a multi-key restore fails. Archive-only IndexedDB/native-file sections trigger a warning instead of a false claim of complete recovery.
- Manual JSON export now includes the restore-compatible account/category data and omits the local PIN. Automatic snapshots also exclude the PIN and lock-enabled flag.
- Local app storage write errors show a visible warning. Backup-settings persistence failures remain visible as well.
- The optional four-digit PIN is described as a convenience UI lock, not encryption; the default PIN and hint were removed. JSON backups are explicitly labeled unencrypted, Android OS app-data backup is disabled, and the README explains the remaining data-protection limits.
- The calculator uses a small arithmetic parser instead of `Function`; the Tauri CSP no longer allows `unsafe-eval`.
- Capacitor was upgraded to 8.7.1 with matching Android/plugin versions. The Android project now targets the corresponding JDK 21 / AGP 8.13 / SDK 36 toolchain. NPM audit checks are included in CI.
- Both native workflows now run on pull requests. Tests cover the scheduler failure paths, partial snapshots, complete and failed restore, PIN omission, arithmetic parsing, security configuration, and generated Android HTML consistency.
- Build integration points are explicit markers rather than exact matches against minifier output. The checked-in Android HTML asset is tested against the generated browser HTML.
- The browser timer limitation and unverified 2100–2199 Bikram Sambat projections are stated in the UI/docs. A repeatable native/browser acceptance checklist is in [docs/device-acceptance.md](docs/device-acceptance.md).

## Remaining work that needs source data or native tooling

- **Original React source:** the repository only contains the supplied minified application bundle. Marker-based integration reduces build fragility, but recovering and modularizing the original source and source maps requires the upstream source; it is not present in this checkout.
- **Bikram Sambat accuracy:** the app labels 2100–2199 as unverified projections. Replacing those values or certifying conversion accuracy requires an authoritative calendar dataset and review; do not rely on the future-year projections for financial reporting.
- **Physical-device validation:** Android filesystem permissions, WebView background behavior, Windows folder-picker/OneDrive behavior, and printing need the manual acceptance checklist on supported devices. CI only compiles the native artifacts and runs mocks.
- **Cargo lockfile:** the Windows workflow now pins Rust 1.100.1, but this sandbox has no Cargo/Rust toolchain, so a `src-tauri/Cargo.lock` could not be generated and validated here. Generate and commit it from a Rust-enabled environment before treating native Rust dependency resolution as fully reproducible.

## Validation

- `npm run check` passed: 24 tests, including generated HTML/browser/Tauri mocks.
- `npm audit --audit-level=high` and `npm audit --omit=dev` reported zero vulnerabilities.
- `npx cap sync android` and `node scripts/verify-capacitor.mjs` passed with Capacitor 8 plugins.
- `git diff --check` passed.
- APK/Gradle and Rust/Windows builds were not run locally: Java and Cargo/Rust are not installed in this sandbox. Physical-device checks remain release-candidate tasks.
