import { isValidAdDate } from "./calendar";
import { EMPTY_STATE, type AppState, type Loan, type Transaction, type WishItem } from "./types";

/**
 * Defensive validation for persisted / imported state.
 *
 * Stored JSON and backup files are untrusted input (hand-edited files,
 * older app versions, corrupted localStorage). Every entry is checked
 * field-by-field; invalid entries are dropped and invalid money values
 * (non-integer paisa) are rejected rather than rounded silently.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPositiveIntPaisa(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function sanitizeTransaction(value: unknown): Transaction | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== "string" || value.id === "") return null;
  if (value.kind !== "expense" && value.kind !== "income") return null;
  if (!isPositiveIntPaisa(value.amountPaisa)) return null;
  const dateAD = asString(value.dateAD);
  if (!isValidAdDate(dateAD)) return null;
  const title = asString(value.title).trim();
  if (title === "") return null;
  return {
    id: value.id,
    kind: value.kind,
    title,
    amountPaisa: value.amountPaisa,
    category: asString(value.category, "other").trim() || "other",
    dateAD,
    note: asString(value.note),
    createdAt: asString(value.createdAt),
  };
}

export function sanitizeLoan(value: unknown): Loan | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== "string" || value.id === "") return null;
  if (value.direction !== "lent" && value.direction !== "borrowed") return null;
  if (!isPositiveIntPaisa(value.amountPaisa)) return null;
  const dateAD = asString(value.dateAD);
  if (!isValidAdDate(dateAD)) return null;
  const person = asString(value.person).trim();
  if (person === "") return null;
  return {
    id: value.id,
    person,
    direction: value.direction,
    amountPaisa: value.amountPaisa,
    dateAD,
    settled: value.settled === true,
    note: asString(value.note),
  };
}

export function sanitizeWishItem(value: unknown): WishItem | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== "string" || value.id === "") return null;
  if (!isPositiveIntPaisa(value.estPaisa)) return null;
  const title = asString(value.title).trim();
  if (title === "") return null;
  return {
    id: value.id,
    title,
    estPaisa: value.estPaisa,
    bought: value.bought === true,
    createdAt: asString(value.createdAt),
  };
}

/** Parse an AppState from unknown JSON data, dropping invalid entries.
 *  Returns null when the top-level shape is not state-like at all. */
export function parseAppState(data: unknown): AppState | null {
  if (!isRecord(data)) return null;
  if (
    !Array.isArray(data.transactions) &&
    !Array.isArray(data.loans) &&
    !Array.isArray(data.wishlist)
  ) {
    return null;
  }
  const clean = <T,>(list: unknown, sanitize: (v: unknown) => T | null): T[] =>
    (Array.isArray(list) ? list : [])
      .map(sanitize)
      .filter((v): v is T => v !== null);

  const budgetPaisa =
    typeof data.budgetPaisa === "number" &&
    Number.isSafeInteger(data.budgetPaisa) &&
    data.budgetPaisa >= 0
      ? data.budgetPaisa
      : 0;

  return {
    transactions: clean(data.transactions, sanitizeTransaction),
    loans: clean(data.loans, sanitizeLoan),
    wishlist: clean(data.wishlist, sanitizeWishItem),
    budgetPaisa,
  };
}

/* ------------------------------------------------------------------ */
/* localStorage persistence                                            */
/* ------------------------------------------------------------------ */

export const STORAGE_KEY = "kharcha-pro:v1";

export function loadStoredState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...EMPTY_STATE };
    return parseAppState(JSON.parse(raw)) ?? { ...EMPTY_STATE };
  } catch {
    return { ...EMPTY_STATE };
  }
}

/** True when no Pro state has ever been saved (e.g. first run in the
 *  Android WebView) — the gate for the legacy migration. */
export function hasStoredState(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full/blocked: the in-memory state still works for the
    // session; backup/export remains available. Never crash the UI.
  }
}
