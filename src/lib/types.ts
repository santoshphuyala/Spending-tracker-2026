export type TxKind = "expense" | "income";

/** A transaction. Money is always integer paisa (1 rupee = 100 paisa) —
 *  never float rupees — so totals never accumulate rounding error. */
export interface Transaction {
  id: string;
  kind: TxKind;
  title: string;
  amountPaisa: number;
  category: string;
  /** Gregorian date, "YYYY-MM-DD" (local calendar day, no time zone shift). */
  dateAD: string;
  note: string;
  createdAt: string;
}

export type LoanDirection = "lent" | "borrowed";

export interface Loan {
  id: string;
  person: string;
  direction: LoanDirection;
  amountPaisa: number;
  dateAD: string;
  settled: boolean;
  note: string;
}

export interface WishItem {
  id: string;
  title: string;
  estPaisa: number;
  bought: boolean;
  createdAt: string;
}

export interface AppState {
  transactions: Transaction[];
  loans: Loan[];
  wishlist: WishItem[];
  /** Monthly budget in paisa; 0 = not set. */
  budgetPaisa: number;
}

export const EMPTY_STATE: AppState = {
  transactions: [],
  loans: [],
  wishlist: [],
  budgetPaisa: 0,
};

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
