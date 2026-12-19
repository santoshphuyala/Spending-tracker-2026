import { parseAppState } from "./state";
import type { AppState } from "./types";

export const BACKUP_APP_ID = "kharcha-tracker-pro";
export const BACKUP_VERSION = 1;

interface BackupFile {
  app: typeof BACKUP_APP_ID;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  state: AppState;
}

/** Serialize the full app state to a portable JSON backup string. */
export function serializeBackup(state: AppState, exportedAt = new Date().toISOString()): string {
  const backup: BackupFile = {
    app: BACKUP_APP_ID,
    version: BACKUP_VERSION,
    exportedAt,
    state,
  };
  return JSON.stringify(backup, null, 2);
}

/** Parse and validate a backup file produced by {@link serializeBackup}.
 *  Throws a human-readable Error on any shape/version problem so the UI
 *  can show it instead of silently importing nothing. Invalid individual
 *  entries are dropped by the same sanitizers used for localStorage. */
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
  if (record.app !== BACKUP_APP_ID) {
    throw new Error("This file was not exported by Kharcha Tracker Pro.");
  }
  if (record.version !== BACKUP_VERSION) {
    throw new Error(
      `Unsupported backup version ${String(record.version)} (expected ${BACKUP_VERSION}).`,
    );
  }
  const state = parseAppState(record.state);
  if (!state) {
    throw new Error("Backup file does not contain valid tracker data.");
  }
  return state;
}
