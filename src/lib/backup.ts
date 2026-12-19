import { parseAppState } from "./state";
import type { AppState } from "./types";

export const BACKUP_APP_ID = "spending-tracker";
export const BACKUP_VERSION = 2;
/** Legacy v1 backup identity (Kharcha Tracker Pro) — still importable. */
const LEGACY_BACKUP_APP_ID = "kharcha-tracker-pro";
const LEGACY_BACKUP_VERSION = 1;

/** Serialize the full v2 app state to a portable JSON backup string. */
export function serializeBackup(state: AppState, exportedAt = new Date().toISOString()): string {
  return JSON.stringify(
    { app: BACKUP_APP_ID, version: BACKUP_VERSION, exportedAt, state },
    null,
    2,
  );
}

/** Parse and validate a backup file (v2 current, v1 migrated on import).
 *  Throws a human-readable Error on shape/version problems; invalid
 *  individual entries are dropped by the state sanitizers. */
export function parseBackup(text: string): AppState {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("Backup file is not valid JSON.");
  }
  if (typeof data !== "object" || data === null) {
    throw new Error("Backup file has an unexpected format.");
  }
  const record = data as Record<string, unknown>;
  const isCurrent = record.app === BACKUP_APP_ID && record.version === BACKUP_VERSION;
  const isLegacy = record.app === LEGACY_BACKUP_APP_ID && record.version === LEGACY_BACKUP_VERSION;
  if (!isCurrent && !isLegacy) {
    if (record.app !== BACKUP_APP_ID && record.app !== LEGACY_BACKUP_APP_ID) {
      throw new Error("This file was not exported by Spending Tracker.");
    }
    throw new Error(`Unsupported backup version ${String(record.version)}.`);
  }
  const state = parseAppState(record.state);
  if (!state) {
    throw new Error("Backup file does not contain valid tracker data.");
  }
  return state;
}
