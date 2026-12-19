# Put this app into the GitHub repository

The repository `santoshphuyala/Spending-tracker-2026` was empty when checked. That means there is no default branch/base for a pull request yet. The first upload must create `main`; after that, later updates can be sent as PRs.

1. Download and extract `kharcha-tracker-pro-capacitor.zip` on your computer.
2. Clone your empty repo and copy the extracted project files into it:

   ```bash
   git clone https://github.com/santoshphuyala/Spending-tracker-2026.git
   cd Spending-tracker-2026
   # Copy the extracted project contents here, including the hidden .github directory.
   git add .
   git commit -m "Add Kharcha Tracker Pro Capacitor Android app"
   git branch -M main
   git push -u origin main
   ```

3. On GitHub, open **Actions** → **Build Android APK**. Wait for the workflow to finish successfully, open its run, and download the `Kharcha-Tracker-Pro-debug` artifact. It contains `app-debug.apk` and is retained for 30 days.

The APK is a debug-signed test build, not a Play Store release. Keep your upload/signing key private if you later set up a release build. Do not paste GitHub passwords or access tokens into chat; authenticate with GitHub on your own computer.
