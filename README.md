# Kharcha Tracker

The uploaded `Kharcha_Tracker.html` has been reviewed and normalized as `index.html`. The same reviewed file is bundled into the native Android app.

## Review changes

- Fixed **Erase all** so it clears transactions instead of restoring demo data.
- Restored viewport zoom for accessibility.
- Converted the bundled module script to a classic end-of-body script for broader WebView compatibility.
- Added native Android hooks for JSON/CSV export and clipboard copying.
- Added an offline WebView wrapper with JSON file-picker support.

See [REVIEW.md](REVIEW.md) for the full review and remaining recommendations.

## Web

Open `index.html` in a modern browser, or serve the repository with any static HTTP server. The app is self-contained and does not require a build step.

## Android

The native project is in `android/`. It uses plain Java and platform WebView APIs, with no app-library dependencies.

```bash
cd android
./gradlew :app:assembleDebug
```

The debug APK is generated at `android/app/build/outputs/apk/debug/app-debug.apk`.

On Android 10 and newer, exports are saved to `Downloads/KharchaTracker`. On older supported versions, they are saved in the app's external files directory.

## GitHub Actions

[`.github/workflows/android-apk.yml`](.github/workflows/android-apk.yml) builds the APK and uploads the `kharcha-native-apk` artifact. A manual dispatch can optionally publish the APK to the current branch as a download fallback when artifact storage is unreachable from a restricted network.
