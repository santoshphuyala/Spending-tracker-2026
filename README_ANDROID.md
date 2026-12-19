# Kharcha Tracker Pro — Android test build

This is the Capacitor Android wrapper for the Kharcha Tracker Pro web app
(see [README.md](README.md) for features and web development).

- **Android application ID:** `com.santoshphuyala.kharchatrackerpro`
- **App label:** Kharcha Tracker Pro
- **Minimum Android:** API 23 (Android 6.0)
- **Build type:** debug APK for testing; it is not a signed Play Store release.

## Build locally

Requirements: Node.js 20+, JDK 21, Android SDK Platform 35 and
Android Build Tools 35 (and 34), and Android platform tools.

```bash
npm ci
npm run android:apk
```

`npm run android:apk` builds the web app, syncs it into `android/`, and
runs Gradle `assembleDebug` through `scripts/build-apk.mjs`, which picks
`gradlew.bat` on Windows and `./gradlew` elsewhere. The APK is written to:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

Install it on an attached, authorized Android device with:

```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

To regenerate launcher icons/splash screens after replacing
`resources/icon.png` / `resources/splash.png`:

```bash
pip install pillow   # one-time
npm run assets       # python3 scripts/generate-android-icons.py
```

## Get the APK from GitHub Actions

The workflow at `.github/workflows/android-apk.yml` runs on pushes to
`main`, pull requests, and manual runs. It first typechecks, tests,
builds the web app, and audits dependencies; only then does it build
the debug APK. Once a run is green:

1. Open the repository's **Actions** tab.
2. Select **Build Android APK** and open the latest successful run.
3. Download the **Kharcha-Tracker-Pro-debug** artifact.
4. Extract the ZIP to get `app-debug.apk`.

GitHub keeps the artifact for 30 days. The debug APK is installable for
testing; Play Store distribution requires a release build signed with
your own private upload key (below).

## Existing web data & legacy migration

Pro data is stored in the WebView's local storage (`kharcha-pro:v1`) on
the device. The Android installation has its own app storage; it does
not automatically share data with a browser installation or a different
Android app install. Use the in-app **Backup & restore** (JSON
export/import) to transfer records between devices.

On first launch — only when no Pro data exists locally yet — the app
makes a one-time, **read-only** attempt to migrate records from the
legacy Kharcha Tracker IndexedDB database named `kharcha`. The mapper
in `src/lib/migration.ts` accepts common legacy field variants
(`title`/`name`, float-rupee `amount` or integer `amountPaisa`,
`date`/`createdAt`, `type`/`kind`) and skips records it cannot
understand. The legacy database is never modified or deleted.

## Release signing (Play Store) — read before you generate a key

> ⚠️ **Pre-release blocker:** `compileSdkVersion`/`targetSdkVersion`
> are 35 (`android/variables.gradle`), below current Play submission
> requirements. Before a Play release, upgrade Capacitor to a major
> that targets the then-required API level (this also raises the
> Android Gradle Plugin) and re-verify `cap sync` + a full build —
> don't just bump the SDK numbers. Debug APKs for sideload testing are
> unaffected.

When you do set up a release build:

1. Generate an upload key and keep it **outside** the repository
   (password manager / offline backup). Losing it means Google must
   reset your upload key.
2. Signing files are git-ignored and must stay that way: `*.jks`,
   `*.keystore`, `keystore.properties` (root and `android/` ignore
   rules), plus `.env*` and `google-services.json` if you add secrets.
3. Reference the key from a local, ignored `keystore.properties` — never
   hardcode passwords in `build.gradle`. There is deliberately **no**
   signing config committed in `android/app/build.gradle` today.
4. Bump `versionCode` (integer, increment each upload) and
   `versionName` in `android/app/build.gradle` for every release.
5. Build a signed bundle (`bundleRelease` → `.aab`) for Play upload;
   debug APKs are only for sideload testing.

Do not paste GitHub passwords or access tokens into chat; authenticate
with GitHub on your own computer.
