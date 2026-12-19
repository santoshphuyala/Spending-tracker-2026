#!/usr/bin/env node
/**
 * Cross-platform APK builder (fixes the old `cd android && ./gradlew`
 * npm script, which fails on Windows where the wrapper is gradlew.bat).
 *
 * Usage:
 *   node scripts/build-apk.mjs            # run assembleDebug
 *   node scripts/build-apk.mjs --dry-run  # print the resolved command
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const androidDir = path.join(repoRoot, "android");
const isWindows = process.platform === "win32";
const gradleWrapper = path.join(androidDir, isWindows ? "gradlew.bat" : "gradlew");
const args = ["assembleDebug"];

if (process.argv.includes("--dry-run")) {
  console.log(`(cd android && ${path.basename(gradleWrapper)} ${args.join(" ")})`);
  process.exit(0);
}

if (!existsSync(gradleWrapper)) {
  console.error(
    `Gradle wrapper not found at ${gradleWrapper}.\n` +
      "The android/ project may be missing. Run: npm run android:add && npm run android:sync",
  );
  process.exit(1);
}

const result = spawnSync(gradleWrapper, args, {
  cwd: androidDir,
  stdio: "inherit",
  // .bat files need a shell on Windows; harmless elsewhere.
  shell: isWindows,
});

if (result.error) {
  console.error(
    `\nFailed to launch Gradle (${result.error.message}).\n` +
      "Android builds need JDK 21 and the Android SDK — see README_ANDROID.md.",
  );
  process.exit(1);
}

process.exit(result.status ?? 1);
