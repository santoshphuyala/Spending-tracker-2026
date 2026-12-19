#!/usr/bin/env node
/**
 * Regenerate src/lib/bsMonthLengths.ts from a `bs_cal_data … bs.js` file
 * (window.BS_CAL_L month-length map with BS_CAL_Y0/BS_CAL_Y1/BS_CAL_BASE).
 *
 * Usage:
 *   node scripts/import-bs-calendar.mjs [path-to-bs-cal-data.js]
 *   (default: resources/bs-cal-data-2000-2199.js)
 *
 * The generated table is compact arrays [Baisakh..Chaitra] per BS year.
 * Sanity checks: every year has 12 months totalling 365 or 366 days.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath =
  process.argv[2] ?? path.join(repoRoot, "resources/bs-cal-data-2000-2199.js");
const outPath = path.join(repoRoot, "src/lib/bsMonthLengths.ts");

const code = readFileSync(sourcePath, "utf8");
const fakeWindow = {};
// The data file only assigns window.BS_CAL_* values/functions; running it
// against a throwaway object is safe (no DOM access).
new Function("window", code)(fakeWindow);

const { BS_CAL_Y0: y0, BS_CAL_Y1: y1, BS_CAL_L: table, BS_CAL_BASE: base } = fakeWindow;
if (!Number.isInteger(y0) || !Number.isInteger(y1) || !table || !Number.isFinite(base)) {
  throw new Error("Source file missing BS_CAL_Y0/BS_CAL_Y1/BS_CAL_L/BS_CAL_BASE");
}

const baseIso = new Date(base).toISOString().slice(0, 10);
const lines = [];
lines.push(`// Bikram Sambat month lengths (days, Baisakh..Chaitra) for BS ${y0}-${y1}.`);
lines.push(`// Source: ${path.basename(sourcePath)} — BS_CAL_L map, imported with`);
lines.push(`// scripts/import-bs-calendar.mjs. 1 Baisakh ${y0} BS = ${baseIso} AD`);
lines.push(`// (BS_CAL_BASE). Far-future BS tables are astronomical projections`);
lines.push(`// and may differ by a day between sources.`);
lines.push(`export const BS_FIRST_YEAR = ${y0};`);
lines.push(`export const BS_LAST_YEAR = ${y1};`);
lines.push(`export const BS_MONTH_LENGTHS: readonly (readonly number[])[] = [`);

for (let y = y0; y <= y1; y++) {
  const row = table[y];
  if (!Array.isArray(row) || row.length !== 12) {
    throw new Error(`BS ${y}: expected 12 month lengths`);
  }
  const total = row.reduce((a, b) => a + b, 0);
  if (total !== 365 && total !== 366) {
    throw new Error(`BS ${y}: month lengths total ${total}, expected 365 or 366`);
  }
  lines.push(`  [${row.join(",")}], // ${y}`);
}
lines.push(`];`);
lines.push(``);

writeFileSync(outPath, lines.join("\n"));
console.log(`wrote ${outPath} (BS ${y0}-${y1}, base ${baseIso})`);
