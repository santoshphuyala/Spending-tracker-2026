# Distribution artifacts

The APK and Windows setup executable in this folder are the native build outputs produced by the Android and Windows GitHub Actions workflows.

- `kharcha-tracker-android-debug.apk` is a debug APK. It is suitable for sideload/testing, not a signed Play Store release.
- `kharcha-tracker-windows-setup.exe` is the Windows NSIS installer.

To refresh both files, dispatch `.github/workflows/publish-distribution.yml` on this branch and provide the run IDs for successful APK and Windows installer workflows. The workflow downloads those verified artifacts, replaces these files, and force-pushes the update to the selected branch.
