import type { CalendarMode } from "./calendar";

export type { CalendarMode };

/**
 * Spending Tracker v2 data model.
 *
 * Money invariant (unchanged from v1): amounts are integer *minor units*
 * (paisa/cents — 1 major unit = 100 minor) per transaction, never floats.
 * Expenses may be negative (refunds). Transfers are positive amounts
 * moving between two accounts.
 */

export type TxKind = "expense" | "income" | "transfer";

export type AccountKind =
  | "cash"
  | "bank"
  | "card"
  | "wallet"
  | "savings"
  | "investment"
  | "other";

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  /** ISO-4217 code, e.g. "NPR". Balances are always in this currency. */
  currency: string;
  openingMinor: number;
  color: string;
  archived: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  kind: "expense" | "income";
  /** Key into the icon map (components/CategoryIcon.tsx). */
  icon: string;
  /** Hex color, e.g. "#e11d48". */
  color: string;
  /** Parent category id for subcategories, or null. */
  parentId: string | null;
  /** Per-category monthly budget in minor units of the base currency; 0 = none. */
  monthlyBudgetMinor: number;
  archived: boolean;
}

export type RecurrenceFrequency =
  | "daily"
  | "weekly"
  | "biweekly"
  | "monthly"
  | "yearly";

export interface RecurringRule {
  id: string;
  kind: "expense" | "income";
  accountId: string;
  categoryId: string;
  payee: string;
  note: string;
  /** Signed for expense (negative = refund), positive for income. */
  amountMinor: number;
  currency: string;
  frequency: RecurrenceFrequency;
  /** Every N frequency units (1 = every week/month…). */
  interval: number;
  startAD: string;
  endAD: string | null;
  tags: string[];
}

export interface Transaction {
  id: string;
  kind: TxKind;
  accountId: string;
  /** Transfers only: destination account. */
  toAccountId: string | null;
  /** Transfers only: amount credited to the destination account, in
   *  *its* currency minor units (defaults to amountMinor if same currency). */
  toAmountMinor: number | null;
  /** Signed for expense (negative = refund); positive otherwise. */
  amountMinor: number;
  /** Currency snapshot (the source account's currency at entry time). */
  currency: string;
  /** Null for transfers. */
  categoryId: string | null;
  payee: string;
  note: string;
  /** Gregorian date "YYYY-MM-DD" — the single stored representation. */
  dateAD: string;
  tags: string[];
  /** Reconciled/cleared against a statement. */
  cleared: boolean;
  recurringRuleId: string | null;
  /** Stable `${ruleId}:${dateAD}` key for generated occurrences. */
  occurrenceKey: string | null;
  createdAt: string;
}

export type PeriodType = "daily" | "weekly" | "biweekly" | "monthly" | "yearly";
export type ThemeMode = "system" | "light" | "dark";

export interface Settings {
  periodType: PeriodType;
  /** 0=Sunday … 6=Saturday (weekly/biweekly start). */
  weekStartDay: number;
  /** 1–31: day a monthly period starts (clamped to month length). */
  monthStartDay: number;
  /** 1–12: month a yearly period starts in. */
  yearStartMonth: number;
  /** Budget Mode on/off (vs plain balance tracking). */
  budgetMode: boolean;
  /** Fixed budget per period, minor units of `baseCurrency`; 0 = unset. */
  budgetMinor: number;
  /** Carry unspent budget into the next period. */
  carryOver: boolean;
  baseCurrency: string;
  /** Manual FX rates: 1 unit of currency X = rate[C] units of baseCurrency. */
  fxRates: Record<string, number>;
  theme: ThemeMode;
  calendar: CalendarMode;
  /** Daily reminder time "HH:MM" or null (in-app check on launch). */
  reminderTime: string | null;
  /** Optional PIN lock: salt + SHA-256(salt+pin) hex. Null = unlocked. */
  pinSalt: string | null;
  pinHash: string | null;
}

export interface Goal {
  id: string;
  name: string;
  targetMinor: number;
  currentMinor: number;
  currency: string;
  deadlineAD: string | null;
  color: string;
  createdAt: string;
}

/* --- carried over from v1 (loans / wishlist) --- */

export type LoanDirection = "lent" | "borrowed";

export interface Loan {
  id: string;
  person: string;
  direction: LoanDirection;
  amountMinor: number;
  currency: string;
  dateAD: string;
  settled: boolean;
  note: string;
}

export interface WishItem {
  id: string;
  title: string;
  estMinor: number;
  currency: string;
  bought: boolean;
  createdAt: string;
}

export interface AppState {
  version: 2;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  recurringRules: RecurringRule[];
  goals: Goal[];
  loans: Loan[];
  /** Wishlist estimates are in baseCurrency minor units (v1 compat). */
  wishlist: WishItem[];
  settings: Settings;
}

export const SUPPORTED_CURRENCIES = [
  "NPR", "USD", "EUR", "GBP", "INR", "AUD", "CAD", "JPY", "CNY", "AED",
] as const;

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
