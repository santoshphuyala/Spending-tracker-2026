# Pocketwise

Pocketwise is an original, clean-room personal finance project. It does not copy the code, artwork, branding, or APK of another application.

## Native Android app

The native project is in [`android/`](android/). It uses plain Java and platform Android widgets, with no app-library dependencies.

### Features

- Dashboard with balance, monthly income, expenses, and cash-flow summaries
- Add, edit, search, filter, and delete income and expense transactions
- Recurring transaction templates with automatic due-date generation
- Category budgets with progress and remaining amounts
- Monthly reports and native report sharing
- Local JSON persistence through `SharedPreferences`
- Demo data reset, data clearing, currency selection, and an original launcher icon

### Build locally

Install JDK 17 and Android SDK 35, then run:

```bash
cd android
./gradlew :app:assembleDebug
```

The debug APK is generated at:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

You can also open the `android/` directory in Android Studio.

### Build with GitHub Actions

The workflow at [`.github/workflows/android-apk.yml`](.github/workflows/android-apk.yml) assembles the debug APK on pushes and manual workflow dispatches. The resulting artifact is named `pocketwise-native-apk`.

## Web baseline

The repository also contains a dependency-free web version of the clean-room tracker.

```bash
npm run dev
```

Open `http://localhost:3000`. The web app keeps its data in browser `localStorage`; use its Settings page to export a JSON backup.
