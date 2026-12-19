# Spending Tracker — Budget & Expense Manager (AD/BS)

A personal spending tracker for Nepal, built as a single-page React app
that also ships as an Android app via [Capacitor](https://capacitorjs.com/).
All data stays on your device — there is no server and no account.

This is an **independent implementation** whose feature set follows the
advanced capabilities of the classic "Spending Tracker" genre of budget
apps (flexible budget periods, budget mode with carryover, recurring
transactions, multi-account tracking, reports, and backups), with two
things added that genre usually lacks: full **AD ⇄ Bikram Sambat (BS)
calendar** support and an **English / नेपाली** UI.

- **Application ID:** `com.santoshphuyala.kharchatrackerpro`
- **Android (debug) build:** see [README_ANDROID.md](README_ANDROID.md)

## Features

### Budget periods & Budget Mode
- **Daily / Weekly / Biweekly / Monthly / Yearly** periods, with
  configurable week start day, month start day (1–28), and year start
  month — navigate with ‹ › and jump to Today; the Summary timeline can
  be scrubbed to any past/future period ("time travel")
- **Budget Mode**: set a per-period budget; income in the period raises
  the effective limit, and **carryover** rolls unspent budget forward
  (overspend never rolls a negative balance in)
- Per-category **monthly budgets** with over-budget highlighting

### Money
- **Multiple accounts** (cash, bank, wallet, …), each with its own
  currency and opening balance; **transfers** between accounts move
  money without counting as income/expense
- **Multi-currency** totals in your base currency using manual FX rates
  you set in Settings (amounts without a rate are excluded and flagged,
  never silently mis-converted)
- **Calculator-style amount entry** — type `250+50`, `(30+70)*2`,
  `100/4`…; negative expenses are **refunds** and reduce spending
- Amounts are stored as **integer minor units** (paisa/cents) — see
  *Money model* below

### Transactions
- Expense / income / transfer with payee, note, **tags**, cleared flag,
  account and category (categories have icons, colors, nesting via
  parents, and optional monthly budgets)
- **Recurring transactions** (daily → yearly, custom interval, optional
  end date) with anchor-based scheduling; editing or deleting offers
  **this occurrence / this and future / entire series**
- **Filter** by text, kind, account, category, tags, date range and
  cleared state; **sort** by date, amount, or name (either direction)

### Reports & export
- Category breakdown donut, cash-flow bars, and balance-over-time chart
  for the selected period
- **Print/PDF report** view (browser print → Save as PDF) and **CSV**
  export of any filtered transaction set
- **JSON backup** export/import (v2 format; legacy v1 backups from this
  app's predecessor import transparently with categories, budget and
  wishlist migrated)

### Privacy & preferences
- Optional **PIN lock** (4–6 digit, salted SHA-256 hash, stored locally)
- **Reminders** time preference, system/light/**dark** themes, base
  currency + symbol override, and full **reset data**
- Responsive layout that works on phones and tablets; all data in
  `localStorage` (`spending-tracker:v2`), nothing leaves the device

### Calendars & language
- **AD / BS toggle everywhere** — dates display in Gregorian or Bikram
  Sambat, and every date input is a calendar picker that browses in the
  selected calendar (table-driven conversion, supported BS 2000–2199);
  picking a BS day stores the exact AD date and vice versa
- **English / नेपाली UI** (the page language attribute follows)

### Extras
- **Loans** (lent/borrowed with outstanding totals), **savings goals**
  with progress and deadlines, and a **wishlist** with estimated costs
- **Legacy migration** — on first run, records are imported read-only
  from the legacy Kharcha Tracker IndexedDB database named `kharcha`,
  if present. See [`src/lib/migration.ts`](src/lib/migration.ts)

## Money model

Amounts are stored and totalled as **integer minor units** (1 rupee =
100 paisa) — never floating-point rupees — so totals can't drift from
rounding error. Expense amounts are signed (negative = refund). User
input like `1,250.50`, `रू 500`, or a calculator expression like
`250+50*2` is converted with string arithmetic and a small expression
parser (no `eval`) in [`src/lib/money.ts`](src/lib/money.ts).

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
  `spending-tracker:v2`; the legacy `kharcha-pro:v1` key is read once
  and migrated. Preferences (language, calendar) are stored alongside.
  Nothing is sent over the network.
- Clearing site/app storage deletes the data — export a JSON backup
  first if you need it elsewhere.
- Backup/import validates every field (`src/lib/state.ts`): float
  amounts, impossible dates, and non-positive transaction amounts are
  dropped rather than imported.

## Tests

```bash
npm test
```

Coverage focuses on the logic that can silently lose or corrupt money
data: money parsing/formatting and calculator expressions
(`money.test.ts`), AD↔BS conversion against published anchor dates
(`calendar.test.ts`), the finance engine — flexible periods, budget
carryover, recurring materialization and this/future/series edits,
filtering/sorting/CSV (`engine.test.ts`), backup round-trip, tamper
rejection and v1→v2 migration (`backup.test.ts`, `state.test.ts`),
PIN hashing (`pin.test.ts`), legacy record mapping
(`migration.test.ts`), plus an app render smoke test (`App.test.tsx`).
CI runs typecheck + tests + build + `npm audit` before the Android job
(`.github/workflows/android-apk.yml`).

## Project layout

```
index.html                  App shell (metadata, viewport, favicon)
src/
  main.tsx                  Entry point
  App.tsx                   UI: Summary, Transactions, Reports, Accounts,
                            Categories, Goals (loans/wishlist), Settings
  index.css                 Tailwind entry (+ class-based dark mode)
  components/
    DatePicker.tsx          AD/BS-aware date & month pickers (popover grid)
    CategoryIcon.tsx        Lucide icon map + colored category badges
    Charts.tsx              Donut / cash-flow / balance SVG charts
  lib/
    types.ts                v2 data model (accounts, categories,
                            transactions, recurring rules, goals, settings)
    engine.ts               Pure finance engine: periods, balances, FX,
                            budget carryover, recurring, filters, CSV
    money.ts                Integer-minor parse/format + amount expressions
    calendar.ts             AD <-> Bikram Sambat conversion (table-driven)
    bsMonthLengths.ts       BS month-length table, BS 2000-2199 (see Credits)
    state.ts                AppState sanitizers, v1->v2 migration, persistence
    backup.ts               JSON backup export/import (v1 + v2)
    pin.ts                  Salted PIN hashing helpers
    migration.ts            Read-only legacy IndexedDB (`kharcha`) import
    i18n.ts                 EN / ने string bundles (compile-time completeness)
    utils.ts
scripts/
  build-apk.mjs             Cross-platform Gradle wrapper launcher
  generate-android-icons.py Icon/splash generator (Pillow)
  import-bs-calendar.mjs    Regenerates bsMonthLengths.ts from raw tables
resources/
  bs-cal-data-2000-2199.js  Raw BS month-length source data
android/                    Capacitor Android project
```

## Credits

- BS month lengths (BS 2000–2199) converted from the published Bikram
  Sambat calendar data table (`resources/bs-cal-data-2000-2199.js`,
  base date 1 Baisakh 2000 BS = 1943-04-14 AD); see
  `scripts/import-bs-calendar.mjs`.
