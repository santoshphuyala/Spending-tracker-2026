import { BS_FIRST_YEAR, BS_MONTH_LENGTHS } from "./bsMonthLengths";

/**
 * AD (Gregorian) <-> Bikram Sambat (BS) conversion.
 *
 * BS month lengths vary by year (29–32 days) and have no leap-day rule,
 * so conversion is table-driven day counting from an anchor:
 * 1 Baisakh 2081 BS = 13 April 2024 AD (cross-checked against published
 * Nepali calendars for 2080–2083 BS). Supported BS range is derived
 * from the embedded table (BS 2000–2199 ≈ AD 1943–2143, imported from
 * `resources/bs-cal-data-2000-2199.js` via scripts/import-bs-calendar.mjs).
 */

export interface BsDate {
  year: number;
  /** 1–12 */
  month: number;
  /** 1–31/32 depending on month/year */
  day: number;
}

export const BS_MONTHS = [
  { en: "Baisakh", ne: "वैशाख" },
  { en: "Jestha", ne: "जेठ" },
  { en: "Ashadh", ne: "असार" },
  { en: "Shrawan", ne: "साउन" },
  { en: "Bhadra", ne: "भदौ" },
  { en: "Ashwin", ne: "असोज" },
  { en: "Kartik", ne: "कात्तिक" },
  { en: "Mangsir", ne: "मङ्सिर" },
  { en: "Poush", ne: "पुष" },
  { en: "Magh", ne: "माघ" },
  { en: "Falgun", ne: "फागुन" },
  { en: "Chaitra", ne: "चैत" },
] as const;

export const BS_LAST_YEAR = BS_FIRST_YEAR + BS_MONTH_LENGTHS.length - 1;

const DAY_MS = 86_400_000;

/** Whole days from 1 Baisakh BS_FIRST_YEAR to 1 Baisakh of `bsYear`. */
function daysBeforeBsYear(bsYear: number): number {
  let days = 0;
  for (let y = BS_FIRST_YEAR; y < bsYear; y++) {
    for (const len of BS_MONTH_LENGTHS[y - BS_FIRST_YEAR]) days += len;
  }
  return days;
}

const ANCHOR_BS_YEAR = 2081;
const ANCHOR_AD_DAY = Math.round(Date.UTC(2024, 3, 13) / DAY_MS); // 2024-04-13
const ANCHOR_OFFSET = daysBeforeBsYear(ANCHOR_BS_YEAR); // days from BS_FIRST_YEAR start to anchor

function adDayNumber(isoDate: string): number {
  const { y, m, d } = parseAdParts(isoDate);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

function dayNumberToIso(dayNumber: number): string {
  const dt = new Date(dayNumber * DAY_MS);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/* ------------------------------------------------------------------ */
/* AD helpers                                                          */
/* ------------------------------------------------------------------ */

export function parseAdParts(isoDate: string): { y: number; m: number; d: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) throw new Error(`Invalid AD date "${isoDate}", expected YYYY-MM-DD`);
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

/** True iff `isoDate` is "YYYY-MM-DD" and a real Gregorian calendar day. */
export function isValidAdDate(isoDate: string): boolean {
  try {
    const { y, m, d } = parseAdParts(isoDate);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return (
      dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
    );
  } catch {
    return false;
  }
}

/** Today's local calendar day as "YYYY-MM-DD" (not UTC-shifted). */
export function todayAd(): string {
  const now = new Date();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${m}-${d}`;
}

/** "YYYY-MM" bucket key for an AD date string. */
export function monthKeyOf(isoDate: string): string {
  return isoDate.slice(0, 7);
}

/* ------------------------------------------------------------------ */
/* AD <-> BS conversion                                                */
/* ------------------------------------------------------------------ */

export function adToBs(isoDate: string): BsDate {
  if (!isValidAdDate(isoDate)) throw new Error(`Invalid AD date "${isoDate}"`);
  // Days elapsed since 1 Baisakh BS_FIRST_YEAR.
  let remaining = adDayNumber(isoDate) - ANCHOR_AD_DAY + ANCHOR_OFFSET;
  if (remaining < 0) {
    throw new RangeError(`AD date ${isoDate} is before supported BS range`);
  }
  let year = BS_FIRST_YEAR;
  for (;;) {
    const lengths = BS_MONTH_LENGTHS[year - BS_FIRST_YEAR];
    if (!lengths) throw new RangeError(`AD date ${isoDate} is after supported BS range`);
    const yearDays = lengths.reduce((a, b) => a + b, 0);
    if (remaining < yearDays) break;
    remaining -= yearDays;
    year++;
  }
  const lengths = BS_MONTH_LENGTHS[year - BS_FIRST_YEAR];
  let month = 1;
  for (const len of lengths) {
    if (remaining < len) break;
    remaining -= len;
    month++;
  }
  return { year, month, day: remaining + 1 };
}

export function bsToAd(bs: BsDate): string {
  const lengths = BS_MONTH_LENGTHS[bs.year - BS_FIRST_YEAR];
  if (!lengths) throw new RangeError(`BS year ${bs.year} outside supported range`);
  if (bs.month < 1 || bs.month > 12) throw new RangeError(`Invalid BS month ${bs.month}`);
  if (bs.day < 1 || bs.day > lengths[bs.month - 1]) {
    throw new RangeError(`Invalid BS day ${bs.day} for ${bs.year}-${bs.month}`);
  }
  let offset = daysBeforeBsYear(bs.year);
  for (let m = 1; m < bs.month; m++) offset += lengths[m - 1];
  offset += bs.day - 1;
  return dayNumberToIso(ANCHOR_AD_DAY + (offset - ANCHOR_OFFSET));
}

/** Human-readable BS date, e.g. "1 Baisakh 2081" / "१ वैशाख २०८१" digits
 *  stay Latin — only the month name localizes, which matches common
 *  Nepali calendar app output. Falls back to the AD string when the
 *  date is outside the supported BS range. */
export function formatBs(isoDate: string, lang: "en" | "ne" = "en"): string {
  try {
    const bs = adToBs(isoDate);
    const name = BS_MONTHS[bs.month - 1][lang];
    return `${bs.day} ${name} ${bs.year} BS`;
  } catch {
    return isoDate;
  }
}

/** Human-readable AD date without time-zone shifting. */
export function formatAd(isoDate: string, lang: "en" | "ne" = "en"): string {
  if (!isValidAdDate(isoDate)) return isoDate;
  const { y, m, d } = parseAdParts(isoDate);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(lang === "ne" ? "ne-NP" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/* ------------------------------------------------------------------ */
/* Month lengths, periods, and picker grids                            */
/* ------------------------------------------------------------------ */

function assertMonth(month: number): void {
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`Invalid month ${month}, expected 1-12`);
  }
}

/** Days in a BS month (29–32). Throws outside the supported BS range. */
export function daysInBsMonth(bsYear: number, bsMonth: number): number {
  assertMonth(bsMonth);
  const lengths = BS_MONTH_LENGTHS[bsYear - BS_FIRST_YEAR];
  if (!lengths) throw new RangeError(`BS year ${bsYear} outside supported range`);
  return lengths[bsMonth - 1];
}

/** Days in a Gregorian month, leap years included. */
export function daysInAdMonth(adYear: number, adMonth: number): number {
  assertMonth(adMonth);
  // Day 0 of the following month = last day of the requested month.
  return new Date(Date.UTC(adYear, adMonth, 0)).getUTCDate();
}

/** Gregorian year bounds covered by the BS table (for picker selects). */
export const AD_FIRST_YEAR = (() => {
  const { y } = parseAdParts(bsToAd({ year: BS_FIRST_YEAR, month: 1, day: 1 }));
  return y;
})();
export const AD_LAST_YEAR = (() => {
  const lengths = BS_MONTH_LENGTHS[BS_MONTH_LENGTHS.length - 1];
  const { y } = parseAdParts(bsToAd({ year: BS_LAST_YEAR, month: 12, day: lengths[11] }));
  return y;
})();

/** Weekday of an AD date: 0 = Sunday … 6 = Saturday. */
export function weekdayOfAd(isoDate: string): number {
  const { y, m, d } = parseAdParts(isoDate);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Which calendar the UI is browsing and labelling dates in. */
export type CalendarMode = "AD" | "BS";

/** Inclusive AD date span of one calendar month ("YYYY-MM" bucket). */
export interface MonthPeriod {
  startAD: string;
  endAD: string;
}

const pad2 = (n: number) => String(n).padStart(2, "0");

export function adMonthPeriod(monthKey: string): MonthPeriod {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) throw new Error(`Invalid month key "${monthKey}", expected YYYY-MM`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  return {
    startAD: `${monthKey}-01`,
    endAD: `${monthKey}-${pad2(daysInAdMonth(year, month))}`,
  };
}

/** Inclusive AD date span of one BS month (mid-month to mid-month in AD). */
export function bsMonthPeriod(bsYear: number, bsMonth: number): MonthPeriod {
  return {
    startAD: bsToAd({ year: bsYear, month: bsMonth, day: 1 }),
    endAD: bsToAd({ year: bsYear, month: bsMonth, day: daysInBsMonth(bsYear, bsMonth) }),
  };
}

/** The month period (in the chosen calendar) containing `anchorIso`.
 *  Used when the AD/BS toggle flips so the selected period stays the
 *  same real-world month, just re-expressed. Falls back to the AD
 *  month when the anchor is outside the supported BS range. */
export function periodInCalendar(
  anchorIso: string,
  mode: "AD" | "BS",
): MonthPeriod {
  if (mode === "BS") {
    try {
      const bs = adToBs(anchorIso);
      return bsMonthPeriod(bs.year, bs.month);
    } catch {
      return adMonthPeriod(monthKeyOf(anchorIso));
    }
  }
  return adMonthPeriod(monthKeyOf(anchorIso));
}

/** One selectable day cell in a picker grid. `isoAD` is always the
 *  stored Gregorian date, whatever calendar the user is browsing. */
export interface CalendarCell {
  day: number;
  isoAD: string;
}

function buildMonthGrid(
  firstWeekday: number,
  daysInMonth: number,
  isoForDay: (day: number) => string,
): (CalendarCell | null)[][] {
  const cells: (CalendarCell | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({ day, isoAD: isoForDay(day) });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (CalendarCell | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Sunday-start week grid for a Gregorian month. */
export function adMonthGrid(adYear: number, adMonth: number): (CalendarCell | null)[][] {
  const days = daysInAdMonth(adYear, adMonth);
  const firstWeekday = new Date(Date.UTC(adYear, adMonth - 1, 1)).getUTCDay();
  return buildMonthGrid(firstWeekday, days, (day) =>
    `${adYear}-${pad2(adMonth)}-${pad2(day)}`,
  );
}

/** Sunday-start week grid for a BS month; each cell carries its AD date. */
export function bsMonthGrid(bsYear: number, bsMonth: number): (CalendarCell | null)[][] {
  const days = daysInBsMonth(bsYear, bsMonth);
  const firstWeekday = weekdayOfAd(bsToAd({ year: bsYear, month: bsMonth, day: 1 }));
  return buildMonthGrid(firstWeekday, days, (day) =>
    bsToAd({ year: bsYear, month: bsMonth, day }),
  );
}
