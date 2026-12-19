import { isValidAdDate } from "./calendar";
import type {
  Account,
  AppState,
  Category,
  Goal,
  Loan,
  RecurringRule,
  Settings,
  Transaction,
  WishItem,
} from "./types";

/**
 * v2 state: defaults (seed accounts/categories), defensive sanitizers for
 * persisted/imported data, v1 -> v2 migration, and localStorage I/O.
 * Stored JSON and backup files are untrusted input: invalid entries are
 * dropped, invalid money (non-integer minor units) is rejected.
 */

const ACCOUNT_KINDS = ["cash", "bank", "card", "wallet", "savings", "investment", "other"];
const FREQUENCIES = ["daily", "weekly", "biweekly", "monthly", "yearly"];
const PERIOD_TYPES = ["daily", "weekly", "biweekly", "monthly", "yearly"];

export const DEFAULT_SETTINGS: Settings = {
  periodType: "monthly",
  weekStartDay: 0,
  monthStartDay: 1,
  yearStartMonth: 1,
  budgetMode: false,
  budgetMinor: 0,
  carryOver: false,
  baseCurrency: "NPR",
  fxRates: {},
  theme: "system",
  calendar: "AD",
  reminderTime: null,
  pinSalt: null,
  pinHash: null,
};

const SEED_CATEGORIES: Category[] = [
  { id: "cat-food", name: "Food & Drink", kind: "expense", icon: "utensils", color: "#e11d48", parentId: null, monthlyBudgetMinor: 0, archived: false },
  { id: "cat-transport", name: "Transport", kind: "expense", icon: "car", color: "#2563eb", parentId: null, monthlyBudgetMinor: 0, archived: false },
  { id: "cat-shopping", name: "Shopping", kind: "expense", icon: "shopping-bag", color: "#9333ea", parentId: null, monthlyBudgetMinor: 0, archived: false },
  { id: "cat-housing", name: "Housing & Bills", kind: "expense", icon: "home", color: "#059669", parentId: null, monthlyBudgetMinor: 0, archived: false },
  { id: "cat-health", name: "Health", kind: "expense", icon: "heart-pulse", color: "#dc2626", parentId: null, monthlyBudgetMinor: 0, archived: false },
  { id: "cat-education", name: "Education", kind: "expense", icon: "graduation-cap", color: "#0891b2", parentId: null, monthlyBudgetMinor: 0, archived: false },
  { id: "cat-entertainment", name: "Entertainment", kind: "expense", icon: "gamepad", color: "#db2777", parentId: null, monthlyBudgetMinor: 0, archived: false },
  { id: "cat-gifts", name: "Gifts & Giving", kind: "expense", icon: "gift", color: "#ea580c", parentId: null, monthlyBudgetMinor: 0, archived: false },
  { id: "cat-other-expense", name: "Other Expense", kind: "expense", icon: "tag", color: "#64748b", parentId: null, monthlyBudgetMinor: 0, archived: false },
  { id: "cat-salary", name: "Salary", kind: "income", icon: "briefcase", color: "#059669", parentId: null, monthlyBudgetMinor: 0, archived: false },
  { id: "cat-business", name: "Business", kind: "income", icon: "trending-up", color: "#2563eb", parentId: null, monthlyBudgetMinor: 0, archived: false },
  { id: "cat-interest", name: "Interest & Dividends", kind: "income", icon: "piggy-bank", color: "#65a30d", parentId: null, monthlyBudgetMinor: 0, archived: false },
  { id: "cat-other-income", name: "Other Income", kind: "income", icon: "circle-dollar", color: "#64748b", parentId: null, monthlyBudgetMinor: 0, archived: false },
];

export const OTHER_EXPENSE_CATEGORY_ID = "cat-other-expense";
export const OTHER_INCOME_CATEGORY_ID = "cat-other-income";
export const DEFAULT_CASH_ACCOUNT_ID = "acc-cash";

export function createDefaultState(): AppState {
  return {
    version: 2,
    accounts: [
      { id: DEFAULT_CASH_ACCOUNT_ID, name: "Cash", kind: "cash", currency: "NPR", openingMinor: 0, color: "#059669", archived: false, createdAt: "" },
      { id: "acc-bank", name: "Bank", kind: "bank", currency: "NPR", openingMinor: 0, color: "#2563eb", archived: false, createdAt: "" },
    ],
    categories: SEED_CATEGORIES.map((c) => ({ ...c })),
    transactions: [],
    recurringRules: [],
    goals: [],
    loans: [],
    wishlist: [],
    settings: { ...DEFAULT_SETTINGS, fxRates: {} },
  };
}

/* ---------------- sanitizers ---------------- */

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
function asString(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}
function asId(v: unknown): string | null {
  return typeof v === "string" && v !== "" ? v : null;
}
function asMinor(v: unknown): number | null {
  return typeof v === "number" && Number.isSafeInteger(v) ? v : null;
}
function asCurrency(v: unknown, fallback = "NPR"): string {
  return typeof v === "string" && /^[A-Za-z]{3}$/.test(v) ? v.toUpperCase() : fallback;
}
function asColor(v: unknown, fallback = "#64748b"): string {
  return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v : fallback;
}
function asStringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 20) : [];
}

export function sanitizeAccount(v: unknown): Account | null {
  if (!isRecord(v)) return null;
  const id = asId(v.id);
  const name = asString(v.name).trim();
  if (!id || name === "") return null;
  return {
    id,
    name,
    kind: (ACCOUNT_KINDS.includes(v.kind as string) ? v.kind : "other") as Account["kind"],
    currency: asCurrency(v.currency),
    openingMinor: asMinor(v.openingMinor) ?? 0,
    color: asColor(v.color),
    archived: v.archived === true,
    createdAt: asString(v.createdAt),
  };
}

export function sanitizeCategory(v: unknown): Category | null {
  if (!isRecord(v)) return null;
  const id = asId(v.id);
  const name = asString(v.name).trim();
  if (!id || name === "") return null;
  const budget = asMinor(v.monthlyBudgetMinor);
  return {
    id,
    name,
    kind: v.kind === "income" ? "income" : "expense",
    icon: asString(v.icon, "tag") || "tag",
    color: asColor(v.color),
    parentId: asId(v.parentId),
    monthlyBudgetMinor: budget !== null && budget > 0 ? budget : 0,
    archived: v.archived === true,
  };
}

export function sanitizeTransaction(v: unknown): Transaction | null {
  if (!isRecord(v)) return null;
  const id = asId(v.id);
  const accountId = asId(v.accountId);
  if (!id || !accountId) return null;
  if (v.kind !== "expense" && v.kind !== "income" && v.kind !== "transfer") return null;
  const amountMinor = asMinor(v.amountMinor ?? v.amountPaisa);
  if (amountMinor === null || amountMinor === 0) return null;
  const dateAD = asString(v.dateAD);
  if (!isValidAdDate(dateAD)) return null;
  const toAmount = asMinor(v.toAmountMinor);
  return {
    id,
    kind: v.kind,
    accountId,
    toAccountId: v.kind === "transfer" ? asId(v.toAccountId) : null,
    toAmountMinor: v.kind === "transfer" ? toAmount : null,
    amountMinor,
    currency: asCurrency(v.currency),
    categoryId: v.kind === "transfer" ? null : asId(v.categoryId),
    payee: asString(v.payee),
    note: asString(v.note),
    dateAD,
    tags: asStringArray(v.tags),
    cleared: v.cleared === true,
    recurringRuleId: asId(v.recurringRuleId),
    occurrenceKey: asId(v.occurrenceKey),
    createdAt: asString(v.createdAt),
  };
}

export function sanitizeRecurringRule(v: unknown): RecurringRule | null {
  if (!isRecord(v)) return null;
  const id = asId(v.id);
  const accountId = asId(v.accountId);
  const categoryId = asId(v.categoryId);
  if (!id || !accountId || !categoryId) return null;
  if (v.kind !== "expense" && v.kind !== "income") return null;
  const amountMinor = asMinor(v.amountMinor);
  if (amountMinor === null || amountMinor === 0) return null;
  if (!FREQUENCIES.includes(v.frequency as string)) return null;
  const startAD = asString(v.startAD);
  if (!isValidAdDate(startAD)) return null;
  const endAD = asString(v.endAD);
  return {
    id,
    kind: v.kind,
    accountId,
    categoryId,
    payee: asString(v.payee),
    note: asString(v.note),
    amountMinor,
    currency: asCurrency(v.currency),
    frequency: v.frequency as RecurringRule["frequency"],
    interval:
      typeof v.interval === "number" && Number.isInteger(v.interval) && v.interval >= 1
        ? Math.min(v.interval, 365)
        : 1,
    startAD,
    endAD: isValidAdDate(endAD) ? endAD : null,
    tags: asStringArray(v.tags),
  };
}

export function sanitizeGoal(v: unknown): Goal | null {
  if (!isRecord(v)) return null;
  const id = asId(v.id);
  const name = asString(v.name).trim();
  const targetMinor = asMinor(v.targetMinor);
  if (!id || name === "" || targetMinor === null || targetMinor <= 0) return null;
  const current = asMinor(v.currentMinor);
  const deadline = asString(v.deadlineAD);
  return {
    id,
    name,
    targetMinor,
    currentMinor: current !== null && current > 0 ? current : 0,
    currency: asCurrency(v.currency),
    deadlineAD: isValidAdDate(deadline) ? deadline : null,
    color: asColor(v.color, "#059669"),
    createdAt: asString(v.createdAt),
  };
}

export function sanitizeLoan(v: unknown): Loan | null {
  if (!isRecord(v)) return null;
  const id = asId(v.id);
  const person = asString(v.person).trim();
  const amountMinor = asMinor(v.amountMinor ?? v.amountPaisa);
  if (!id || person === "" || amountMinor === null || amountMinor <= 0) return null;
  if (v.direction !== "lent" && v.direction !== "borrowed") return null;
  const dateAD = asString(v.dateAD);
  if (!isValidAdDate(dateAD)) return null;
  return {
    id, person, direction: v.direction, amountMinor,
    currency: asCurrency(v.currency), dateAD,
    settled: v.settled === true, note: asString(v.note),
  };
}

export function sanitizeWishItem(v: unknown): WishItem | null {
  if (!isRecord(v)) return null;
  const id = asId(v.id);
  const title = asString(v.title).trim();
  const estMinor = asMinor(v.estMinor ?? v.estPaisa);
  if (!id || title === "" || estMinor === null || estMinor <= 0) return null;
  return {
    id, title, estMinor, currency: asCurrency(v.currency),
    bought: v.bought === true, createdAt: asString(v.createdAt),
  };
}

export function sanitizeSettings(v: unknown): Settings {
  const base = { ...DEFAULT_SETTINGS, fxRates: {} as Record<string, number> };
  if (!isRecord(v)) return base;
  if (PERIOD_TYPES.includes(v.periodType as string)) base.periodType = v.periodType as Settings["periodType"];
  if (typeof v.weekStartDay === "number" && v.weekStartDay >= 0 && v.weekStartDay <= 6) base.weekStartDay = Math.floor(v.weekStartDay);
  if (typeof v.monthStartDay === "number" && v.monthStartDay >= 1 && v.monthStartDay <= 31) base.monthStartDay = Math.floor(v.monthStartDay);
  if (typeof v.yearStartMonth === "number" && v.yearStartMonth >= 1 && v.yearStartMonth <= 12) base.yearStartMonth = Math.floor(v.yearStartMonth);
  base.budgetMode = v.budgetMode === true;
  const budget = asMinor(v.budgetMinor ?? v.budgetPaisa);
  base.budgetMinor = budget !== null && budget > 0 ? budget : 0;
  base.carryOver = v.carryOver === true;
  base.baseCurrency = asCurrency(v.baseCurrency);
  if (isRecord(v.fxRates)) {
    for (const [code, rate] of Object.entries(v.fxRates)) {
      if (/^[A-Za-z]{3}$/.test(code) && typeof rate === "number" && Number.isFinite(rate) && rate > 0) {
        base.fxRates[code.toUpperCase()] = rate;
      }
    }
  }
  if (v.theme === "light" || v.theme === "dark") base.theme = v.theme;
  if (v.calendar === "BS" || v.calendar === "AD") base.calendar = v.calendar;
  const reminder = asString(v.reminderTime);
  base.reminderTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(reminder) ? reminder : null;
  const salt = asId(v.pinSalt);
  const hash = asId(v.pinHash);
  base.pinSalt = salt && hash ? salt : null;
  base.pinHash = salt && hash ? hash : null;
  return base;
}

/* ---------------- v1 -> v2 migration ---------------- */

const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "cat";

/** Migrate a v1 Kharcha state ({transactions[{amountPaisa,category:string}],
 *  loans, wishlist, budgetPaisa}) into v2. Category names become real
 *  Category records; all transactions land in the default Cash account. */
export function migrateV1State(v1Raw: unknown): AppState | null {
  if (!isRecord(v1Raw) || !Array.isArray(v1Raw.transactions)) return null;
  const state = createDefaultState();
  state.categories = [];
  const categoryByName = new Map<string, string>();
  const ensureCategory = (name: string, kind: "expense" | "income"): string => {
    const key = `${kind}:${name.toLowerCase()}`;
    const existing = categoryByName.get(key);
    if (existing) return existing;
    const id = `cat-${kind}-${slug(name)}-${categoryByName.size}`;
    categoryByName.set(key, id);
    state.categories.push({
      id, name, kind, icon: "tag", color: "#64748b", parentId: null,
      monthlyBudgetMinor: 0, archived: false,
    });
    return id;
  };
  // Fallbacks first so they always exist.
  ensureCategory("Other Expense", "expense");
  ensureCategory("Other Income", "income");

  const transactions: Transaction[] = [];
  for (const raw of v1Raw.transactions as unknown[]) {
    if (!isRecord(raw)) continue;
    const kind = raw.kind === "income" ? "income" : "expense";
    const categoryName = asString(raw.category, "other").trim() || "other";
    const categoryId = ensureCategory(categoryName, kind);
    const tx = sanitizeTransaction({
      id: asString(raw.id),
      kind,
      accountId: DEFAULT_CASH_ACCOUNT_ID,
      toAccountId: null,
      amountMinor: raw.amountPaisa,
      currency: "NPR",
      categoryId,
      payee: asString(raw.title),
      note: asString(raw.note),
      dateAD: asString(raw.dateAD),
      tags: [],
      cleared: false,
      recurringRuleId: null,
      occurrenceKey: null,
      createdAt: asString(raw.createdAt),
    });
    if (tx) transactions.push(tx);
  }
  state.transactions = transactions;
  state.loans = (Array.isArray(v1Raw.loans) ? v1Raw.loans : [])
    .map(sanitizeLoan)
    .filter((x): x is Loan => x !== null);
  state.wishlist = (Array.isArray(v1Raw.wishlist) ? v1Raw.wishlist : [])
    .map(sanitizeWishItem)
    .filter((x): x is WishItem => x !== null);
  const budget = asMinor(v1Raw.budgetPaisa);
  state.settings = {
    ...DEFAULT_SETTINGS,
    fxRates: {},
    budgetMode: budget !== null && budget > 0,
    budgetMinor: budget !== null && budget > 0 ? budget : 0,
  };
  return state;
}

/* ---------------- parsing ---------------- */

function cleanList<T>(list: unknown, sanitize: (v: unknown) => T | null): T[] {
  return (Array.isArray(list) ? list : [])
    .map(sanitize)
    .filter((x): x is T => x !== null);
}

/** Parse unknown data into v2 AppState (migrating v1 shapes), or null
 *  when the top-level shape is not state-like at all. */
export function parseAppState(data: unknown): AppState | null {
  if (!isRecord(data)) return null;
  const looksV2 =
    Array.isArray(data.accounts) || Array.isArray(data.categories) || data.version === 2;
  if (!looksV2) return migrateV1State(data);
  if (!Array.isArray(data.transactions) && !Array.isArray(data.accounts)) return null;
  return {
    version: 2,
    accounts: cleanList(data.accounts, sanitizeAccount),
    categories: cleanList(data.categories, sanitizeCategory),
    transactions: cleanList(data.transactions, sanitizeTransaction),
    recurringRules: cleanList(data.recurringRules, sanitizeRecurringRule),
    goals: cleanList(data.goals, sanitizeGoal),
    loans: cleanList(data.loans, sanitizeLoan),
    wishlist: cleanList(data.wishlist, sanitizeWishItem),
    settings: sanitizeSettings(data.settings),
  };
}


/** Import mapped legacy records into a v2 state: creates categories by
 *  name and lands transactions in the default cash account (creating it
 *  if the state has no accounts). Skips ids already present. */
export function importLegacyMappedTransactions(
  state: AppState,
  mapped: Array<{
    id: string; kind: string; title: string; amountPaisa: number;
    category: string; dateAD: string; note: string; createdAt: string;
  }>,
): AppState {
  const accounts = [...state.accounts];
  let cashId = accounts.find((a) => a.id === DEFAULT_CASH_ACCOUNT_ID)?.id;
  if (!cashId) {
    cashId = accounts[0]?.id ?? DEFAULT_CASH_ACCOUNT_ID;
    if (!accounts.some((a) => a.id === cashId)) {
      accounts.push({
        id: DEFAULT_CASH_ACCOUNT_ID, name: "Cash", kind: "cash", currency: "NPR",
        openingMinor: 0, color: "#059669", archived: false, createdAt: "",
      });
      cashId = DEFAULT_CASH_ACCOUNT_ID;
    }
  }
  const categories = [...state.categories];
  const ensureCategory = (name: string, kind: "expense" | "income"): string => {
    const found = categories.find(
      (c) => c.kind === kind && c.name.toLowerCase() === name.toLowerCase(),
    );
    if (found) return found.id;
    const id = `cat-${kind}-${slug(name)}-${categories.length}`;
    categories.push({
      id, name, kind, icon: "tag", color: "#64748b", parentId: null,
      monthlyBudgetMinor: 0, archived: false,
    });
    return id;
  };
  const existingIds = new Set(state.transactions.map((t) => t.id));
  const added: Transaction[] = [];
  for (const record of mapped) {
    if (existingIds.has(record.id)) continue;
    const kind = record.kind === "income" ? "income" : "expense";
    const tx = sanitizeTransaction({
      id: record.id, kind, accountId: cashId, toAccountId: null,
      amountMinor: record.amountPaisa, currency: "NPR",
      categoryId: ensureCategory(record.category || "other", kind),
      payee: record.title, note: record.note, dateAD: record.dateAD,
      tags: [], cleared: false, recurringRuleId: null, occurrenceKey: null,
      createdAt: record.createdAt,
    });
    if (tx) added.push(tx);
  }
  if (added.length === 0) return state;
  return {
    ...state,
    accounts,
    categories,
    transactions: [...state.transactions, ...added],
  };
}

/* ---------------- persistence ---------------- */

export const STORAGE_KEY = "spending-tracker:v2";
export const LEGACY_STORAGE_KEY = "kharcha-pro:v1";

export function loadStoredState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = parseAppState(JSON.parse(raw));
      if (parsed) return parsed;
    }
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy) {
      const migrated = migrateV1State(JSON.parse(legacy));
      if (migrated) return migrated;
    }
  } catch {
    /* fall through */
  }
  return createDefaultState();
}

export function hasStoredState(): boolean {
  try {
    return (
      localStorage.getItem(STORAGE_KEY) !== null ||
      localStorage.getItem(LEGACY_STORAGE_KEY) !== null
    );
  } catch {
    return false;
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Full/blocked storage: keep working in-memory; backup export remains.
  }
}
