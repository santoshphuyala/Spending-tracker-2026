import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import {
  AD_FIRST_YEAR,
  AD_LAST_YEAR,
  BS_MONTHS,
  adMonthGrid,
  adMonthPeriod,
  adToBs,
  bsMonthGrid,
  bsMonthPeriod,
  bsToAd,
  formatAd,
  formatBs,
  parseAdParts,
  todayAd,
  type CalendarMode,
  type MonthPeriod,
} from "../lib/calendar";
import { BS_FIRST_YEAR, BS_LAST_YEAR } from "../lib/bsMonthLengths";
import type { Lang } from "../lib/i18n";
import { cn } from "../lib/utils";

/**
 * Calendar-mode-aware date pickers.
 *
 * The stored value is always an AD ISO date ("YYYY-MM-DD"); the picker
 * browses and labels dates in whichever calendar the AD/BS toggle is
 * in. BS browsing uses the BS 2000–2199 table in lib/calendar.ts.
 */

const WEEKDAYS: Record<Lang, string[]> = {
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  ne: ["आइत", "सोम", "मङ्गल", "बुध", "बिहि", "शुक्र", "शनि"],
};

const AD_MONTHS: Record<Lang, string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  ne: ["जनवरी", "फेब्रुअरी", "मार्च", "अप्रिल", "मे", "जुन", "जुलाई", "अगस्ट", "सेप्टेम्बर", "अक्टोबर", "नोभेम्बर", "डिसेम्बर"],
};

const pad2 = (n: number) => String(n).padStart(2, "0");

function yearRange(first: number, last: number): number[] {
  const years: number[] = [];
  for (let y = first; y <= last; y++) years.push(y);
  return years;
}

interface ViewMonth {
  year: number;
  month: number; // 1-12
}

function clampView(view: ViewMonth, calendar: CalendarMode): ViewMonth {
  const first = calendar === "BS" ? BS_FIRST_YEAR : AD_FIRST_YEAR;
  const last = calendar === "BS" ? BS_LAST_YEAR : AD_LAST_YEAR;
  let { year, month } = view;
  month = Math.min(12, Math.max(1, month));
  year = Math.min(last, Math.max(first, year));
  return { year, month };
}

/** View-month (in `calendar`) containing an AD date, clamped to the
 *  supported range so grids/selects never go out of bounds. */
function viewForIso(isoAD: string, calendar: CalendarMode): ViewMonth {
  if (calendar === "BS") {
    try {
      const bs = adToBs(isoAD);
      return { year: bs.year, month: bs.month };
    } catch {
      const first = bsToAd({ year: BS_FIRST_YEAR, month: 1, day: 1 });
      return isoAD < first
        ? { year: BS_FIRST_YEAR, month: 1 }
        : { year: BS_LAST_YEAR, month: 12 };
    }
  }
  const { y, m } = parseAdParts(isoAD);
  return clampView({ year: y, month: m }, "AD");
}

function shiftView(view: ViewMonth, delta: number, calendar: CalendarMode): ViewMonth {
  let { year, month } = view;
  month += delta;
  while (month < 1) {
    month += 12;
    year -= 1;
  }
  while (month > 12) {
    month -= 12;
    year += 1;
  }
  return clampView({ year, month }, calendar);
}

const selectClass =
  "rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";

export function DatePicker({
  id,
  label,
  value,
  onChange,
  calendar,
  lang,
}: {
  id?: string;
  label: string;
  /** Stored AD date, "YYYY-MM-DD". */
  value: string;
  onChange: (isoAD: string) => void;
  calendar: CalendarMode;
  lang: Lang;
}) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<ViewMonth>(() => viewForIso(value, calendar));
  const wrapRef = useRef<HTMLDivElement>(null);
  const today = todayAd();

  // Re-browse to the equivalent month when the AD/BS toggle flips.
  useEffect(() => {
    if (open) setView(viewForIso(value, calendar));
  }, [calendar, open, value]);

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const grid = useMemo(
    () =>
      calendar === "BS"
        ? bsMonthGrid(view.year, view.month)
        : adMonthGrid(view.year, view.month),
    [calendar, view],
  );

  const monthNames = calendar === "BS" ? BS_MONTHS.map((m) => m[lang]) : AD_MONTHS[lang];
  const years =
    calendar === "BS"
      ? yearRange(BS_FIRST_YEAR, BS_LAST_YEAR)
      : yearRange(AD_FIRST_YEAR, AD_LAST_YEAR);
  const displayValue = calendar === "BS" ? formatBs(value, lang) : formatAd(value, lang);
  const words =
    lang === "ne"
      ? { prev: "अघिल्लो महिना", next: "अर्को महिना", today: "आज", close: "बन्द गर्नुहोस्", year: "वर्ष" }
      : { prev: "Previous month", next: "Next month", today: "Today", close: "Close", year: "Year" };

  return (
    <div ref={wrapRef} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label}
        onClick={() => {
          if (!open) setView(viewForIso(value, calendar));
          setOpen((prev) => !prev);
        }}
        className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
      >
        <span className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-emerald-600" aria-hidden />
          {displayValue}
        </span>
        <ChevronDown
          className={cn("h-4 w-4 text-slate-400 transition-transform", open && "rotate-180")}
          aria-hidden
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={label}
          className="absolute left-0 top-full z-30 mt-1 w-[min(19rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          <div className="mb-2 flex items-center gap-1.5">
            <button
              type="button"
              aria-label={words.prev}
              className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
              onClick={() => setView((v) => shiftView(v, -1, calendar))}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </button>
            <select
              aria-label={label}
              className={cn(selectClass, "flex-1")}
              value={view.month}
              onChange={(e) => setView({ ...view, month: Number(e.target.value) })}
            >
              {monthNames.map((name, i) => (
                <option key={name} value={i + 1}>
                  {name}
                </option>
              ))}
            </select>
            <select
              aria-label={words.year}
              className={selectClass}
              value={view.year}
              onChange={(e) => setView({ ...view, year: Number(e.target.value) })}
            >
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-label={words.next}
              className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
              onClick={() => setView((v) => shiftView(v, 1, calendar))}
            >
              <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
          </div>

          <div className="grid grid-cols-7 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {WEEKDAYS[lang].map((day) => (
              <span key={day} className="py-1">
                {day}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {grid.flat().map((cell, i) =>
              cell === null ? (
                <span key={`blank-${i}`} />
              ) : (
                <button
                  key={cell.isoAD}
                  type="button"
                  aria-label={cell.isoAD}
                  aria-pressed={cell.isoAD === value}
                  onClick={() => {
                    onChange(cell.isoAD);
                    setOpen(false);
                  }}
                  className={cn(
                    "rounded-lg py-1.5 text-sm transition-colors",
                    cell.isoAD === value
                      ? "bg-emerald-600 font-semibold text-white"
                      : "hover:bg-emerald-50 dark:hover:bg-emerald-900/30",
                    cell.isoAD !== value &&
                      cell.isoAD === today &&
                      "font-semibold text-emerald-700 ring-1 ring-emerald-500 dark:text-emerald-300",
                  )}
                >
                  {cell.day}
                </button>
              ),
            )}
          </div>

          <div className="mt-2 flex items-center justify-between">
            <button
              type="button"
              className="rounded-lg px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-900/30"
              onClick={() => {
                onChange(today);
                setOpen(false);
              }}
            >
              {words.today} · {calendar === "BS" ? formatBs(today, lang) : formatAd(today, lang)}
            </button>
            <button
              type="button"
              className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              onClick={() => setOpen(false)}
            >
              {words.close}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Month selector for summary/report periods. Internally the value is
 *  an AD date span; in BS mode the selects pick a BS year/month whose
 *  span is converted to AD (mid-month to mid-month). */
export function MonthPicker({
  idPrefix,
  label,
  value,
  onChange,
  calendar,
  lang,
}: {
  idPrefix: string;
  label: string;
  value: MonthPeriod;
  onChange: (period: MonthPeriod) => void;
  calendar: CalendarMode;
  lang: Lang;
}) {
  const view = viewForIso(value.startAD, calendar);
  const monthNames = calendar === "BS" ? BS_MONTHS.map((m) => m[lang]) : AD_MONTHS[lang];
  const years =
    calendar === "BS"
      ? yearRange(BS_FIRST_YEAR, BS_LAST_YEAR)
      : yearRange(AD_FIRST_YEAR, AD_LAST_YEAR);

  const apply = (next: ViewMonth) => {
    const clamped = clampView(next, calendar);
    onChange(
      calendar === "BS"
        ? bsMonthPeriod(clamped.year, clamped.month)
        : adMonthPeriod(`${clamped.year}-${pad2(clamped.month)}`),
    );
  };
  const yearWord = lang === "ne" ? "वर्ष" : "Year";

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <label htmlFor={`${idPrefix}-month`} className="text-xs font-medium text-slate-600 dark:text-slate-400">
          {label}
        </label>
        <span className="text-[11px] text-slate-400 dark:text-slate-500">
          {value.startAD} → {value.endAD}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <select
          id={`${idPrefix}-month`}
          aria-label={label}
          className={cn(selectClass, "w-full px-3 py-2")}
          value={view.month}
          onChange={(e) => apply({ year: view.year, month: Number(e.target.value) })}
        >
          {monthNames.map((name, i) => (
            <option key={name} value={i + 1}>
              {name}
            </option>
          ))}
        </select>
        <select
          id={`${idPrefix}-year`}
          aria-label={yearWord}
          className={cn(selectClass, "w-full px-3 py-2")}
          value={view.year}
          onChange={(e) => apply({ year: Number(e.target.value), month: view.month })}
        >
          {years.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
