import { describe, expect, it } from "vitest";
import {
  AD_FIRST_YEAR,
  AD_LAST_YEAR,
  adMonthGrid,
  adMonthPeriod,
  adToBs,
  bsMonthGrid,
  bsMonthPeriod,
  bsToAd,
  daysInAdMonth,
  daysInBsMonth,
  formatBs,
  isValidAdDate,
  monthKeyOf,
  periodInCalendar,
  weekdayOfAd,
} from "./calendar";

// Anchors below are published Nepali calendar facts (e.g. Digital Patro /
// KhataIN 2080–2083 BS tables): BS years start mid-April, leap length is
// variable, and 2081 BS is a 366-day year starting 2024-04-13.
describe("AD -> BS conversion", () => {
  it("maps Nepali New Year days correctly", () => {
    expect(adToBs("2023-04-14")).toEqual({ year: 2080, month: 1, day: 1 });
    expect(adToBs("2024-04-13")).toEqual({ year: 2081, month: 1, day: 1 });
    expect(adToBs("2025-04-14")).toEqual({ year: 2082, month: 1, day: 1 });
    expect(adToBs("2026-04-14")).toEqual({ year: 2083, month: 1, day: 1 });
  });

  it("handles month boundaries and the 32-day months of 2081", () => {
    // 2081: Jestha has 32 days (14 May–14 Jun 2024), Shrawan 32, Ashadh 31.
    expect(adToBs("2024-06-14")).toEqual({ year: 2081, month: 2, day: 32 });
    expect(adToBs("2024-06-15")).toEqual({ year: 2081, month: 3, day: 1 });
    expect(adToBs("2024-07-15")).toEqual({ year: 2081, month: 3, day: 31 });
    expect(adToBs("2024-07-16")).toEqual({ year: 2081, month: 4, day: 1 });
  });

  it("handles year boundary inside Poush (Jan 1 is still previous BS year)", () => {
    expect(adToBs("2025-01-01")).toEqual({ year: 2081, month: 9, day: 17 });
    expect(adToBs("2026-01-01")).toEqual({ year: 2082, month: 9, day: 17 });
  });

  it("ends a 366-day BS year on its last day", () => {
    expect(adToBs("2025-04-13")).toEqual({ year: 2081, month: 12, day: 31 });
  });
});

describe("BS -> AD conversion and round-trips", () => {
  it.each([
    "2024-04-13",
    "2024-06-14",
    "2025-01-01",
    "2025-12-31",
    "2026-04-14",
    "2030-08-15",
  ])("round-trips %s", (iso) => {
    expect(bsToAd(adToBs(iso))).toBe(iso);
  });

  it("rejects impossible BS dates instead of rolling over", () => {
    expect(() => bsToAd({ year: 2082, month: 2, day: 32 })).toThrow(); // Jestha 2082 = 31d
    expect(() => bsToAd({ year: 2082, month: 13, day: 1 })).toThrow();
    expect(() => bsToAd({ year: 1900, month: 1, day: 1 })).toThrow();
  });
});

describe("AD helpers", () => {
  it("validates real calendar days", () => {
    expect(isValidAdDate("2024-02-29")).toBe(true); // 2024 is a leap year
    expect(isValidAdDate("2025-02-29")).toBe(false);
    expect(isValidAdDate("2025-13-01")).toBe(false);
    expect(isValidAdDate("15/01/2025")).toBe(false);
    expect(monthKeyOf("2025-01-15")).toBe("2025-01");
  });

  it("formats BS dates in English and Nepali month names", () => {
    expect(formatBs("2024-04-13", "en")).toBe("1 Baisakh 2081 BS");
    expect(formatBs("2024-04-13", "ne")).toBe("1 वैशाख 2081 BS");
    expect(formatBs("2024-06-14", "en")).toBe("32 Jestha 2081 BS");
  });
});

describe("imported BS 2000-2199 range edges", () => {
  it("starts at 1 Baisakh 2000 = 1943-04-14 and ends at 2199's last day", () => {
    expect(adToBs("1943-04-14")).toEqual({ year: 2000, month: 1, day: 1 });
    expect(() => adToBs("1943-04-13")).toThrow();
    expect(bsToAd({ year: 2199, month: 12, day: 30 })).toBe("2143-04-15");
    expect(adToBs("2143-04-15")).toEqual({ year: 2199, month: 12, day: 30 });
    expect(AD_FIRST_YEAR).toBe(1943);
    expect(AD_LAST_YEAR).toBe(2143);
  });

  it("exposes per-month lengths incl. 32-day months", () => {
    expect(daysInBsMonth(2081, 2)).toBe(32); // Jestha 2081
    expect(daysInBsMonth(2082, 2)).toBe(31); // Jestha 2082
    expect(daysInAdMonth(2024, 2)).toBe(29);
    expect(daysInAdMonth(2025, 2)).toBe(28);
    expect(() => daysInBsMonth(2200, 1)).toThrow();
    expect(() => daysInBsMonth(2081, 13)).toThrow();
  });
});

describe("month periods (summary/report buckets)", () => {
  it("AD months are calendar months, BS months span mid-month to mid-month", () => {
    expect(adMonthPeriod("2024-02")).toEqual({ startAD: "2024-02-01", endAD: "2024-02-29" });
    expect(bsMonthPeriod(2081, 9)).toEqual({ startAD: "2024-12-16", endAD: "2025-01-13" }); // Poush 2081
    expect(bsMonthPeriod(2082, 9)).toEqual({ startAD: "2025-12-16", endAD: "2026-01-14" }); // Poush 2082
  });

  it("periodInCalendar re-expresses the same anchor month in the other calendar", () => {
    // 2025-01-01 is Poush 17, 2081 -> BS period containing it is Poush 2081.
    expect(periodInCalendar("2025-01-01", "BS")).toEqual(bsMonthPeriod(2081, 9));
    expect(periodInCalendar("2025-01-01", "AD")).toEqual(adMonthPeriod("2025-01"));
  });
});

describe("picker month grids", () => {
  it("AD grid is Sunday-start with blanks before the 1st", () => {
    expect(weekdayOfAd("2024-04-13")).toBe(6); // Saturday
    const grid = adMonthGrid(2024, 2); // Feb 2024 starts Thursday, 29 days
    expect(grid[0].slice(0, 4)).toEqual([null, null, null, null]);
    expect(grid[0][4]).toEqual({ day: 1, isoAD: "2024-02-01" });
    const days = grid.flat().filter(Boolean);
    expect(days).toHaveLength(29);
    expect(days[days.length - 1]).toEqual({ day: 29, isoAD: "2024-02-29" });
    expect(grid.every((week) => week.length === 7)).toBe(true);
  });

  it("BS grid carries AD dates and honors 32-day months", () => {
    const grid = bsMonthGrid(2081, 2); // Jestha 2081: 2024-05-14 (Tue) + 32d
    expect(grid[0].slice(0, 2)).toEqual([null, null]);
    expect(grid[0][2]).toEqual({ day: 1, isoAD: "2024-05-14" });
    const days = grid.flat().filter(Boolean);
    expect(days).toHaveLength(32);
    expect(days[days.length - 1]).toEqual({ day: 32, isoAD: "2024-06-14" });
  });
});
