/**
 * Money handling for Nepali rupees.
 *
 * Invariant: amounts are stored and totalled as integer *paisa*
 * (1 rupee = 100 paisa). Strings typed by the user ("1,234.56", "रू 500")
 * are converted to paisa with string arithmetic — never via parseFloat —
 * so values like "0.10" + "0.20" cannot drift.
 */

/** Parse a user-typed rupee amount into integer paisa, or null if invalid.
 *  Accepts optional "रू"/"Rs"/"NPR" prefix, grouping commas, and up to
 *  2 decimal places. Rejects empty, negative, non-numeric, 3+ decimals,
 *  and zero/overflow values. */
export function parseAmountToPaisa(input: string): number | null {
  const cleaned = input
    .trim()
    .replace(/^(रू|rs\.?|npr)\s*/i, "")
    .replace(/,/g, "")
    .trim();
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;

  const [rupeesPart, paisaPart = ""] = cleaned.split(".");
  const paisa = Number(rupeesPart) * 100 + Number(paisaPart.padEnd(2, "0"));
  if (!Number.isSafeInteger(paisa) || paisa <= 0) return null;
  return paisa;
}

/** Format integer paisa as e.g. "रू 1,00,000.50" (en-IN grouping, as used
 *  in Nepal). Whole rupees omit decimals: "रू 500". Negative amounts are
 *  shown with a leading "-". */
export function formatPaisa(amountPaisa: number): string {
  if (!Number.isSafeInteger(amountPaisa)) {
    throw new Error(`formatPaisa expects integer paisa, got ${amountPaisa}`);
  }
  const sign = amountPaisa < 0 ? "-" : "";
  const abs = Math.abs(amountPaisa);
  const rupees = Math.floor(abs / 100);
  const paisa = abs % 100;
  const grouped = new Intl.NumberFormat("en-IN").format(rupees);
  const decimals = paisa === 0 ? "" : `.${String(paisa).padStart(2, "0")}`;
  return `${sign}रू ${grouped}${decimals}`;
}

/** Convert a legacy float-rupee amount (e.g. from an old backup) to paisa.
 *  Only used at migration/import boundaries — internal code uses paisa. */
export function rupeesToPaisa(rupees: number): number | null {
  if (!Number.isFinite(rupees) || rupees <= 0) return null;
  const paisa = Math.round(rupees * 100);
  return Number.isSafeInteger(paisa) && paisa > 0 ? paisa : null;
}
