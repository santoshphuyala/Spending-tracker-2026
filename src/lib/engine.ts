import {
  daysInAdMonth,
  parseAdParts,
  weekdayOfAd,
  type MonthPeriod,
} from "./calendar";
import { newId, type AppState, type Category, type PeriodType, type RecurringRule, type Settings, type Transaction, type TxKind } from "./types";

/**
 * Pure finance engine: balances, flexible time periods, recurring
 * transaction materialisation, budgets with carryover, filtering/sorting,
 * charts data, and CSV export. No DOM/React/localStorage here — every
 * function takes/returns plain state so it is unit-testable.
 */

/* ------------------------------------------------------------------ */
/* Date arithmetic (AD ISO strings; lexicographic compare works)       */
/* ------------------------------------------------------------------ */

const DAY_MS = 86_400_000;
const pad2 = (n: number) => String(n).padStart(2, "0");

export function addDays(iso: string, days: number): string {
  const { y, m, d } = parseAdParts(iso);
  const dt = new Date(Date.UTC(y, m - 1, d) + days * DAY_MS);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function diffDays(fromIso: string, toIso: string): number {
  const a = parseAdParts(fromIso);
  const b = parseAdParts(toIso);
  return Math.round(
    (Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / DAY_MS,
  );
}

/** Add months keeping the anchor day-of-month, clamped to the target
 *  month's length (Jan 31 + 1mo -> Feb 28/29, +1mo from Jan -> Mar 31
 *  when computed from the anchor, not iteratively). */
export function addMonthsClamped(anchorIso: string, months: number): string {
  const { y, m, d } = parseAdParts(anchorIso);
  const monthIndex = y * 12 + (m - 1) + months;
  const newYear = Math.floor(monthIndex / 12);
  const newMonth = (monthIndex % 12) + 1;
  const day = Math.min(d, daysInAdMonth(newYear, newMonth));
  return `${newYear}-${pad2(newMonth)}-${pad2(day)}`;
}

/* ------------------------------------------------------------------ */
/* Flexible time periods (Daily / Weekly / Biweekly / Monthly / Yearly) */
/* ------------------------------------------------------------------ */

type PeriodSettings = Pick<
  Settings,
  "periodType" | "weekStartDay" | "monthStartDay" | "yearStartMonth"
>;

export interface TimePeriod extends MonthPeriod {
  type: PeriodType;
}

/** Biweekly anchor: the week-start day on/before 2024-01-01. Blocks of
 *  14 days tile forwards/backwards from here deterministically. */
function biweeklyAnchor(weekStartDay: number): string {
  const base = "2024-01-01";
  const diff = (weekdayOfAd(base) - weekStartDay + 7) % 7;
  return addDays(base, -diff);
}

function monthlyPeriodStart(year: number, month: number, monthStartDay: number): string {
  const day = Math.min(monthStartDay, daysInAdMonth(year, month));
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function periodForDate(anchorIso: string, settings: PeriodSettings): TimePeriod {
  const { y, m, d } = parseAdParts(anchorIso);
  const type = settings.periodType;
  switch (type) {
    case "daily":
      return { type, startAD: anchorIso, endAD: anchorIso };
    case "weekly": {
      const diff = (weekdayOfAd(anchorIso) - settings.weekStartDay + 7) % 7;
      const startAD = addDays(anchorIso, -diff);
      return { type, startAD, endAD: addDays(startAD, 6) };
    }
    case "biweekly": {
      const anchor = biweeklyAnchor(settings.weekStartDay);
      const block = Math.floor(diffDays(anchor, anchorIso) / 14);
      const startAD = addDays(anchor, block * 14);
      return { type, startAD, endAD: addDays(startAD, 13) };
    }
    case "monthly": {
      const startDay = Math.min(settings.monthStartDay, daysInAdMonth(y, m));
      let startYear = y;
      let startMonth = m;
      if (d < startDay) {
        startMonth = m === 1 ? 12 : m - 1;
        startYear = m === 1 ? y - 1 : y;
      }
      const startAD = monthlyPeriodStart(startYear, startMonth, settings.monthStartDay);
      const nextIndex = startYear * 12 + (startMonth - 1) + 1;
      const nextStart = monthlyPeriodStart(
        Math.floor(nextIndex / 12),
        (nextIndex % 12) + 1,
        settings.monthStartDay,
      );
      return { type, startAD, endAD: addDays(nextStart, -1) };
    }
    case "yearly": {
      const startMonth = settings.yearStartMonth;
      const startADyear = d >= 1 && (m > startMonth || (m === startMonth && d >= Math.min(settings.monthStartDay, daysInAdMonth(y, m))))
        ? y
        : y - 1;
      const startAD = monthlyPeriodStart(startADyear, startMonth, settings.monthStartDay);
      const nextStart = monthlyPeriodStart(startADyear + 1, startMonth, settings.monthStartDay);
      return { type, startAD, endAD: addDays(nextStart, -1) };
    }
  }
}

/** Shift a period by whole periods (negative = into the past). */
export function shiftPeriod(
  periodAnchorIso: string,
  delta: number,
  settings: PeriodSettings,
): TimePeriod {
  const stepDays =
    settings.periodType === "daily"
      ? delta
      : settings.periodType === "weekly"
        ? delta * 7
        : settings.periodType === "biweekly"
          ? delta * 14
          : 0;
  const shifted =
    settings.periodType === "monthly"
      ? addMonthsClamped(periodAnchorIso, delta)
      : settings.periodType === "yearly"
        ? addMonthsClamped(periodAnchorIso, delta * 12)
        : addDays(periodAnchorIso, stepDays);
  return periodForDate(shifted, settings);
}

export function periodContains(period: MonthPeriod, isoAD: string): boolean {
  return isoAD >= period.startAD && isoAD <= period.endAD;
}

/* ------------------------------------------------------------------ */
/* Balances & currency conversion                                      */
/* ------------------------------------------------------------------ */

/** Signed effect of a transaction on its (source) account, native minor. */
export function accountBalanceMinor(
  state: AppState,
  accountId: string,
  throughAD?: string,
): number {
  const account = state.accounts.find((a) => a.id === accountId);
  if (!account) return 0;
  let balance = account.openingMinor;
  for (const tx of state.transactions) {
    if (throughAD && tx.dateAD > throughAD) continue;
    if (tx.kind === "income" && tx.accountId === accountId) balance += tx.amountMinor;
    else if (tx.kind === "expense" && tx.accountId === accountId) balance -= tx.amountMinor;
    else if (tx.kind === "transfer") {
      if (tx.accountId === accountId) balance -= tx.amountMinor;
      if (tx.toAccountId === accountId) balance += tx.toAmountMinor ?? tx.amountMinor;
    }
  }
  return balance;
}

/** Convert minor units between currencies using manual FX rates
 *  (rates[X] = base-major per 1 major of X). Null when no rate is known. */
export function convertMinor(
  amountMinor: number,
  fromCurrency: string,
  toCurrency: string,
  fxRates: Record<string, number>,
): number | null {
  if (fromCurrency === toCurrency) return amountMinor;
  const rate = fxRates[fromCurrency];
  if (rate === undefined || !Number.isFinite(rate) || rate <= 0) return null;
  // minor[from] -> major[from] -> major[to] (= base) -> minor[to]
  return Math.round(amountMinor * rate);
}

export function netWorthMinor(
  state: AppState,
): { totalMinor: number; excludedAccountIds: string[] } {
  const { baseCurrency, fxRates } = state.settings;
  let total = 0;
  const excluded: string[] = [];
  for (const account of state.accounts) {
    if (account.archived) continue;
    const native = accountBalanceMinor(state, account.id);
    const converted = convertMinor(native, account.currency, baseCurrency, fxRates);
    if (converted === null) excluded.push(account.id);
    else total += converted;
  }
  return { totalMinor: total, excludedAccountIds: excluded };
}

/** Base-currency value of one transaction's amount (null = no FX rate). */
export function transactionBaseMinor(state: AppState, tx: Transaction): number | null {
  return convertMinor(tx.amountMinor, tx.currency, state.settings.baseCurrency, state.settings.fxRates);
}

/* ------------------------------------------------------------------ */
/* Period totals, category totals, cash-flow series                    */
/* ------------------------------------------------------------------ */

export interface PeriodTotals {
  incomeMinor: number;
  expenseMinor: number;
  /** income - expense in base currency (transfers excluded). */
  balanceMinor: number;
  unconvertedCount: number;
}

export function periodTotals(
  state: AppState,
  period: MonthPeriod,
  predicate?: (tx: Transaction) => boolean,
): PeriodTotals {
  let income = 0;
  let expense = 0;
  let unconverted = 0;
  for (const tx of state.transactions) {
    if (tx.kind === "transfer") continue;
    if (!periodContains(period, tx.dateAD)) continue;
    if (predicate && !predicate(tx)) continue;
    const converted = transactionBaseMinor(state, tx);
    if (converted === null) {
      unconverted++;
      continue;
    }
    if (tx.kind === "income") income += converted;
    else expense += converted; // negative refunds reduce expenses
  }
  return {
    incomeMinor: income,
    expenseMinor: expense,
    balanceMinor: income - expense,
    unconvertedCount: unconverted,
  };
}

export interface CategoryTotal {
  category: Category;
  /** Signed base-minor total (expenses positive, refunds negative). */
  totalMinor: number;
}

export function categoryTotals(
  state: AppState,
  txns: Transaction[],
  kind: "expense" | "income",
): CategoryTotal[] {
  const byId = new Map<string, number>();
  for (const tx of txns) {
    if (tx.kind !== kind || !tx.categoryId) continue;
    const converted = transactionBaseMinor(state, tx);
    if (converted === null) continue;
    byId.set(tx.categoryId, (byId.get(tx.categoryId) ?? 0) + converted);
  }
  const categories = new Map(state.categories.map((c) => [c.id, c]));
  return [...byId.entries()]
    .map(([categoryId, totalMinor]) => ({
      category: categories.get(categoryId) ?? fallbackCategory(categoryId),
      totalMinor,
    }))
    .sort((a, b) => Math.abs(b.totalMinor) - Math.abs(a.totalMinor));
}

export const UNCATEGORISED_ID = "__uncategorised__";
export function fallbackCategory(id: string): Category {
  return {
    id,
    name: "Uncategorised",
    kind: "expense",
    icon: "tag",
    color: "#94a3b8",
    parentId: null,
    monthlyBudgetMinor: 0,
    archived: true,
  };
}

export interface CashflowPoint extends TimePeriod {
  incomeMinor: number;
  expenseMinor: number;
  balanceMinor: number;
}

/** Last `count` periods ending with the anchor's period, chronological. */
export function cashflowSeries(
  state: AppState,
  anchorIso: string,
  count = 12,
): CashflowPoint[] {
  const settings = state.settings;
  const last = periodForDate(anchorIso, settings);
  const points: CashflowPoint[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const period = shiftPeriod(last.startAD, -i, settings);
    const totals = periodTotals(state, period);
    points.push({ ...period, ...totals });
  }
  return points;
}

/** Cumulative base-currency balance at a date (openings + all txns). */
export function balanceAtMinor(state: AppState, throughAD: string): number {
  const { baseCurrency, fxRates } = state.settings;
  let total = 0;
  for (const account of state.accounts) {
    const opening = convertMinor(account.openingMinor, account.currency, baseCurrency, fxRates);
    if (opening !== null) total += opening;
  }
  for (const tx of state.transactions) {
    if (tx.dateAD > throughAD) continue;
    if (tx.kind === "transfer") {
      const out = convertMinor(tx.amountMinor, tx.currency, baseCurrency, fxRates);
      if (out !== null) total -= out;
      const dest = state.accounts.find((a) => a.id === tx.toAccountId);
      const inAmt = convertMinor(
        tx.toAmountMinor ?? tx.amountMinor,
        dest?.currency ?? tx.currency,
        baseCurrency,
        fxRates,
      );
      if (inAmt !== null) total += inAmt;
      continue;
    }
    const converted = transactionBaseMinor(state, tx);
    if (converted === null) continue;
    total += tx.kind === "income" ? converted : -converted;
  }
  return total;
}

/* ------------------------------------------------------------------ */
/* Budgets (overall with carryover + per-category)                     */
/* ------------------------------------------------------------------ */

export interface BudgetSummary {
  enabled: boolean;
  baseMinor: number;
  carryInMinor: number;
  incomeMinor: number;
  expenseMinor: number;
  /** base + carryIn + income */
  limitMinor: number;
  /** limit - expense (negative = overspent) */
  remainingMinor: number;
}

export function budgetForPeriod(state: AppState, period: MonthPeriod): BudgetSummary {
  const { settings } = state;
  const totals = periodTotals(state, period);
  const base: BudgetSummary = {
    enabled: settings.budgetMode && settings.budgetMinor > 0,
    baseMinor: settings.budgetMinor,
    carryInMinor: 0,
    incomeMinor: totals.incomeMinor,
    expenseMinor: totals.expenseMinor,
    limitMinor: 0,
    remainingMinor: 0,
  };
  if (!base.enabled) return base;

  let carryIn = 0;
  if (settings.carryOver) {
    // Walk forward from the earliest transaction's period (capped) so
    // carryover chains correctly without unbounded loops.
    const firstTxDate = state.transactions.reduce(
      (min, tx) => (tx.dateAD < min ? tx.dateAD : min),
      period.startAD,
    );
    let cursor = periodForDate(firstTxDate, settings);
    let guard = 0;
    while (cursor.startAD < period.startAD && guard++ < 240) {
      const t = periodTotals(state, cursor);
      const remaining = settings.budgetMinor + carryIn + t.incomeMinor - t.expenseMinor;
      carryIn = Math.max(0, remaining);
      cursor = shiftPeriod(cursor.startAD, 1, settings);
    }
  }
  base.carryInMinor = carryIn;
  base.limitMinor = settings.budgetMinor + carryIn + totals.incomeMinor;
  base.remainingMinor = base.limitMinor - totals.expenseMinor;
  return base;
}

export interface CategoryBudgetRow {
  category: Category;
  spentMinor: number;
  budgetMinor: number;
  percent: number;
}

/** Per-category budget progress for a period. A parent category's spend
 *  includes its subcategories. Monthly budgets only (applied per period
 *  type by the caller scaling — here: as-is for the given period). */
export function categoryBudgets(
  state: AppState,
  period: MonthPeriod,
): CategoryBudgetRow[] {
  const rows: CategoryBudgetRow[] = [];
  for (const category of state.categories) {
    if (category.archived || category.monthlyBudgetMinor <= 0) continue;
    const memberIds = new Set<string>([category.id]);
    for (const c of state.categories) if (c.parentId === category.id) memberIds.add(c.id);
    const totals = periodTotals(
      state,
      period,
      (tx) => tx.kind === "expense" && !!tx.categoryId && memberIds.has(tx.categoryId),
    );
    const spent = totals.expenseMinor;
    rows.push({
      category,
      spentMinor: spent,
      budgetMinor: category.monthlyBudgetMinor,
      percent: category.monthlyBudgetMinor > 0 ? Math.round((spent / category.monthlyBudgetMinor) * 100) : 0,
    });
  }
  return rows.sort((a, b) => b.percent - a.percent);
}

/* ------------------------------------------------------------------ */
/* Filtering & sorting                                                 */
/* ------------------------------------------------------------------ */

export interface TxFilters {
  text: string;
  kinds: TxKind[];
  accountIds: string[];
  categoryIds: string[];
  tags: string[];
  fromAD: string | null;
  toAD: string | null;
  clearedOnly: boolean | null; // null = any
}

export const EMPTY_FILTERS: TxFilters = {
  text: "",
  kinds: [],
  accountIds: [],
  categoryIds: [],
  tags: [],
  fromAD: null,
  toAD: null,
  clearedOnly: null,
};

export type SortKey =
  | "date-desc"
  | "date-asc"
  | "amount-desc"
  | "amount-asc"
  | "name-asc"
  | "name-desc";

export function categoryName(state: AppState, categoryId: string | null): string {
  if (!categoryId) return "Transfer";
  return state.categories.find((c) => c.id === categoryId)?.name ?? "Uncategorised";
}

export function filterTransactions(state: AppState, filters: TxFilters): Transaction[] {
  const needle = filters.text.trim().toLowerCase();
  return state.transactions.filter((tx) => {
    if (filters.kinds.length && !filters.kinds.includes(tx.kind)) return false;
    if (
      filters.accountIds.length &&
      !filters.accountIds.includes(tx.accountId) &&
      !(tx.toAccountId && filters.accountIds.includes(tx.toAccountId))
    ) {
      return false;
    }
    if (filters.categoryIds.length) {
      if (!tx.categoryId || !filters.categoryIds.includes(tx.categoryId)) return false;
    }
    if (filters.tags.length && !filters.tags.some((t) => tx.tags.includes(t))) return false;
    if (filters.fromAD && tx.dateAD < filters.fromAD) return false;
    if (filters.toAD && tx.dateAD > filters.toAD) return false;
    if (filters.clearedOnly !== null && tx.cleared !== filters.clearedOnly) return false;
    if (needle) {
      const haystack = [
        tx.payee,
        tx.note,
        categoryName(state, tx.categoryId),
        tx.tags.join(" "),
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });
}

export function sortTransactions(
  state: AppState,
  txns: Transaction[],
  sortKey: SortKey,
): Transaction[] {
  const nameOf = (tx: Transaction) =>
    (tx.payee || categoryName(state, tx.categoryId)).toLowerCase();
  const sorted = [...txns];
  switch (sortKey) {
    case "date-desc":
      return sorted.sort((a, b) => b.dateAD.localeCompare(a.dateAD) || b.createdAt.localeCompare(a.createdAt));
    case "date-asc":
      return sorted.sort((a, b) => a.dateAD.localeCompare(b.dateAD) || a.createdAt.localeCompare(b.createdAt));
    case "amount-desc":
      return sorted.sort((a, b) => Math.abs(b.amountMinor) - Math.abs(a.amountMinor));
    case "amount-asc":
      return sorted.sort((a, b) => Math.abs(a.amountMinor) - Math.abs(b.amountMinor));
    case "name-asc":
      return sorted.sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
    case "name-desc":
      return sorted.sort((a, b) => nameOf(b).localeCompare(nameOf(a)));
  }
}

export function allTags(state: AppState): string[] {
  const tags = new Set<string>();
  for (const tx of state.transactions) for (const t of tx.tags) tags.add(t);
  for (const rule of state.recurringRules) for (const t of rule.tags) tags.add(t);
  return [...tags].sort();
}

/* ------------------------------------------------------------------ */
/* Recurring transactions                                              */
/* ------------------------------------------------------------------ */

export function occurrenceKeyFor(ruleId: string, dateAD: string): string {
  return `${ruleId}:${dateAD}`;
}

function stepMonths(rule: RecurringRule): number {
  switch (rule.frequency) {
    case "monthly": return rule.interval;
    case "yearly": return rule.interval * 12;
    default: return 0;
  }
}

/** Occurrence dates of a rule within [rangeStart, rangeEnd] (inclusive),
 *  also clamped to the rule's own start/end. */
export function occurrenceDates(
  rule: RecurringRule,
  rangeStart: string,
  rangeEnd: string,
): string[] {
  const end = rule.endAD && rule.endAD < rangeEnd ? rule.endAD : rangeEnd;
  const begin = rule.startAD > rangeStart ? rule.startAD : rangeStart;
  if (begin > end) return [];
  const dates: string[] = [];
  const monthsStep = stepMonths(rule);
  if (monthsStep > 0) {
    for (let k = 0; k < 2400; k++) {
      const date = addMonthsClamped(rule.startAD, k * monthsStep);
      if (date > end) break;
      if (date >= begin) dates.push(date);
    }
    return dates;
  }
  const stepDays =
    rule.frequency === "daily"
      ? rule.interval
      : rule.frequency === "weekly"
        ? rule.interval * 7
        : rule.interval * 14; // biweekly
  if (stepDays <= 0) return [];
  // Skip ahead arithmetically instead of iterating from the rule start.
  const elapsed = diffDays(rule.startAD, begin);
  const firstK = elapsed <= 0 ? 0 : Math.ceil(elapsed / stepDays);
  for (let k = firstK; k < firstK + 20000; k++) {
    const date = addDays(rule.startAD, k * stepDays);
    if (date > end) break;
    dates.push(date);
  }
  return dates;
}

function transactionFromRule(rule: RecurringRule, dateAD: string): Transaction {
  return {
    id: newId(),
    kind: rule.kind,
    accountId: rule.accountId,
    toAccountId: null,
    toAmountMinor: null,
    amountMinor: rule.amountMinor,
    currency: rule.currency,
    categoryId: rule.categoryId,
    payee: rule.payee,
    note: rule.note,
    dateAD,
    tags: [...rule.tags],
    cleared: false,
    recurringRuleId: rule.id,
    occurrenceKey: occurrenceKeyFor(rule.id, dateAD),
    createdAt: new Date().toISOString(),
  };
}

/** Generate any missing occurrences up to `todayAD`. Idempotent: safe
 *  to run on every load. Returns the new state and what was added. */
export function materializeRecurring(
  state: AppState,
  todayAD: string,
): { state: AppState; added: Transaction[] } {
  const existing = new Set<string>();
  for (const tx of state.transactions) {
    if (tx.occurrenceKey) existing.add(tx.occurrenceKey);
    else if (tx.recurringRuleId) existing.add(occurrenceKeyFor(tx.recurringRuleId, tx.dateAD));
  }
  const added: Transaction[] = [];
  for (const rule of state.recurringRules) {
    for (const date of occurrenceDates(rule, rule.startAD, todayAD)) {
      const key = occurrenceKeyFor(rule.id, date);
      if (!existing.has(key)) added.push(transactionFromRule(rule, date));
    }
  }
  if (added.length === 0) return { state, added };
  return {
    state: { ...state, transactions: [...state.transactions, ...added] },
    added,
  };
}

export type RecurringScope = "this" | "future" | "series";

export interface RecurringChanges {
  amountMinor?: number;
  payee?: string;
  note?: string;
  categoryId?: string;
  accountId?: string;
  frequency?: RecurringRule["frequency"];
  interval?: number;
  endAD?: string | null;
  startAD?: string;
  tags?: string[];
}

function applyChanges(rule: RecurringRule, changes: RecurringChanges): RecurringRule {
  return { ...rule, ...changes };
}

/** Edit a recurring transaction. `this` detaches one occurrence;
 *  `future` updates the rule and regenerates from `editDateAD`;
 *  `series` updates the rule and regenerates everything. */
export function applyRecurringEdit(
  state: AppState,
  ruleId: string,
  scope: RecurringScope,
  editDateAD: string,
  changes: RecurringChanges,
  todayAD: string,
): AppState {
  const rule = state.recurringRules.find((r) => r.id === ruleId);
  if (!rule) return state;

  if (scope === "this") {
    const key = occurrenceKeyFor(ruleId, editDateAD);
    return {
      ...state,
      transactions: state.transactions.map((tx) =>
        tx.occurrenceKey === key || (tx.recurringRuleId === ruleId && tx.dateAD === editDateAD)
          ? {
              ...tx,
              amountMinor: changes.amountMinor ?? tx.amountMinor,
              payee: changes.payee ?? tx.payee,
              note: changes.note ?? tx.note,
              categoryId: changes.categoryId ?? tx.categoryId,
              accountId: changes.accountId ?? tx.accountId,
              tags: changes.tags ?? tx.tags,
              recurringRuleId: null,
              occurrenceKey: null,
            }
          : tx,
      ),
    };
  }

  const updatedRule = applyChanges(rule, changes);
  const transactions =
    scope === "series"
      ? state.transactions.filter((tx) => tx.recurringRuleId !== ruleId)
      : state.transactions.filter(
          (tx) => !(tx.recurringRuleId === ruleId && tx.dateAD >= editDateAD),
        );
  const next: AppState = {
    ...state,
    recurringRules: state.recurringRules.map((r) => (r.id === ruleId ? updatedRule : r)),
    transactions,
  };
  return materializeRecurring(next, todayAD).state;
}

/** Delete a recurring transaction (one occurrence / future / series). */
export function deleteRecurring(
  state: AppState,
  ruleId: string,
  scope: RecurringScope,
  editDateAD: string,
): AppState {
  const rule = state.recurringRules.find((r) => r.id === ruleId);
  if (!rule) return state;

  if (scope === "this") {
    return {
      ...state,
      transactions: state.transactions.filter(
        (tx) => !(tx.recurringRuleId === ruleId && tx.dateAD === editDateAD),
      ),
    };
  }
  if (scope === "future") {
    if (editDateAD <= rule.startAD) {
      return {
        ...state,
        recurringRules: state.recurringRules.filter((r) => r.id !== ruleId),
        transactions: state.transactions.filter((tx) => tx.recurringRuleId !== ruleId),
      };
    }
    return {
      ...state,
      recurringRules: state.recurringRules.map((r) =>
        r.id === ruleId ? { ...r, endAD: addDays(editDateAD, -1) } : r,
      ),
      transactions: state.transactions.filter(
        (tx) => !(tx.recurringRuleId === ruleId && tx.dateAD >= editDateAD),
      ),
    };
  }
  // series
  return {
    ...state,
    recurringRules: state.recurringRules.filter((r) => r.id !== ruleId),
    transactions: state.transactions.filter((tx) => tx.recurringRuleId !== ruleId),
  };
}

/** Next upcoming occurrence dates across all rules (for reminders/home). */
export function upcomingOccurrences(
  state: AppState,
  fromAD: string,
  withinDays: number,
  limit = 10,
): { rule: RecurringRule; dateAD: string }[] {
  const toAD = addDays(fromAD, withinDays);
  const out: { rule: RecurringRule; dateAD: string }[] = [];
  for (const rule of state.recurringRules) {
    for (const dateAD of occurrenceDates(rule, fromAD, toAD)) {
      out.push({ rule, dateAD });
    }
  }
  return out.sort((a, b) => a.dateAD.localeCompare(b.dateAD)).slice(0, limit);
}

/* ------------------------------------------------------------------ */
/* CSV export                                                          */
/* ------------------------------------------------------------------ */

function csvEscape(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function transactionsToCsv(state: AppState, txns: Transaction[]): string {
  const accountName = (id: string | null) =>
    id ? state.accounts.find((a) => a.id === id)?.name ?? "" : "";
  const header = [
    "Date", "Type", "Payee", "Category", "Account", "To Account",
    "Amount", "Currency", "Note", "Tags", "Cleared", "Recurring",
  ];
  const lines = [header.join(",")];
  for (const tx of txns) {
    const amountMajor = (tx.amountMinor / 100).toFixed(2);
    lines.push(
      [
        tx.dateAD,
        tx.kind,
        tx.payee,
        categoryName(state, tx.categoryId),
        accountName(tx.accountId),
        accountName(tx.toAccountId),
        amountMajor,
        tx.currency,
        tx.note,
        tx.tags.join(";"),
        tx.cleared ? "yes" : "no",
        tx.recurringRuleId ? "yes" : "no",
      ]
        .map(csvEscape)
        .join(","),
    );
  }
  return lines.join("\n");
}
