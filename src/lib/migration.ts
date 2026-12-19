import { isValidAdDate } from "./calendar";
import { parseAmountToPaisa, rupeesToPaisa } from "./money";
import type { TxKind } from "./types";

/** Intermediate mapped shape (v1-compatible field names). Conversion to
 *  the v2 model (accounts/categories) happens in lib/state.ts via
 *  importLegacyMappedTransactions. */
export interface LegacyMappedTransaction {
  id: string;
  kind: TxKind;
  title: string;
  amountPaisa: number;
  category: string;
  dateAD: string;
  note: string;
  createdAt: string;
}

/**
 * One-time, read-only migration from the legacy Kharcha Tracker app.
 *
 * The legacy app stored data in an IndexedDB database named `kharcha`.
 * Its exact record schema is not published, so the mapper below is
 * deliberately forgiving: it accepts the field-name variants such apps
 * typically use (`title`/`name`/`description`, `amount` in float rupees
 * or `amountPaisa` in integer paisa, `date`/`createdAt`/timestamps,
 * `type`/`kind` = expense|income) and drops anything it cannot
 * understand instead of guessing money values.
 *
 * The legacy database is only ever opened read-only; migration runs
 * once, only when no Pro data exists locally (see App), and the legacy
 * app/data is left untouched.
 */

const LEGACY_DB_NAME = "kharcha";
const CANDIDATE_STORES = ["transactions", "expenses", "records", "kharcha", "items", "data"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function firstString(record: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const v = record[key];
    if (typeof v === "string" && v.trim() !== "") return v.trim();
  }
  return "";
}

function legacyAmountPaisa(record: Record<string, unknown>): number | null {
  if (typeof record.amountPaisa === "number") {
    return Number.isSafeInteger(record.amountPaisa) && record.amountPaisa > 0
      ? record.amountPaisa
      : null;
  }
  const amount = record.amount ?? record.value;
  if (typeof amount === "number") return rupeesToPaisa(amount);
  if (typeof amount === "string") {
    const fromString = parseAmountToPaisa(amount);
    if (fromString) return fromString;
    const asNumber = Number(amount.replace(/,/g, ""));
    return Number.isFinite(asNumber) ? rupeesToPaisa(asNumber) : null;
  }
  return null;
}

function legacyDateAD(record: Record<string, unknown>): string | null {
  for (const key of ["dateAD", "date", "dateString", "createdAt", "timestamp"]) {
    const v = record[key];
    if (typeof v === "string" && v.length >= 10) {
      const iso = v.slice(0, 10);
      if (isValidAdDate(iso)) return iso;
    }
    if (typeof v === "number" && Number.isFinite(v)) {
      const dt = new Date(v);
      if (!Number.isNaN(dt.getTime())) {
        const iso = dt.toISOString().slice(0, 10);
        if (isValidAdDate(iso)) return iso;
      }
    }
    if (v instanceof Date && !Number.isNaN(v.getTime())) {
      return v.toISOString().slice(0, 10);
    }
  }
  return null;
}

function legacyKind(record: Record<string, unknown>): TxKind {
  const raw = firstString(record, ["kind", "type", "txType"]).toLowerCase();
  return raw === "income" || raw === "credit" || raw === "in" ? "income" : "expense";
}

/** Map one legacy record, or null to skip it. */
export function mapLegacyRecord(value: unknown, index = 0): LegacyMappedTransaction | null {
  if (!isRecord(value)) return null;
  const title = firstString(value, ["title", "name", "description", "desc", "note"]);
  const amountPaisa = legacyAmountPaisa(value);
  const dateAD = legacyDateAD(value);
  if (title === "" || amountPaisa === null || dateAD === null) return null;

  const existingId = value.id;
  const id =
    (typeof existingId === "string" && existingId !== "") ||
    typeof existingId === "number"
      ? `legacy-${existingId}`
      : `legacy-${index}`;

  return {
    id,
    kind: legacyKind(value),
    title,
    amountPaisa,
    category: firstString(value, ["category"]) || "other",
    dateAD,
    note: firstString(value, ["note", "remark", "description"]) === title ? "" : firstString(value, ["note", "remark"]),
    createdAt: dateAD,
  };
}

/** Read every candidate object store from the legacy `kharcha` database
 *  (read-only) and map records to Pro transactions. Returns [] on any
 *  failure (no legacy DB, blocked storage, unknown schema) — migration
 *  must never break first launch. */
export async function migrateLegacyTransactions(): Promise<LegacyMappedTransaction[]> {
  if (typeof indexedDB === "undefined") return [];
  try {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(LEGACY_DB_NAME);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
      // No onupgradeneeded: opening a nonexistent DB would create an
      // empty one. If it doesn't exist yet, onsuccess fires with no
      // stores and we simply find nothing.
    });
    const storeNames = Array.from(db.objectStoreNames);
    const stores = [
      ...CANDIDATE_STORES.filter((s) => storeNames.includes(s)),
      ...storeNames.filter((s) => !CANDIDATE_STORES.includes(s)),
    ];

    const results: LegacyMappedTransaction[] = [];
    const seen = new Set<string>();
    for (const storeName of stores) {
      const records = await new Promise<unknown[]>((resolve) => {
        try {
          const tx = db.transaction(storeName, "readonly");
          const request = tx.objectStore(storeName).getAll();
          request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result : []);
          request.onerror = () => resolve([]);
        } catch {
          resolve([]);
        }
      }).catch(() => [] as unknown[]);

      records.forEach((record, i) => {
        const mapped = mapLegacyRecord(record, i);
        if (!mapped) return;
        const fingerprint = `${mapped.dateAD}|${mapped.amountPaisa}|${mapped.title.toLowerCase()}`;
        if (seen.has(fingerprint)) return;
        seen.add(fingerprint);
        results.push(mapped);
      });
    }
    db.close();
    return results;
  } catch {
    return [];
  }
}
