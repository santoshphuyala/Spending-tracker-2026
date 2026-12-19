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

/* ------------------------------------------------------------------ */
/* Multi-currency formatting + calculator-style amount expressions     */
/* ------------------------------------------------------------------ */

const CURRENCY_SYMBOLS: Record<string, string> = {
  NPR: "रू",
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
  AUD: "A$",
  CAD: "C$",
  JPY: "¥",
  CNY: "¥",
  AED: "د.إ",
};

/** Format integer minor units in any supported currency, e.g.
 *  formatMinor(125050, "NPR") -> "रू 1,250.50", (…,"USD") -> "$1,250.50".
 *  NPR/INR use lakh-style grouping; others use en-US grouping. */
export function formatMinor(amountMinor: number, currency: string): string {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new Error(`formatMinor expects integer minor units, got ${amountMinor}`);
  }
  const code = currency.toUpperCase();
  if (code === "NPR") return formatPaisa(amountMinor);
  const sign = amountMinor < 0 ? "-" : "";
  const abs = Math.abs(amountMinor);
  const major = Math.floor(abs / 100);
  const minor = abs % 100;
  const locale = code === "INR" ? "en-IN" : "en-US";
  const grouped = new Intl.NumberFormat(locale).format(major);
  const decimals = minor === 0 ? "" : `.${String(minor).padStart(2, "0")}`;
  const symbol = CURRENCY_SYMBOLS[code] ?? `${code} `;
  const spaced = code === "NPR" || code === "INR" || !(code in CURRENCY_SYMBOLS);
  return `${sign}${symbol}${spaced ? " " : ""}${grouped}${decimals}`;
}

/**
 * Evaluate a calculator-style amount expression typed by the user —
 * "250+50", "1,250.50 - 200", "(30+70)*2", "-500" (refund) — to a float
 * in major units, or null if the expression is invalid.
 *
 * This is a small recursive-descent parser (no eval): numbers (with
 * commas / currency prefix), + - * / with usual precedence, parentheses,
 * and unary +/-. Division by zero and non-finite results are rejected.
 */
export function evaluateAmountExpression(input: string): number | null {
  const src = input
    .trim()
    .replace(/^(रू|rs\.?|npr|\$|€|£)\s*/i, "")
    .replace(/,/g, "")
    .replace(/\s+/g, "");
  if (src === "") return null;

  let pos = 0;
  const peek = () => src[pos] ?? "";

  function parseExpression(): number | null {
    let value = parseTerm();
    if (value === null) return null;
    while (peek() === "+" || peek() === "-") {
      const op = src[pos++];
      const rhs = parseTerm();
      if (rhs === null) return null;
      value = op === "+" ? value + rhs : value - rhs;
    }
    return value;
  }

  function parseTerm(): number | null {
    let value = parseFactor();
    if (value === null) return null;
    while (peek() === "*" || peek() === "/") {
      const op = src[pos++];
      const rhs = parseFactor();
      if (rhs === null) return null;
      if (op === "/" && rhs === 0) return null;
      value = op === "*" ? value * rhs : value / rhs;
    }
    return value;
  }

  function parseFactor(): number | null {
    const ch = peek();
    if (ch === "+" || ch === "-") {
      pos++;
      const inner = parseFactor();
      return inner === null ? null : ch === "-" ? -inner : inner;
    }
    if (ch === "(") {
      pos++;
      const inner = parseExpression();
      if (inner === null || peek() !== ")") return null;
      pos++;
      return inner;
    }
    const match = /^\d*\.?\d+/.exec(src.slice(pos));
    if (!match) return null;
    pos += match[0].length;
    const value = Number(match[0]);
    return Number.isFinite(value) ? value : null;
  }

  const result = parseExpression();
  if (result === null || pos !== src.length || !Number.isFinite(result)) return null;
  return result;
}

/** Evaluate an amount expression directly to signed integer minor units
 *  (negative = refund on expenses). Returns null for invalid input or a
 *  zero result — callers decide whether zero is acceptable. */
export function parseAmountExpressionToMinor(input: string): number | null {
  const value = evaluateAmountExpression(input);
  if (value === null) return null;
  const minor = Math.round(value * 100);
  if (!Number.isSafeInteger(minor) || minor === 0) return null;
  return minor;
}

/** Convert a legacy float-rupee amount (e.g. from an old backup) to paisa.
 *  Only used at migration/import boundaries — internal code uses paisa. */
export function rupeesToPaisa(rupees: number): number | null {
  if (!Number.isFinite(rupees) || rupees <= 0) return null;
  const paisa = Math.round(rupees * 100);
  return Number.isSafeInteger(paisa) && paisa > 0 ? paisa : null;
}
