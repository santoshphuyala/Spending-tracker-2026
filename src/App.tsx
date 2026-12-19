import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Check,
  Coins,
  Download,
  PiggyBank,
  Plus,
  ShoppingBag,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  Wallet,
} from "lucide-react";
import { parseBackup, serializeBackup } from "./lib/backup";
import { DatePicker, MonthPicker } from "./components/DatePicker";
import {
  formatAd,
  formatBs,
  periodInCalendar,
  todayAd,
  type CalendarMode,
  type MonthPeriod,
} from "./lib/calendar";
import { stringsFor, type Lang, type Strings } from "./lib/i18n";
import { migrateLegacyTransactions } from "./lib/migration";
import { formatPaisa, parseAmountToPaisa } from "./lib/money";
import { hasStoredState, loadStoredState, saveState } from "./lib/state";
import {
  EMPTY_STATE,
  newId,
  type AppState,
  type LoanDirection,
  type Transaction,
  type TxKind,
} from "./lib/types";
import { cn } from "./lib/utils";


const EXPENSE_CATEGORIES = ["food", "transport", "shopping", "bills", "health", "education", "entertainment", "other"];
const INCOME_CATEGORIES = ["salary", "business", "other"];
const PREFS_KEY = "kharcha-pro:prefs";

const QUICK_ADDS = [
  { en: "Tea", ne: "चिया", amount: "30", category: "food" },
  { en: "Lunch", ne: "खाजा", amount: "250", category: "food" },
  { en: "Bus fare", ne: "बस भाडा", amount: "50", category: "transport" },
  { en: "Mobile recharge", ne: "मोबाइल रिचार्ज", amount: "200", category: "bills" },
] as const;

interface Prefs {
  lang: Lang;
  calendar: CalendarMode;
}

function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Prefs>;
      return {
        lang: parsed.lang === "en" ? "en" : "ne",
        calendar: parsed.calendar === "BS" ? "BS" : "AD",
      };
    }
  } catch {
    /* fall through to defaults */
  }
  return { lang: "ne", calendar: "AD" };
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex overflow-hidden rounded-full border border-slate-300 bg-white text-sm font-medium dark:border-slate-700 dark:bg-slate-900"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "px-3 py-1.5 transition-colors",
            value === option.value
              ? "bg-emerald-600 text-white"
              : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";
const labelClass = "mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400";
const sectionClass =
  "rounded-2xl bg-white p-4 shadow-sm dark:bg-slate-900 sm:p-5";
const primaryButtonClass =
  "inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700";

export default function App() {
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const lang = prefs.lang;
  const calendar = prefs.calendar;
  const t: Strings = stringsFor(lang);

  // Show the entered/selected amount as a live format hint without
  // silently rewriting the user's typing.
  const [state, setState] = useState<AppState>(() => {
    try {
      return loadStoredState();
    } catch {
      return { ...EMPTY_STATE };
    }
  });
  const { transactions, loans, wishlist, budgetPaisa } = state;

  // Selected reporting period as an AD span; the MonthPicker browses
  // it in AD or BS depending on the toggle (BS months span mid-month).
  const [selectedPeriod, setSelectedPeriod] = useState<MonthPeriod>(() =>
    periodInCalendar(todayAd(), prefs.calendar),
  );
  const [message, setMessage] = useState<string | null>(null);

  // Transaction form
  const [txKind, setTxKind] = useState<TxKind>("expense");
  const [txTitle, setTxTitle] = useState("");
  const [txAmount, setTxAmount] = useState("");
  const [txCategory, setTxCategory] = useState("food");
  const [txDate, setTxDate] = useState(todayAd);
  const [txNote, setTxNote] = useState("");
  const [txError, setTxError] = useState<string | null>(null);

  // Budget form
  const [budgetText, setBudgetText] = useState(() =>
    budgetPaisa > 0 ? String(budgetPaisa / 100) : "",
  );

  // Loan form
  const [loanPerson, setLoanPerson] = useState("");
  const [loanDirection, setLoanDirection] = useState<LoanDirection>("lent");
  const [loanAmount, setLoanAmount] = useState("");
  const [loanDate, setLoanDate] = useState(todayAd);
  const [loanError, setLoanError] = useState<string | null>(null);

  // Wishlist form
  const [wishTitle, setWishTitle] = useState("");
  const [wishAmount, setWishAmount] = useState("");
  const [wishError, setWishError] = useState<string | null>(null);

  const importRef = useRef<HTMLInputElement>(null);
  const migrationRan = useRef(false);

  // Keep <html lang> in sync with the UI language (screen readers).
  useEffect(() => {
    document.documentElement.lang = lang === "ne" ? "ne" : "en";
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      /* prefs are non-critical */
    }
  }, [lang, prefs]);

  // One-time read-only migration from the legacy `kharcha` IndexedDB.
  // The gate is captured synchronously before the save effect below
  // writes the (possibly empty) initial state.
  useEffect(() => {
    if (migrationRan.current) return;
    migrationRan.current = true;
    const shouldMigrate = !hasStoredState();
    if (!shouldMigrate) return;
    let cancelled = false;
    void migrateLegacyTransactions().then((legacy) => {
      if (cancelled || legacy.length === 0) return;
      setState((prev) =>
        prev.transactions.length === 0 ? { ...prev, transactions: legacy } : prev,
      );
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist on every change.
  useEffect(() => {
    saveState(state);
  }, [state]);

  const monthTransactions = useMemo(
    () =>
      transactions
        .filter(
          (tx) =>
            tx.dateAD >= selectedPeriod.startAD && tx.dateAD <= selectedPeriod.endAD,
        )
        .sort((a, b) =>
          b.dateAD.localeCompare(a.dateAD) || b.createdAt.localeCompare(a.createdAt),
        ),
    [transactions, selectedPeriod],
  );

  const monthExpense = monthTransactions
    .filter((tx) => tx.kind === "expense")
    .reduce((sum, tx) => sum + tx.amountPaisa, 0);
  const monthIncome = monthTransactions
    .filter((tx) => tx.kind === "income")
    .reduce((sum, tx) => sum + tx.amountPaisa, 0);

  const categoryTotals = useMemo(() => {
    const totals = new Map<string, number>();
    for (const tx of monthTransactions) {
      if (tx.kind !== "expense") continue;
      totals.set(tx.category, (totals.get(tx.category) ?? 0) + tx.amountPaisa);
    }
    return [...totals.entries()]
      .map(([category, paisa]) => ({ category, paisa }))
      .sort((a, b) => b.paisa - a.paisa);
  }, [monthTransactions]);

  const toReceive = loans
    .filter((loan) => !loan.settled && loan.direction === "lent")
    .reduce((sum, loan) => sum + loan.amountPaisa, 0);
  const toPay = loans
    .filter((loan) => !loan.settled && loan.direction === "borrowed")
    .reduce((sum, loan) => sum + loan.amountPaisa, 0);
  const wishlistRemaining = wishlist
    .filter((item) => !item.bought)
    .reduce((sum, item) => sum + item.estPaisa, 0);

  const budgetPercent =
    budgetPaisa > 0 ? Math.min(100, Math.round((monthExpense / budgetPaisa) * 100)) : 0;

  const categoryLabel = (category: string) => t.categories[category] ?? category;
  const displayDate = (isoDate: string) =>
    calendar === "BS" ? formatBs(isoDate, lang) : formatAd(isoDate, lang);

  // Flipping AD/BS also re-expresses the selected reporting period in
  // the new calendar (same anchor month, correct BS month span).
  function handleCalendarChange(mode: CalendarMode) {
    setPrefs((prev) => ({ ...prev, calendar: mode }));
    setSelectedPeriod((prev) => periodInCalendar(prev.startAD, mode));
  }

  function handleAddTransaction(event: FormEvent) {
    event.preventDefault();
    setTxError(null);
    if (txTitle.trim() === "") {
      setTxError(t.titleRequired);
      return;
    }
    const amountPaisa = parseAmountToPaisa(txAmount);
    if (amountPaisa === null) {
      setTxError(t.invalidAmount);
      return;
    }
    const tx: Transaction = {
      id: newId(),
      kind: txKind,
      title: txTitle.trim(),
      amountPaisa,
      category: txCategory,
      dateAD: txDate,
      note: txNote.trim(),
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, transactions: [tx, ...prev.transactions] }));
    setTxTitle("");
    setTxAmount("");
    setTxNote("");
  }

  function handleBudgetCommit() {
    if (budgetText.trim() === "") {
      setState((prev) => ({ ...prev, budgetPaisa: 0 }));
      return;
    }
    const paisa = parseAmountToPaisa(budgetText);
    if (paisa === null) {
      setMessage(t.invalidAmount);
      setBudgetText(budgetPaisa > 0 ? String(budgetPaisa / 100) : "");
      return;
    }
    setState((prev) => ({ ...prev, budgetPaisa: paisa }));
  }

  function handleAddLoan(event: FormEvent) {
    event.preventDefault();
    setLoanError(null);
    if (loanPerson.trim() === "") {
      setLoanError(t.titleRequired);
      return;
    }
    const amountPaisa = parseAmountToPaisa(loanAmount);
    if (amountPaisa === null) {
      setLoanError(t.invalidAmount);
      return;
    }
    setState((prev) => ({
      ...prev,
      loans: [
        {
          id: newId(),
          person: loanPerson.trim(),
          direction: loanDirection,
          amountPaisa,
          dateAD: loanDate,
          settled: false,
          note: "",
        },
        ...prev.loans,
      ],
    }));
    setLoanPerson("");
    setLoanAmount("");
  }

  function handleAddWish(event: FormEvent) {
    event.preventDefault();
    setWishError(null);
    if (wishTitle.trim() === "") {
      setWishError(t.titleRequired);
      return;
    }
    const estPaisa = parseAmountToPaisa(wishAmount);
    if (estPaisa === null) {
      setWishError(t.invalidAmount);
      return;
    }
    setState((prev) => ({
      ...prev,
      wishlist: [
        { id: newId(), title: wishTitle.trim(), estPaisa, bought: false, createdAt: new Date().toISOString() },
        ...prev.wishlist,
      ],
    }));
    setWishTitle("");
    setWishAmount("");
  }

  function handleExport() {
    const blob = new Blob([serializeBackup(state)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `kharcha-backup-${todayAd()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function handleImportFile(file: File) {
    try {
      const imported = parseBackup(await file.text());
      setState(imported);
      setBudgetText(imported.budgetPaisa > 0 ? String(imported.budgetPaisa / 100) : "");
      setMessage(t.importOk);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Import failed.");
    }
  }

  const categoriesForKind = txKind === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const txAmountPaisa = parseAmountToPaisa(txAmount);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="bg-emerald-700 text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
              <Wallet className="h-6 w-6" aria-hidden />
            </span>
            <div>
              <h1 className="text-lg font-bold leading-tight sm:text-xl">{t.appTitle}</h1>
              <p className="text-xs text-emerald-100 sm:text-sm">{t.tagline}</p>
            </div>
          </div>
          <div className="ms-auto flex flex-wrap gap-2">
            <Segmented
              ariaLabel={t.langLabel}
              value={lang}
              options={[
                { value: "en", label: "EN" },
                { value: "ne", label: "ने" },
              ]}
              onChange={(value) => setPrefs((prev) => ({ ...prev, lang: value }))}
            />
            <Segmented
              ariaLabel={t.calendarLabel}
              value={calendar}
              options={[
                { value: "AD", label: "AD" },
                { value: "BS", label: "BS" },
              ]}
              onChange={handleCalendarChange}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-4 px-4 py-4 sm:px-6 sm:py-6">
        {message && (
          <p
            role="status"
            className="rounded-lg bg-emerald-100 px-4 py-2 text-sm text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200"
          >
            {message}
          </p>
        )}

        {/* Summary */}
        <section aria-label={t.thisMonth} className="grid gap-3 sm:grid-cols-3">
          <div className={cn(sectionClass, "flex items-center gap-3")}>
            <TrendingUp className="h-8 w-8 text-emerald-600" aria-hidden />
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.income}</p>
              <p className="text-lg font-bold">{formatPaisa(monthIncome)}</p>
            </div>
          </div>
          <div className={cn(sectionClass, "flex items-center gap-3")}>
            <TrendingDown className="h-8 w-8 text-rose-600" aria-hidden />
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.expense}</p>
              <p className="text-lg font-bold">{formatPaisa(monthExpense)}</p>
            </div>
          </div>
          <div className={cn(sectionClass, "flex items-center gap-3")}>
            <PiggyBank className="h-8 w-8 text-sky-600" aria-hidden />
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.balance}</p>
              <p
                className={cn(
                  "text-lg font-bold",
                  monthIncome - monthExpense < 0 && "text-rose-600",
                )}
              >
                {formatPaisa(monthIncome - monthExpense)}
              </p>
            </div>
          </div>
        </section>

        {/* Month + budget */}
        <section className={sectionClass}>
          <div className="grid items-end gap-4 sm:grid-cols-2">
            <MonthPicker
              idPrefix="period"
              label={t.month}
              value={selectedPeriod}
              onChange={setSelectedPeriod}
              calendar={calendar}
              lang={lang}
            />
            <div>
              <label htmlFor="budget-input" className={labelClass}>
                {t.monthlyBudget}
              </label>
              <input
                id="budget-input"
                className={inputClass}
                inputMode="decimal"
                placeholder="0"
                value={budgetText}
                onChange={(e) => setBudgetText(e.target.value)}
                onBlur={handleBudgetCommit}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleBudgetCommit();
                  }
                }}
              />
            </div>
          </div>
          {budgetPaisa > 0 ? (
            <div className="mt-3">
              <div
                className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
                role="progressbar"
                aria-valuenow={budgetPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={t.monthlyBudget}
              >
                <div
                  className={cn(
                    "h-full rounded-full transition-all",
                    budgetPercent >= 100 ? "bg-rose-600" : "bg-emerald-600",
                  )}
                  style={{ width: `${budgetPercent}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {formatPaisa(monthExpense)} / {formatPaisa(budgetPaisa)} — {budgetPercent}%{" "}
                {t.spentOfBudget}
              </p>
            </div>
          ) : (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{t.noBudget}</p>
          )}
        </section>

        {/* Quick add + transaction form */}
        <section className={sectionClass}>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
              {t.quickAdd}:
            </span>
            {QUICK_ADDS.map((quick) => (
              <button
                key={quick.en}
                type="button"
                className="rounded-full border border-emerald-600/40 px-3 py-1 text-sm text-emerald-700 transition-colors hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-900/30"
                onClick={() => {
                  setTxKind("expense");
                  setTxTitle(lang === "ne" ? quick.ne : quick.en);
                  setTxAmount(quick.amount);
                  setTxCategory(quick.category);
                  setTxError(null);
                }}
              >
                {lang === "ne" ? quick.ne : quick.en} · रू {quick.amount}
              </button>
            ))}
          </div>

          <h2 className="mb-3 text-base font-semibold">{t.addTransaction}</h2>
          <form onSubmit={handleAddTransaction} className="space-y-3">
            <Segmented
              ariaLabel={`${t.expense} / ${t.income}`}
              value={txKind}
              options={[
                { value: "expense", label: t.expense },
                { value: "income", label: t.income },
              ]}
              onChange={(value) => {
                setTxKind(value);
                setTxCategory(value === "expense" ? "food" : "salary");
              }}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="tx-title" className={labelClass}>{t.title}</label>
                <input
                  id="tx-title"
                  className={inputClass}
                  value={txTitle}
                  onChange={(e) => setTxTitle(e.target.value)}
                  placeholder={lang === "ne" ? "जस्तै: तरकारी" : "e.g. Vegetables"}
                />
              </div>
              <div>
                <label htmlFor="tx-amount" className={labelClass}>{t.amount}</label>
                <input
                  id="tx-amount"
                  className={inputClass}
                  inputMode="decimal"
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  placeholder="0.00"
                  aria-describedby={txAmountPaisa ? "tx-amount-hint" : undefined}
                />
                {txAmountPaisa !== null && (
                  <p id="tx-amount-hint" className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    = {formatPaisa(txAmountPaisa)}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="tx-category" className={labelClass}>{t.category}</label>
                <select
                  id="tx-category"
                  className={inputClass}
                  value={txCategory}
                  onChange={(e) => setTxCategory(e.target.value)}
                >
                  {categoriesForKind.map((category) => (
                    <option key={category} value={category}>
                      {categoryLabel(category)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tx-date" className={labelClass}>{t.date}</label>
                <DatePicker
                  id="tx-date"
                  label={t.date}
                  value={txDate}
                  onChange={setTxDate}
                  calendar={calendar}
                  lang={lang}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="tx-note" className={labelClass}>{t.note}</label>
                <input
                  id="tx-note"
                  className={inputClass}
                  value={txNote}
                  onChange={(e) => setTxNote(e.target.value)}
                />
              </div>
            </div>
            {txError && (
              <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">
                {txError}
              </p>
            )}
            <button type="submit" className={primaryButtonClass}>
              <Plus className="h-4 w-4" aria-hidden /> {t.save}
            </button>
          </form>
        </section>

        {/* Transactions + report */}
        <div className="grid gap-4 lg:grid-cols-5">
          <section className={cn(sectionClass, "lg:col-span-3")} aria-label={t.transactions}>
            <h2 className="mb-3 text-base font-semibold">{t.transactions}</h2>
            {monthTransactions.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">{t.noTransactions}</p>
            ) : (
              <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                {monthTransactions.map((tx) => (
                  <li key={tx.id} className="flex items-center gap-3 py-2.5">
                    <span
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white",
                        tx.kind === "expense" ? "bg-rose-500" : "bg-emerald-600",
                      )}
                      aria-hidden
                    >
                      {tx.kind === "expense" ? (
                        <TrendingDown className="h-4 w-4" />
                      ) : (
                        <TrendingUp className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {tx.title}
                        {tx.note && (
                          <span className="font-normal text-slate-500 dark:text-slate-400">
                            {" "}· {tx.note}
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {categoryLabel(tx.category)} · {displayDate(tx.dateAD)}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "text-sm font-semibold",
                        tx.kind === "income" && "text-emerald-700 dark:text-emerald-400",
                      )}
                    >
                      {tx.kind === "expense" ? "−" : "+"}
                      {formatPaisa(tx.amountPaisa)}
                    </span>
                    <button
                      type="button"
                      aria-label={t.delete}
                      className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800"
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          transactions: prev.transactions.filter((item) => item.id !== tx.id),
                        }))
                      }
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={cn(sectionClass, "lg:col-span-2")} aria-label={t.categoryReport}>
            <h2 className="mb-3 text-base font-semibold">{t.categoryReport}</h2>
            {categoryTotals.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">{t.noSpending}</p>
            ) : (
              <ul className="space-y-3">
                {categoryTotals.map(({ category, paisa }) => (
                  <li key={category}>
                    <div className="mb-1 flex items-center justify-between text-sm">
                      <span>{categoryLabel(category)}</span>
                      <span className="font-medium">{formatPaisa(paisa)}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-emerald-600"
                        style={{
                          width: `${Math.max(
                            3,
                            Math.round((paisa / (categoryTotals[0]?.paisa ?? paisa)) * 100),
                          )}%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Loans */}
        <section className={sectionClass} aria-label={t.loans}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Coins className="h-5 w-5 text-emerald-600" aria-hidden /> {t.loans}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.toReceive}: <strong>{formatPaisa(toReceive)}</strong> · {t.toPay}:{" "}
              <strong>{formatPaisa(toPay)}</strong>
            </p>
          </div>
          <form
            onSubmit={handleAddLoan}
            className="mb-4 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div>
              <label htmlFor="loan-person" className={labelClass}>{t.person}</label>
              <input
                id="loan-person"
                className={inputClass}
                value={loanPerson}
                onChange={(e) => setLoanPerson(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="loan-amount" className={labelClass}>{t.amount}</label>
              <input
                id="loan-amount"
                className={inputClass}
                inputMode="decimal"
                value={loanAmount}
                onChange={(e) => setLoanAmount(e.target.value)}
                placeholder="0.00"
              />
            </div>
            <div>
              <label htmlFor="loan-date" className={labelClass}>{t.date}</label>
              <DatePicker
                id="loan-date"
                label={t.date}
                value={loanDate}
                onChange={setLoanDate}
                calendar={calendar}
                lang={lang}
              />
            </div>
            <div className="flex items-center gap-2">
              <Segmented
                ariaLabel={`${t.lent} / ${t.borrowed}`}
                value={loanDirection}
                options={[
                  { value: "lent", label: t.lent },
                  { value: "borrowed", label: t.borrowed },
                ]}
                onChange={setLoanDirection}
              />
              <button type="submit" className={primaryButtonClass}>
                <Plus className="h-4 w-4" aria-hidden /> {t.addLoan}
              </button>
            </div>
            {loanError && (
              <p role="alert" className="text-sm text-rose-600 dark:text-rose-400 sm:col-span-full">
                {loanError}
              </p>
            )}
          </form>
          {loans.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">{t.noLoans}</p>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {loans.map((loan) => (
                <li key={loan.id} className="flex flex-wrap items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {loan.person}{" "}
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        · {loan.direction === "lent" ? t.lent : t.borrowed} ·{" "}
                        {displayDate(loan.dateAD)}
                      </span>
                    </p>
                    {loan.settled && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        <Check className="h-3 w-3" aria-hidden /> {t.settled}
                      </span>
                    )}
                  </div>
                  <span className="text-sm font-semibold">{formatPaisa(loan.amountPaisa)}</span>
                  {!loan.settled && (
                    <button
                      type="button"
                      className="rounded-lg border border-emerald-600/40 px-2.5 py-1 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-900/30"
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          loans: prev.loans.map((item) =>
                            item.id === loan.id ? { ...item, settled: true } : item,
                          ),
                        }))
                      }
                    >
                      {t.markSettled}
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={t.delete}
                    className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800"
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        loans: prev.loans.filter((item) => item.id !== loan.id),
                      }))
                    }
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Wishlist */}
        <section className={sectionClass} aria-label={t.wishlist}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <ShoppingBag className="h-5 w-5 text-emerald-600" aria-hidden /> {t.wishlist}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.wishlistRemaining}: <strong>{formatPaisa(wishlistRemaining)}</strong>
            </p>
          </div>
          <form onSubmit={handleAddWish} className="mb-4 grid items-end gap-3 sm:grid-cols-[1fr_12rem_auto]">
            <div>
              <label htmlFor="wish-title" className={labelClass}>{t.title}</label>
              <input
                id="wish-title"
                className={inputClass}
                value={wishTitle}
                onChange={(e) => setWishTitle(e.target.value)}
                placeholder={t.wishPlaceholder}
              />
            </div>
            <div>
              <label htmlFor="wish-amount" className={labelClass}>{t.estimatedCost}</label>
              <input
                id="wish-amount"
                className={inputClass}
                inputMode="decimal"
                value={wishAmount}
                onChange={(e) => setWishAmount(e.target.value)}
                placeholder="0.00"
              />
            </div>
            <button type="submit" className={primaryButtonClass}>
              <Plus className="h-4 w-4" aria-hidden /> {t.addWish}
            </button>
            {wishError && (
              <p role="alert" className="text-sm text-rose-600 dark:text-rose-400 sm:col-span-full">
                {wishError}
              </p>
            )}
          </form>
          {wishlist.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">{t.noWishlist}</p>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {wishlist.map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-2.5">
                  <button
                    type="button"
                    aria-pressed={item.bought}
                    aria-label={item.bought ? t.bought : t.markBought}
                    title={item.bought ? t.bought : t.markBought}
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors",
                      item.bought
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-slate-300 text-transparent dark:border-slate-600",
                    )}
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        wishlist: prev.wishlist.map((wish) =>
                          wish.id === item.id ? { ...wish, bought: !wish.bought } : wish,
                        ),
                      }))
                    }
                  >
                    <Check className="h-4 w-4" aria-hidden />
                  </button>
                  <span
                    className={cn(
                      "min-w-0 flex-1 truncate text-sm font-medium",
                      item.bought && "text-slate-400 line-through",
                    )}
                  >
                    {item.title}
                  </span>
                  <span className="text-sm font-semibold">{formatPaisa(item.estPaisa)}</span>
                  <button
                    type="button"
                    aria-label={t.delete}
                    className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800"
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        wishlist: prev.wishlist.filter((wish) => wish.id !== item.id),
                      }))
                    }
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Backup */}
        <section className={sectionClass} aria-label={t.backup}>
          <h2 className="mb-1 text-base font-semibold">{t.backup}</h2>
          <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">{t.backupHint}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handleExport} className={primaryButtonClass}>
              <Download className="h-4 w-4" aria-hidden /> {t.exportBackup}
            </button>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold transition-colors hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
              onClick={() => importRef.current?.click()}
            >
              <Upload className="h-4 w-4" aria-hidden /> {t.importBackup}
            </button>
            <input
              ref={importRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              aria-label={t.importBackup}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void handleImportFile(file);
              }}
            />
          </div>
        </section>

        <footer className="pb-4 text-center text-xs text-slate-400 dark:text-slate-500">
          {t.appTitle} · {displayDate(todayAd())}
        </footer>
      </main>
    </div>
  );
}
