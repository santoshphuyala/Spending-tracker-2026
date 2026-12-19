# Kharcha Tracker Pro — खर्च ट्र्याकर प्रो

A personal spending tracker for Nepal, built as a single-page React app
that also ships as an Android app via [Capacitor](https://capacitorjs.com/).
All data stays on your device — there is no server and no account.

- **Application ID:** `com.santoshphuyala.kharchatrackerpro`
- **Android (debug) build:** see [README_ANDROID.md](README_ANDROID.md)

## Features

- **Expense & income tracking** with categories, optional notes, and
  **quick-add** presets (tea, lunch, bus fare, mobile recharge)
- **Monthly budget** with a progress bar, driven by the selected month
- **AD / BS calendar toggle everywhere** — dates display in Gregorian
  or Bikram Sambat, and every date input (transaction date, loan date,
  report month) is a calendar picker that browses in the selected
  calendar (table-driven conversion, supported BS 2000–2199);
  picking a BS day stores the exact AD date and vice versa
- **English / नेपाली UI** toggle (the page language attribute follows)
- **Loans** — record money lent/borrowed, track outstanding totals,
  mark settled
- **Wishlist** — items with estimated cost, bought/not-bought state,
  and a running "still to buy" total
- **Reports** — income/expense/balance summary and spending by category
  for the selected month
- **Backup & restore** — export/import the full dataset as JSON
  (`kharcha-backup-YYYY-MM-DD.json`) to move between browser, WebView,
  and devices
- **Legacy migration** — on first run (no Pro data stored yet), records
  are imported read-only from the legacy Kharcha Tracker IndexedDB
  database named `kharcha`, if present. See
  [`src/lib/migration.ts`](src/lib/migration.ts) for the (deliberately
  forgiving) field mapping; the legacy data is never modified.

## Money model

Amounts are stored and totalled as **integer paisa** (1 rupee = 100
paisa) — never floating-point rupees — so totals can't drift from
rounding error. User-entered strings like `1,250.50` or `रू 500` are
converted with string arithmetic in [`src/lib/money.ts`](src/lib/money.ts).

## Run locally (web)

Requirements: **Node.js 20+** (see `.nvmrc` / `engines` in
`package.json`).

```bash
npm ci
npm run dev        # http://localhost:5173
```

The dev server binds to localhost by default. To expose it on your LAN
(or in a hosted preview) opt in explicitly:

```bash
VITE_DEV_HOST=0.0.0.0 VITE_ALLOWED_HOSTS=.e2b.app npm run dev
```

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run typecheck` | `tsc --noEmit` (strict) |
| `npm test` | Vitest unit + smoke tests |
| `npm run build` | Typecheck **and** production build to `dist/` (single-file HTML) |
| `npm run preview` | Preview the production build |
| `npm run android:sync` | Build web assets and sync into `android/` |
| `npm run android:apk` | Build + sync + `assembleDebug` (cross-platform wrapper) |
| `npm run android:open` | Open the project in Android Studio |
| `npm run assets` | Regenerate Android icons/splash from `resources/` (needs Pillow) |

## Data & privacy

- State lives in the browser/WebView `localStorage` under
  `kharcha-pro:v1`; preferences (language, calendar) under
  `kharcha-pro:prefs`. Nothing is sent over the network.
- Clearing site/app storage deletes the data — export a JSON backup
  first if you need it elsewhere.
- Backup/import validates every field (`src/lib/state.ts`): float
  "paisa", impossible dates, and non-Positive amounts are dropped
  rather than imported.

## Tests

```bash
npm test
```

Coverage focuses on the logic that can silently lose or corrupt money
data: money parsing/formatting (`money.test.ts`), AD↔BS conversion
against published anchor dates (`calendar.test.ts`), backup
round-trip and tamper rejection (`backup.test.ts`), legacy record
mapping (`migration.test.ts`), plus an app render smoke test
(`App.test.tsx`). CI runs typecheck + tests + build + `npm audit`
before the Android job (`.github/workflows/android-apk.yml`).

## Project layout

```
index.html                  App shell (metadata, viewport, favicon)
src/
  main.tsx                  Entry point
  App.tsx                   UI: summary, quick-add, transactions, loans,
                            wishlist, reports, backup/restore
  index.css                 Tailwind entry
  components/
    DatePicker.tsx          AD/BS-aware date & month pickers (popover grid)
  lib/
    money.ts                Integer-paisa parse/format
    calendar.ts             AD <-> Bikram Sambat conversion (table-driven)
    bsMonthLengths.ts       BS month-length table, BS 2000-2199 (see Credits)
    state.ts                AppState sanitizers + localStorage persistence
    backup.ts               JSON backup export/import validation
    migration.ts            Read-only legacy IndexedDB (`kharcha`) import
    i18n.ts                 EN / ने string bundles (compile-time completeness)
    types.ts, utils.ts
scripts/
  build-apk.mjs             Cross-platform Gradle wrapper launcher
  generate-android-icons.py Icon/splash generator (Pillow)
  import-bs-calendar.mjs    Regenerates src/lib/bsMonthLengths.ts from resources/bs-cal-data-*.js
android/                    Capacitor Android project (generated by `cap add`)
resources/                  icon.png (1024²) + splash.png sources
```

## Credits / licenses

- The BS month-length table in `src/lib/bsMonthLengths.ts` (BS
  2000–2199) is imported from `resources/bs-cal-data-2000-2199.js`
  (`BS_CAL_L`, base 1 Baisakh 2000 BS = 14 Apr 1943 AD) with
  `scripts/import-bs-calendar.mjs`. It agrees with published
  2080–2083 BS calendars (e.g. Digital Patro) at every anchor checked.
  Far-future BS tables are astronomical projections and may differ by
  a day between sources.
- Dependencies are listed in `package.json` / `package-lock.json`
  (MIT/Apache-2.0, as published by their authors).
- `npm audit` is currently clean (0 vulnerabilities). `package.json`
  pins a `tar` override (`^8.1.10`) because `@capacitor/cli@7.6.x`
  declares `tar@^7.5.3`, whose 7.x line is affected by high-severity
  extraction advisories with no fixed 7.x release; the override was
  verified against the Capacitor CLI commands this repo uses
  (`cap add`/`cap sync`). Revisit when upgrading Capacitor majors.

## Status / known limitations

- The Android output is a **debug-signed test APK**, not a Play Store
  release. Play submission additionally requires raising
  `targetSdkVersion` to the then-current required API (see the note in
  `android/variables.gradle`) and signing with your own upload key.
  Details in [README_ANDROID.md](README_ANDROID.md).
- BS conversion is limited to the embedded table (BS 2000–2199 ≈
  AD 1943–2143); dates outside it fall back to displaying the AD date,
  and the pickers clamp browsing to that range.
