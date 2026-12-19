# Kharcha Tracker Pro — Android test build

This is the Capacitor Android wrapper for the Kharcha Tracker Pro web app.

- **Android application ID:** `com.santoshphuyala.kharchatrackerpro`
- **App label:** Kharcha Tracker Pro
- **Minimum Android:** API 23 (Android 6.0)
- **Build type:** debug APK for testing; it is not a signed Play Store release.

## Build locally

Requirements: Node.js 20+, JDK 21, Android SDK Platform 35, Android Build Tools 35 (and 34), and Android platform tools.

```bash
npm ci
npm run android:apk
```

The APK is written to:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

Install it on an attached, authorized Android device with:

```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

## Get the APK from GitHub Actions

The workflow at `.github/workflows/android-apk.yml` builds the debug APK on pushes to `main`, pull requests, and manual runs. Once the project is pushed to GitHub:

1. Open the repository's **Actions** tab.
2. Select **Build Android APK** and open the latest successful run.
3. Download the **Kharcha-Tracker-Pro-debug** artifact.
4. Extract the ZIP to get `app-debug.apk`.

GitHub keeps the artifact for 30 days. The debug APK is installable for testing; Play Store distribution requires a release build signed with your own private upload key.

## Existing web data

The app attempts a one-time, read-only migration from the legacy Kharcha Tracker IndexedDB database named `kharcha` when there is no Kharcha Pro data already stored locally. The Android installation has its own app storage; it does not automatically share data with a browser installation or a different Android app install. Use backup/restore to transfer records between devices.

## Repository setup note

The referenced GitHub repository was empty when inspected, so it has no base branch for a pull request yet. The first upload should create the initial `main` branch; future changes can then be submitted as pull requests.
