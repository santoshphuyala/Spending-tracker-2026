import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowLeftRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Download,
  Lock,
  Pencil,
  PiggyBank,
  Printer,
  Repeat,
  Search,
  ShoppingBag,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  Wallet,
} from "lucide-react";
import { parseBackup, serializeBackup } from "./lib/backup";
import { formatAd, formatBs, todayAd, adToBs, BS_MONTHS, type CalendarMode, type MonthPeriod } from "./lib/calendar";
import { DatePicker } from "./components/DatePicker";
import { BalanceLineChart, CashflowChart, DonutChart } from "./components/Charts";
import { CategoryIcon, CATEGORY_ICONS } from "./components/CategoryIcon";
import {
  accountBalanceMinor,
  allTags,
  applyRecurringEdit,
  balanceAtMinor,
  budgetForPeriod,
  cashflowSeries,
  categoryBudgets,
  categoryName,
  categoryTotals,
  deleteRecurring,
  EMPTY_FILTERS,
  filterTransactions,
  materializeRecurring,
  netWorthMinor,
  periodTotals,
  sortTransactions,
  upcomingOccurrences,
  periodForDate,
  shiftPeriod,
  type RecurringScope,
  type SortKey,
  type TxFilters,
} from "./lib/engine";
import { stringsFor, type Lang, type Strings } from "./lib/i18n";
import { migrateLegacyTransactions } from "./lib/migration";
import { formatMinor, parseAmountExpressionToMinor, parseAmountToPaisa } from "./lib/money";
import { hashPin, isValidPinFormat, newPinSalt, verifyPin } from "./lib/pin";
import {
  createDefaultState,
  hasStoredState,
  importLegacyMappedTransactions,
  loadStoredState,
  saveState,
  LEGACY_STORAGE_KEY,
  STORAGE_KEY,
} from "./lib/state";
import {
  newId,
  SUPPORTED_CURRENCIES,
  type Account,
  type AccountKind,
  type AppState,
  type Category,
  type PeriodType,
  type RecurrenceFrequency,
  type Settings,
  type Transaction,
  type TxKind,
} from "./lib/types";
import { cn } from "./lib/utils";

type Tab = "summary" | "transactions" | "reports" | "accounts" | "categories" | "goals" | "settings";
type FreqChoice = "none" | RecurrenceFrequency;

const EXPENSE_PRESETS = [
  { en: "Tea", ne: "चिया", amount: "30", categoryName: "Food & Drink" },
  { en: "Lunch", ne: "खाजा", amount: "250", categoryName: "Food & Drink" },
  { en: "Bus fare", ne: "बस भाडा", amount: "50", categoryName: "Transport" },
  { en: "Mobile recharge", ne: "मोबाइल रिचार्ज", amount: "200", categoryName: "Housing & Bills" },
] as const;

const WEEKDAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const AD_MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const AD_MONTHS_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_NE = ["जनवरी", "फेब्रुअरी", "मार्च", "अप्रिल", "मे", "जुन", "जुलाई", "अगस्ट", "सेप्टेम्बर", "अक्टोबर", "नोभेम्बर", "डिसेम्बर"];

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";
const labelClass = "mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400";
const sectionClass = "rounded-2xl bg-white p-4 shadow-sm dark:bg-slate-900 sm:p-5";
const primaryButtonClass =
  "inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700";
const ghostButtonClass =
  "inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium transition-colors hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800";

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
    <div role="group" aria-label={ariaLabel} className="inline-flex overflow-hidden rounded-full border border-slate-300 bg-white text-sm font-medium dark:border-slate-700 dark:bg-slate-900">
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={value === option.value} onClick={() => onChange(option.value)}
          className={cn("px-3 py-1.5 transition-colors", value === option.value ? "bg-emerald-600 text-white" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800")}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className={labelClass}>{label}</label>
      {children}
    </div>
  );
}

/** Short chart label for a period: English month in AD mode, BS month in BS mode. */
function miniPeriodLabel(period: MonthPeriod, cal: CalendarMode, lang: Lang): string {
  if (cal === "BS") {
    try {
      const bs = adToBs(period.startAD);
      return `${BS_MONTHS[bs.month - 1][lang].slice(0, 3)} ${bs.year}`;
    } catch { /* fall through to the English label */ }
  }
  const start = period.startAD;
  const y = start.slice(0, 4);
  const m = Number(start.slice(5, 7));
  return `${AD_MONTHS_SHORT[m - 1]} ${y}`;
}

/** Period-bar heading: English month/date in AD mode, BS monthly date in BS mode. */
function periodHeading(period: MonthPeriod, periodType: PeriodType, cal: CalendarMode, lang: Lang): string {
  if (periodType === "daily") {
    return cal === "BS" ? formatBs(period.startAD, lang) : formatAd(period.startAD, lang);
  }
  if (periodType === "yearly") {
    if (cal === "BS") {
      try { return `${adToBs(period.startAD).year} BS`; } catch { /* fall through */ }
    }
    return period.startAD.slice(0, 4);
  }
  // weekly / biweekly / monthly -> month of the period start
  if (cal === "BS") {
    try {
      const bs = adToBs(period.startAD);
      return `${BS_MONTHS[bs.month - 1][lang]} ${bs.year}`;
    } catch { /* fall through */ }
  }
  const m = Number(period.startAD.slice(5, 7));
  return `${AD_MONTHS_FULL[m - 1]} ${period.startAD.slice(0, 4)}`;
}

export default function App() {
  const [state, setState] = useState<AppState>(() => {
    try { return loadStoredState(); } catch { return createDefaultState(); }
  });
  const settings: Settings = state.settings;
  const [langState, setLangState] = useState<Lang>(() => { try { return localStorage.getItem("st-lang") === "en" ? "en" : "ne"; } catch { return "ne"; } });
  const t: Strings = stringsFor(langState);
  const calendar: CalendarMode = settings.calendar;

  const [tab, setTab] = useState<Tab>("summary");
  const [message, setMessage] = useState<string | null>(null);
  const [periodAnchor, setPeriodAnchor] = useState<string>(todayAd);
  const [reportKind, setReportKind] = useState<"expense" | "income">("expense");

  // PIN lock (session-scoped unlock)
  const [locked, setLocked] = useState<boolean>(() => {
    try {
      return !!state.settings.pinHash && sessionStorage.getItem("st-unlocked") !== state.settings.pinHash;
    } catch { return !!state.settings.pinHash; }
  });
  const [lockPin, setLockPin] = useState("");
  const [lockError, setLockError] = useState<string | null>(null);
  const [newPin, setNewPin] = useState("");

  // Transaction form
  const [formOpen, setFormOpen] = useState(false);
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [editingTxDate, setEditingTxDate] = useState<string | null>(null);
  const [scope, setScope] = useState<RecurringScope>("this");
  const [txKind, setTxKind] = useState<TxKind>("expense");
  const [txPayee, setTxPayee] = useState("");
  const [txAmount, setTxAmount] = useState("");
  const [txAccountId, setTxAccountId] = useState("");
  const [txToAccountId, setTxToAccountId] = useState("");
  const [txToAmount, setTxToAmount] = useState("");
  const [txCategoryId, setTxCategoryId] = useState("");
  const [txDate, setTxDate] = useState(todayAd);
  const [txNote, setTxNote] = useState("");
  const [txTags, setTxTags] = useState("");
  const [txCleared, setTxCleared] = useState(false);
  const [txFreq, setTxFreq] = useState<FreqChoice>("none");
  const [txInterval, setTxInterval] = useState("1");
  const [txHasEnd, setTxHasEnd] = useState(false);
  const [txEndDate, setTxEndDate] = useState(todayAd);
  const [txError, setTxError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);
  const [deleteScope, setDeleteScope] = useState<RecurringScope>("this");

  // Filters
  const [filters, setFilters] = useState<TxFilters>({ ...EMPTY_FILTERS });
  const [sortKey, setSortKey] = useState<SortKey>("date-desc");

  // Account / category forms
  const [accEditingId, setAccEditingId] = useState<string | null>(null);
  const [accName, setAccName] = useState("");
  const [accKind, setAccKind] = useState<AccountKind>("cash");
  const [accCurrency, setAccCurrency] = useState("NPR");
  const [accOpening, setAccOpening] = useState("");
  const [accColor, setAccColor] = useState("#059669");

  const [catEditingId, setCatEditingId] = useState<string | null>(null);
  const [catName, setCatName] = useState("");
  const [catKind, setCatKind] = useState<"expense" | "income">("expense");
  const [catIcon, setCatIcon] = useState("tag");
  const [catColor, setCatColor] = useState("#64748b");
  const [catParentId, setCatParentId] = useState("");
  const [catBudget, setCatBudget] = useState("");

  // Goals / loans / wishlist
  const [goalName, setGoalName] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalDeadline, setGoalDeadline] = useState("");
  const [goalFundId, setGoalFundId] = useState<string | null>(null);
  const [goalFundAmount, setGoalFundAmount] = useState("");
  const [loanPerson, setLoanPerson] = useState("");
  const [loanDirection, setLoanDirection] = useState<"lent" | "borrowed">("lent");
  const [loanAmount, setLoanAmount] = useState("");
  const [loanDate, setLoanDate] = useState(todayAd);
  const [wishTitle, setWishTitle] = useState("");
  const [wishAmount, setWishAmount] = useState("");

  // Settings local fields
  const [budgetText, setBudgetText] = useState(() => (state.settings.budgetMinor > 0 ? String(state.settings.budgetMinor / 100) : ""));
  const importRef = useRef<HTMLInputElement>(null);
  const migrationRan = useRef(false);
  const didInit = useRef(false);

  /* ---------- effects ---------- */

  useEffect(() => { document.documentElement.lang = langState; }, [langState]);
  useEffect(() => { try { localStorage.setItem("st-lang", langState); } catch { /* ignore */ } }, [langState]);

  // Theme (system/light/dark)
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = settings.theme === "dark" || (settings.theme === "system" && (mq?.matches ?? false));
      root.classList.toggle("dark", dark);
    };
    apply();
    mq?.addEventListener?.("change", apply);
    return () => mq?.removeEventListener?.("change", apply);
  }, [settings.theme]);

  // First-run: materialize recurring + legacy IndexedDB migration.
  useEffect(() => {
    if (didInit.current) return;
    didInit.current = true;
    setState((prev) => materializeRecurring(prev, todayAd()).state);
    if (migrationRan.current) return;
    migrationRan.current = true;
    const shouldMigrate = !hasStoredState();
    if (!shouldMigrate) return;
    let cancelled = false;
    void migrateLegacyTransactions().then((legacy) => {
      if (cancelled || legacy.length === 0) return;
      setState((prev) => (prev.transactions.length === 0 ? importLegacyMappedTransactions(prev, legacy) : prev));
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => { saveState(state); }, [state]);

  // Daily reminder: checked on launch and every minute while open (once per day).
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | "unsupported">(() =>
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported",
  );
  useEffect(() => {
    const tt = stringsFor(langState);
    const check = () => {
      const rt = settings.reminderTime;
      if ("Notification" in window) setNotifPerm(Notification.permission);
      if (!rt) return;
      const today = todayAd();
      try {
        if (sessionStorage.getItem("st-reminded") === today) return;
        const now = new Date();
        const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
        if (hhmm >= rt) {
          sessionStorage.setItem("st-reminded", today);
          setMessage(`⏰ ${tt.reminder}: ${rt} — ${tt.reminderBody}`);
          if ("Notification" in window && Notification.permission === "granted") {
            try { new Notification(tt.appTitle, { body: tt.reminderBody }); } catch { /* ignore */ }
          }
        }
      } catch { /* ignore */ }
    };
    check();
    const id = window.setInterval(check, 60000);
    return () => window.clearInterval(id);
  }, [settings.reminderTime, langState]);

  /* ---------- derived ---------- */

  const period = useMemo(() => periodForDate(periodAnchor, settings), [periodAnchor, settings]);
  const displayDate = (iso: string) => (calendar === "BS" ? formatBs(iso, langState) : formatAd(iso, langState));
  const fmt = (minor: number, currency: string = settings.baseCurrency) => formatMinor(minor, currency);
  const periodTxns = useMemo(
    () => state.transactions.filter((tx) => tx.dateAD >= period.startAD && tx.dateAD <= period.endAD),
    [state.transactions, period],
  );
  const totals = useMemo(() => periodTotals(state, period), [state, period]);
  const budget = useMemo(() => budgetForPeriod(state, period), [state, period]);
  const netWorth = useMemo(() => netWorthMinor(state), [state]);
  const balances = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of state.accounts) map.set(a.id, accountBalanceMinor(state, a.id));
    return map;
  }, [state]);
  const filteredTxns = useMemo(
    () => sortTransactions(state, filterTransactions(state, filters), sortKey),
    [state, filters, sortKey],
  );
  const reportSegments = useMemo(
    () =>
      categoryTotals(state, periodTxns, reportKind).map((r) => ({
        label: r.category.name,
        valueMinor: Math.abs(r.totalMinor),
        color: r.category.color,
      })),
    [state, periodTxns, reportKind],
  );
  const cashflow = useMemo(() => cashflowSeries(state, periodAnchor, 12), [state, periodAnchor]);
  const balancePoints = useMemo(
    () => cashflow.map((p) => ({ label: miniPeriodLabel(p, calendar, langState), balanceMinor: balanceAtMinor(state, p.endAD) })),
    [cashflow, state, calendar, langState],
  );
  const catBudgetRows = useMemo(() => categoryBudgets(state, period), [state, period]);
  const upcoming = useMemo(() => upcomingOccurrences(state, todayAd(), 30, 6), [state]);
  const tagsAll = useMemo(() => allTags(state), [state]);
  const activeAccounts = state.accounts.filter((a) => !a.archived);
  const currenciesPresent = useMemo(() => {
    const set = new Set<string>([settings.baseCurrency]);
    for (const a of state.accounts) set.add(a.currency);
    for (const tx of state.transactions) set.add(tx.currency);
    return [...set].filter((c) => c !== settings.baseCurrency);
  }, [state, settings.baseCurrency]);

  const accountById = (id: string) => state.accounts.find((a) => a.id === id);
  const categoryById = (id: string | null) => (id ? state.categories.find((c) => c.id === id) : undefined);

  function categoryOptions(kind: "expense" | "income"): Category[] {
    const own = state.categories.filter((c) => c.kind === kind && !c.archived);
    const parents = own.filter((c) => !c.parentId);
    const ordered: Category[] = [];
    for (const parent of parents) {
      ordered.push(parent);
      for (const sub of own.filter((c) => c.parentId === parent.id)) ordered.push(sub);
    }
    return ordered;
  }

  function updateSettings(patch: Partial<Settings>) {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }

  function handleCalendarChange(mode: CalendarMode) {
    updateSettings({ calendar: mode });
  }

  /* ---------- transaction form ---------- */

  function resetTxForm() {
    setEditingTxId(null); setEditingRuleId(null); setEditingTxDate(null);
    setTxPayee(""); setTxAmount(""); setTxNote(""); setTxTags(""); setTxCleared(false);
    setTxFreq("none"); setTxInterval("1"); setTxHasEnd(false);
    setTxDate(todayAd()); setTxError(null); setScope("this");
    setTxCategoryId(categoryOptions(txKind === "income" ? "income" : "expense")[0]?.id ?? "");
  }

  function openNewTx(kind: TxKind) {
    resetTxForm();
    setTxKind(kind);
    setTxAccountId((prev) => prev || activeAccounts[0]?.id || "");
    if (!txAccountId) setTxAccountId(activeAccounts[0]?.id ?? "");
    setTxToAccountId(activeAccounts[1]?.id ?? activeAccounts[0]?.id ?? "");
    setTxCategoryId(categoryOptions(kind === "income" ? "income" : "expense")[0]?.id ?? "");
    setFormOpen(true);
    setTab("transactions");
  }

  function openEditTx(tx: Transaction) {
    const rule = tx.recurringRuleId ? state.recurringRules.find((r) => r.id === tx.recurringRuleId) : undefined;
    setEditingTxId(tx.id);
    setEditingRuleId(tx.recurringRuleId ?? null);
    setEditingTxDate(tx.dateAD);
    setTxKind(tx.kind);
    setTxPayee(tx.payee);
    setTxAmount(String(tx.amountMinor / 100));
    setTxAccountId(tx.accountId);
    setTxToAccountId(tx.toAccountId ?? "");
    setTxToAmount(tx.toAmountMinor !== null ? String(tx.toAmountMinor / 100) : "");
    setTxCategoryId(tx.categoryId ?? "");
    setTxDate(tx.dateAD);
    setTxNote(tx.note);
    setTxTags(tx.tags.join(", "));
    setTxCleared(tx.cleared);
    setTxFreq(rule ? rule.frequency : "none");
    setTxInterval(String(rule?.interval ?? 1));
    setTxHasEnd(!!rule?.endAD);
    setTxEndDate(rule?.endAD ?? todayAd());
    setTxError(null);
    setScope("this");
    setFormOpen(true);
    setTab("transactions");
  }

  function submitTx(event: FormEvent) {
    event.preventDefault();
    setTxError(null);
    const amountMinor = parseAmountExpressionToMinor(txAmount);
    if (amountMinor === null) { setTxError(t.invalidAmount); return; }
    if (txKind === "income" && amountMinor <= 0) { setTxError(t.invalidAmount); return; }
    if (txKind !== "transfer" && txPayee.trim() === "") { setTxError(`${t.payee}: ${t.titleRequired}`); return; }
    const tags = txTags.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20);
    const today = todayAd();

    // --- editing a recurring occurrence ---
    if (editingRuleId && editingTxDate && editingTxId) {
      if (scope === "this") {
        setState((prev) => ({
          ...prev,
          transactions: prev.transactions.map((tx) =>
            tx.id === editingTxId
              ? {
                  ...tx, kind: txKind, payee: txPayee.trim(), note: txNote.trim(), tags,
                  amountMinor, accountId: txAccountId,
                  currency: accountById(txAccountId)?.currency ?? tx.currency,
                  categoryId: txKind === "transfer" ? null : txCategoryId || tx.categoryId,
                  cleared: txCleared, recurringRuleId: null, occurrenceKey: null,
                }
              : tx,
          ),
        }));
      } else if (txFreq === "none") {
        setState((prev) => deleteRecurring(prev, editingRuleId, scope, editingTxDate));
      } else {
        const interval = Math.max(1, Number.parseInt(txInterval, 10) || 1);
        setState((prev) =>
          applyRecurringEdit(prev, editingRuleId, scope, editingTxDate, {
            amountMinor, payee: txPayee.trim(), note: txNote.trim(), tags,
            categoryId: txCategoryId, accountId: txAccountId,
            frequency: txFreq as RecurrenceFrequency, interval,
            endAD: txHasEnd ? txEndDate : null,
          }, today),
        );
      }
      setFormOpen(false); resetTxForm();
      return;
    }

    // --- editing a normal transaction ---
    if (editingTxId) {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((tx) =>
          tx.id === editingTxId
            ? {
                ...tx, kind: txKind, payee: txPayee.trim(), note: txNote.trim(), tags,
                amountMinor, dateAD: txDate, cleared: txCleared,
                accountId: txAccountId,
                toAccountId: txKind === "transfer" ? txToAccountId : null,
                toAmountMinor: txKind === "transfer" ? (parseAmountExpressionToMinor(txToAmount) ?? amountMinor) : null,
                currency: accountById(txAccountId)?.currency ?? tx.currency,
                categoryId: txKind === "transfer" ? null : txCategoryId || tx.categoryId,
              }
            : tx,
        ),
      }));
      setFormOpen(false); resetTxForm();
      return;
    }

    // --- creating ---
    if (txKind === "transfer") {
      if (!txAccountId || !txToAccountId || txAccountId === txToAccountId) {
        setTxError(t.fromAccount + " ≠ " + t.toAccount);
        return;
      }
      if (amountMinor <= 0) { setTxError(t.invalidAmount); return; }
      const toMinor = parseAmountExpressionToMinor(txToAmount) ?? amountMinor;
      const tx: Transaction = {
        id: newId(), kind: "transfer", accountId: txAccountId, toAccountId: txToAccountId,
        toAmountMinor: toMinor, amountMinor, currency: accountById(txAccountId)?.currency ?? "NPR",
        categoryId: null, payee: txPayee.trim(), note: txNote.trim(), dateAD: txDate, tags,
        cleared: txCleared, recurringRuleId: null, occurrenceKey: null, createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, transactions: [tx, ...prev.transactions] }));
    } else if (txFreq !== "none") {
      const rule = {
        id: newId(), kind: txKind, accountId: txAccountId, categoryId: txCategoryId,
        payee: txPayee.trim(), note: txNote.trim(), amountMinor,
        currency: accountById(txAccountId)?.currency ?? settings.baseCurrency,
        frequency: txFreq as RecurrenceFrequency,
        interval: Math.max(1, Number.parseInt(txInterval, 10) || 1),
        startAD: txDate, endAD: txHasEnd ? txEndDate : null, tags,
      };
      setState((prev) => materializeRecurring({ ...prev, recurringRules: [...prev.recurringRules, rule] }, today).state);
    } else {
      const tx: Transaction = {
        id: newId(), kind: txKind, accountId: txAccountId, toAccountId: null, toAmountMinor: null,
        amountMinor, currency: accountById(txAccountId)?.currency ?? settings.baseCurrency,
        categoryId: txCategoryId || null, payee: txPayee.trim(), note: txNote.trim(), dateAD: txDate, tags,
        cleared: txCleared, recurringRuleId: null, occurrenceKey: null, createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, transactions: [tx, ...prev.transactions] }));
    }
    setFormOpen(false); resetTxForm();
  }

  function deleteTx(tx: Transaction, delScope: RecurringScope = "this") {
    if (tx.recurringRuleId) {
      setState((prev) => deleteRecurring(prev, tx.recurringRuleId as string, delScope, tx.dateAD));
    } else {
      setState((prev) => ({ ...prev, transactions: prev.transactions.filter((x) => x.id !== tx.id) }));
    }
    setDeleteTarget(null);
    if (editingTxId === tx.id) { setFormOpen(false); resetTxForm(); }
  }

  function downloadFile(content: string, filename: string, type: string) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = filename;
    document.body.appendChild(link); link.click(); link.remove();
    URL.revokeObjectURL(url);
  }

  function handleExportCsv() {
    downloadFile(
      buildCsv(state, filteredTxns),
      `spending-tracker-${todayAd()}.csv`,
      "text/csv;charset=utf-8",
    );
  }

  async function handleImportFile(file: File) {
    try {
      const imported = parseBackup(await file.text());
      const withRecurring = materializeRecurring(imported, todayAd()).state;
      setState(withRecurring);
      setBudgetText(withRecurring.settings.budgetMinor > 0 ? String(withRecurring.settings.budgetMinor / 100) : "");
      setMessage(t.importOk);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Import failed.");
    }
  }

  function handleReset() {
    if (!window.confirm(`${t.resetDataWarning}\n\n${t.confirmDelete}`)) return;
    try { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(LEGACY_STORAGE_KEY); } catch { /* ignore */ }
    const fresh = createDefaultState();
    setState(fresh);
    setBudgetText("");
    setLocked(false);
    setMessage(t.importOk);
  }

  async function handleSetPin() {
    if (!isValidPinFormat(newPin)) { setMessage(t.pinPlaceholder); return; }
    const salt = newPinSalt();
    const hash = await hashPin(newPin, salt);
    updateSettings({ pinSalt: salt, pinHash: hash });
    setNewPin("");
    setMessage("PIN set ✓");
  }

  async function handleUnlock(event: FormEvent) {
    event.preventDefault();
    const s = settings;
    if (s.pinSalt && s.pinHash && (await verifyPin(lockPin, s.pinSalt, s.pinHash))) {
      try { sessionStorage.setItem("st-unlocked", s.pinHash); } catch { /* ignore */ }
      setLocked(false); setLockPin(""); setLockError(null);
    } else {
      setLockError(t.pinIncorrect);
    }
  }

  /* ---------- accounts / categories ---------- */

  function submitAccount(event: FormEvent) {
    event.preventDefault();
    if (accName.trim() === "") return;
    const opening = accOpening.trim() === "" ? 0 : parseAmountExpressionToMinor(accOpening);
    if (opening === null) { setMessage(t.invalidAmount); return; }
    if (accEditingId) {
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) => (a.id === accEditingId ? { ...a, name: accName.trim(), kind: accKind, currency: accCurrency, openingMinor: opening ?? 0, color: accColor } : a)),
      }));
    } else {
      const account: Account = {
        id: newId(), name: accName.trim(), kind: accKind, currency: accCurrency,
        openingMinor: opening ?? 0, color: accColor, archived: false, createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, accounts: [...prev.accounts, account] }));
    }
    setAccEditingId(null); setAccName(""); setAccOpening("");
  }

  function deleteAccount(id: string) {
    if (!window.confirm(`${t.confirmDelete} (${accountById(id)?.name})`)) return;
    setState((prev) => {
      const remaining = prev.accounts.filter((a) => a.id !== id);
      const fallback = remaining.find((a) => !a.archived) ?? remaining[0];
      if (!fallback) return prev;
      return {
        ...prev,
        accounts: remaining,
        transactions: prev.transactions.flatMap((tx) => {
          if (tx.kind === "transfer" && (tx.accountId === id || tx.toAccountId === id)) return [];
          if (tx.accountId === id) return [{ ...tx, accountId: fallback.id, currency: fallback.currency }];
          return [tx];
        }),
        recurringRules: prev.recurringRules
          .filter((r) => r.accountId !== id)
          .map((r) => ({ ...r, currency: r.currency })),
      };
    });
  }

  function submitCategory(event: FormEvent) {
    event.preventDefault();
    if (catName.trim() === "") return;
    let monthly = 0;
    if (catBudget.trim() !== "") {
      const parsed = parseAmountExpressionToMinor(catBudget);
      if (parsed === null || parsed <= 0) { setMessage(t.invalidAmount); return; }
      monthly = parsed;
    }
    const parentId = catParentId && catParentId !== catEditingId ? catParentId : null;
    if (catEditingId) {
      setState((prev) => ({
        ...prev,
        categories: prev.categories.map((c) => (c.id === catEditingId ? { ...c, name: catName.trim(), icon: catIcon, color: catColor, parentId, monthlyBudgetMinor: monthly } : c)),
      }));
    } else {
      const category: Category = {
        id: newId(), name: catName.trim(), kind: catKind, icon: catIcon, color: catColor,
        parentId, monthlyBudgetMinor: monthly, archived: false,
      };
      setState((prev) => ({ ...prev, categories: [...prev.categories, category] }));
    }
    setCatEditingId(null); setCatName(""); setCatBudget(""); setCatParentId("");
  }

  function deleteCategory(id: string) {
    if (!window.confirm(`${t.confirmDelete} (${categoryById(id)?.name})`)) return;
    setState((prev) => {
      const cat = prev.categories.find((c) => c.id === id);
      if (!cat) return prev;
      let categories = prev.categories.filter((c) => c.id !== id);
      let fallbackId = categories.find((c) => c.kind === cat.kind && c.name.toLowerCase().includes("other"))?.id;
      if (!fallbackId) {
        fallbackId = `cat-other-${cat.kind}-${Date.now().toString(36)}`;
        categories = [...categories, { id: fallbackId, name: cat.kind === "income" ? "Other Income" : "Other Expense", kind: cat.kind, icon: "tag", color: "#64748b", parentId: null, monthlyBudgetMinor: 0, archived: false }];
      }
      const fb = fallbackId;
      return {
        ...prev,
        categories: categories.map((c) => (c.parentId === id ? { ...c, parentId: null } : c)),
        transactions: prev.transactions.map((tx) => (tx.categoryId === id ? { ...tx, categoryId: fb } : tx)),
        recurringRules: prev.recurringRules.map((r) => (r.categoryId === id ? { ...r, categoryId: fb } : r)),
      };
    });
  }

  /* ---------- lock screen ---------- */

  if (locked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4 dark:bg-slate-950">
        <form onSubmit={handleUnlock} className={cn(sectionClass, "w-full max-w-xs text-center")}>
          <Lock className="mx-auto mb-2 h-8 w-8 text-emerald-600" aria-hidden />
          <h1 className="mb-3 text-base font-semibold">{t.pinTitle}</h1>
          <input
            type="password" inputMode="numeric" autoFocus
            className={inputClass} value={lockPin} placeholder={t.pinPlaceholder}
            onChange={(e) => setLockPin(e.target.value.replace(/[^\d]/g, "").slice(0, 6))}
          />
          {lockError && <p role="alert" className="mt-2 text-sm text-rose-600 dark:text-rose-400">{lockError}</p>}
          <button type="submit" className={cn(primaryButtonClass, "mt-3 w-full justify-center")}>{t.unlock}</button>
        </form>
      </div>
    );
  }

  const periodTypeLabels: Record<PeriodType, string> = {
    daily: t.periodDaily, weekly: t.periodWeekly, biweekly: t.periodBiweekly, monthly: t.periodMonthly, yearly: t.periodYearly,
  };
  const tabs: { id: Tab; label: string }[] = [
    { id: "summary", label: t.tabSummary },
    { id: "transactions", label: t.tabTransactions },
    { id: "reports", label: t.tabReports },
    { id: "accounts", label: t.tabAccounts },
    { id: "categories", label: t.tabCategories },
    { id: "goals", label: t.tabGoals },
    { id: "settings", label: t.tabSettings },
  ];
  const topCats = categoryTotals(state, periodTxns, "expense").slice(0, 5);
  const budgetPercent = budget.enabled && budget.limitMinor > 0 ? Math.min(100, Math.round((budget.expenseMinor / budget.limitMinor) * 100)) : 0;

  function toggleListFilter<K extends "kinds" | "accountIds" | "categoryIds" | "tags">(key: K, value: string) {
    setFilters((prev) => {
      const list = prev[key] as string[];
      const next = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
      return { ...prev, [key]: next };
    });
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="bg-emerald-700 text-white print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15"><Wallet className="h-6 w-6" aria-hidden /></span>
            <div>
              <h1 className="text-lg font-bold leading-tight sm:text-xl">{t.appTitle}</h1>
              <p className="text-xs text-emerald-100 sm:text-sm">{t.tagline}</p>
            </div>
          </div>
          <div className="ms-auto flex flex-wrap gap-2">
            <Segmented ariaLabel={t.langLabel} value={langState} options={[{ value: "en", label: "EN" }, { value: "ne", label: "ने" }]} onChange={setLangState} />
            <Segmented ariaLabel={t.calendarLabel} value={calendar} options={[{ value: "AD", label: "AD" }, { value: "BS", label: "BS" }]} onChange={handleCalendarChange} />
          </div>
        </div>
        <nav aria-label={t.appTitle} className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-3 sm:px-6">
          {tabs.map((item) => (
            <button key={item.id} type="button" aria-pressed={tab === item.id} onClick={() => setTab(item.id)}
              className={cn("whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                tab === item.id ? "bg-white text-emerald-800" : "text-emerald-50 hover:bg-white/15")}>
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl space-y-4 px-4 py-4 sm:px-6 sm:py-6">
        {message && (
          <p role="status" className="rounded-lg bg-emerald-100 px-4 py-2 text-sm text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200">{message}</p>
        )}

        {/* Quick-add bar */}
        <div className="flex flex-wrap gap-2 print:hidden">
          <button type="button" className={primaryButtonClass} onClick={() => openNewTx("expense")}><TrendingDown className="h-4 w-4" aria-hidden />{t.quickExpense}</button>
          <button type="button" className={cn(primaryButtonClass, "bg-teal-600 hover:bg-teal-700")} onClick={() => openNewTx("income")}><TrendingUp className="h-4 w-4" aria-hidden />{t.quickIncome}</button>
          <button type="button" className={ghostButtonClass} onClick={() => openNewTx("transfer")}><ArrowLeftRight className="h-4 w-4" aria-hidden />{t.quickTransfer}</button>
          <span className="hidden items-center gap-1.5 sm:flex">
            {EXPENSE_PRESETS.map((preset) => (
              <button key={preset.en} type="button"
                className="rounded-full border border-emerald-600/40 px-3 py-1 text-sm text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-900/30"
                onClick={() => {
                  const cat = state.categories.find((c) => c.kind === "expense" && c.name === preset.categoryName);
                  openNewTx("expense");
                  setTxPayee(langState === "ne" ? preset.ne : preset.en);
                  setTxAmount(preset.amount);
                  if (cat) setTxCategoryId(cat.id);
                }}>
                {langState === "ne" ? preset.ne : preset.en} · रू {preset.amount}
              </button>
            ))}
          </span>
        </div>

        {tab === "summary" && (
          <>
            <section className={sectionClass}>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" aria-label={t.previous} className="rounded-lg border border-slate-300 p-2 dark:border-slate-700" onClick={() => setPeriodAnchor(shiftPeriod(period.startAD, -1, settings).startAD)}><ChevronLeft className="h-4 w-4" aria-hidden /></button>
                <div className="min-w-0 flex-1 text-center">
                  <p className="text-base font-semibold">{periodHeading(period, settings.periodType, calendar, langState)}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{settings.periodType === "daily" ? periodTypeLabels[settings.periodType] : `${periodTypeLabels[settings.periodType]} · ${displayDate(period.startAD)} → ${displayDate(period.endAD)}`}</p>
                </div>
                <button type="button" aria-label={t.next} className="rounded-lg border border-slate-300 p-2 dark:border-slate-700" onClick={() => setPeriodAnchor(shiftPeriod(period.startAD, 1, settings).startAD)}><ChevronRight className="h-4 w-4" aria-hidden /></button>
                <button type="button" className={ghostButtonClass} onClick={() => setPeriodAnchor(todayAd())}>{t.today}</button>
                <select aria-label={t.thisMonth} className={cn(inputClass, "w-auto")} value={settings.periodType}
                  onChange={(e) => updateSettings({ periodType: e.target.value as PeriodType })}>
                  {(Object.keys(periodTypeLabels) as PeriodType[]).map((pt) => <option key={pt} value={pt}>{periodTypeLabels[pt]}</option>)}
                </select>
              </div>
            </section>

            <section aria-label={t.thisMonth} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className={cn(sectionClass, "flex items-center gap-3")}>
                <TrendingUp className="h-8 w-8 text-emerald-600" aria-hidden />
                <div><p className="text-xs text-slate-500 dark:text-slate-400">{t.income}</p><p className="text-lg font-bold">{fmt(totals.incomeMinor)}</p></div>
              </div>
              <div className={cn(sectionClass, "flex items-center gap-3")}>
                <TrendingDown className="h-8 w-8 text-rose-600" aria-hidden />
                <div><p className="text-xs text-slate-500 dark:text-slate-400">{t.expense}</p><p className="text-lg font-bold">{fmt(totals.expenseMinor)}</p></div>
              </div>
              <div className={cn(sectionClass, "flex items-center gap-3")}>
                <PiggyBank className="h-8 w-8 text-sky-600" aria-hidden />
                <div><p className="text-xs text-slate-500 dark:text-slate-400">{t.balance}</p><p className={cn("text-lg font-bold", totals.balanceMinor < 0 && "text-rose-600")}>{fmt(totals.balanceMinor)}</p></div>
              </div>
              <div className={cn(sectionClass, "flex items-center gap-3")}>
                <Wallet className="h-8 w-8 text-emerald-600" aria-hidden />
                <div><p className="text-xs text-slate-500 dark:text-slate-400">{t.netWorth}</p><p className="text-lg font-bold">{fmt(netWorth.totalMinor)}</p></div>
              </div>
            </section>

            {budget.enabled ? (
              <section className={sectionClass} aria-label={t.budgetMode}>
                <div className="mb-1 flex flex-wrap justify-between gap-2 text-sm">
                  <span className="font-medium">{t.budgetMode}: {fmt(budget.limitMinor)}</span>
                  <span className={budget.remainingMinor < 0 ? "font-semibold text-rose-600" : "text-slate-600 dark:text-slate-300"}>
                    {budget.remainingMinor >= 0 ? `${fmt(budget.remainingMinor)} ${t.leftToSpend}` : `${fmt(-budget.remainingMinor)} ${t.overspentBy}`}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800" role="progressbar" aria-valuenow={budgetPercent} aria-valuemin={0} aria-valuemax={100} aria-label={t.budgetMode}>
                  <div className={cn("h-full rounded-full transition-all", budgetPercent >= 100 ? "bg-rose-600" : budgetPercent >= 80 ? "bg-amber-500" : "bg-emerald-600")} style={{ width: `${budgetPercent}%` }} />
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {fmt(budget.expenseMinor)} / {fmt(budget.limitMinor)} — {budgetPercent}% {t.spentOfBudget}
                  {budget.carryInMinor > 0 && ` · +${fmt(budget.carryInMinor)} ${t.carryOver.toLowerCase()}`}
                </p>
              </section>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.noBudget}</p>
            )}

            <div className="grid gap-4 lg:grid-cols-2">
              <section className={sectionClass} aria-label={t.topSpending}>
                <h2 className="mb-3 text-base font-semibold">{t.topSpending}</h2>
                {topCats.length === 0 ? <p className="text-sm text-slate-500 dark:text-slate-400">{t.noSpending}</p> : (
                  <ul className="space-y-2">
                    {topCats.map((row) => (
                      <li key={row.category.id} className="flex items-center gap-2 text-sm">
                        <CategoryIcon icon={row.category.icon} color={row.category.color} />
                        <span className="min-w-0 flex-1 truncate">{row.category.name}</span>
                        <span className="font-semibold">{fmt(row.totalMinor)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {catBudgetRows.filter((r) => r.percent >= 80).length > 0 && (
                  <ul className="mt-3 space-y-1 border-t border-slate-200 pt-3 dark:border-slate-800">
                    {catBudgetRows.filter((r) => r.percent >= 80).map((r) => (
                      <li key={r.category.id} className="text-xs text-amber-700 dark:text-amber-400">
                        ⚠ {r.category.name}: {fmt(r.spentMinor)} / {fmt(r.budgetMinor)} ({r.percent}%)
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className={sectionClass} aria-label={t.tabAccounts}>
                <h2 className="mb-3 text-base font-semibold">{t.tabAccounts}</h2>
                <ul className="space-y-2">
                  {state.accounts.filter((a) => !a.archived).map((a) => (
                    <li key={a.id} className="flex items-center gap-2 text-sm">
                      <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: a.color }} aria-hidden />
                      <span className="min-w-0 flex-1 truncate">{a.name} <span className="text-slate-400">· {a.currency}</span></span>
                      <span className="font-semibold">{fmt(balances.get(a.id) ?? 0, a.currency)}</span>
                    </li>
                  ))}
                </ul>
                {upcoming.length > 0 && (
                  <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800">
                    <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><Repeat className="h-4 w-4 text-emerald-600" aria-hidden />{t.upcoming}</h3>
                    <ul className="space-y-1 text-sm">
                      {upcoming.map((u) => (
                        <li key={`${u.rule.id}-${u.dateAD}`} className="flex justify-between gap-2">
                          <span className="truncate">{u.rule.payee || categoryName(state, u.rule.categoryId)} · {displayDate(u.dateAD)}</span>
                          <span className="font-medium">{fmt(u.rule.amountMinor, u.rule.currency)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            </div>
          </>
        )}

        {tab === "transactions" && (
          <>
            {formOpen && (
              <section className={cn(sectionClass, "print:hidden")} aria-label={editingTxId ? t.editTransaction : t.addTransaction}>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-base font-semibold">{editingTxId ? t.editTransaction : t.addTransaction}</h2>
                  <button type="button" className="text-sm text-slate-500 hover:text-slate-800 dark:hover:text-slate-200" onClick={() => { setFormOpen(false); resetTxForm(); }}>{t.cancel}</button>
                </div>
                <form onSubmit={submitTx} className="space-y-3">
                  <Segmented ariaLabel={`${t.expense} / ${t.income} / ${t.transfer}`} value={txKind}
                    options={[{ value: "expense", label: t.expense }, { value: "income", label: t.income }, { value: "transfer", label: t.transfer }]}
                    onChange={(value) => { setTxKind(value); if (value !== "transfer" && !categoryOptions(value === "income" ? "income" : "expense").some((c) => c.id === txCategoryId)) setTxCategoryId(categoryOptions(value === "income" ? "income" : "expense")[0]?.id ?? ""); }} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label={t.payee} htmlFor="tx-payee">
                      <input id="tx-payee" className={inputClass} value={txPayee} onChange={(e) => setTxPayee(e.target.value)} placeholder={langState === "ne" ? "जस्तै: तरकारी पसल" : "e.g. Grocery store"} />
                    </Field>
                    <Field label={t.amount} htmlFor="tx-amount">
                      <input id="tx-amount" className={inputClass} inputMode="decimal" value={txAmount} onChange={(e) => setTxAmount(e.target.value)} placeholder="0.00" />
                      <p className="mt-1 text-[11px] text-slate-400">{t.amountHint}</p>
                    </Field>
                    {txKind === "transfer" ? (
                      <>
                        <Field label={t.fromAccount} htmlFor="tx-from">
                          <select id="tx-from" className={inputClass} value={txAccountId} onChange={(e) => setTxAccountId(e.target.value)}>
                            {activeAccounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
                          </select>
                        </Field>
                        <Field label={t.toAccount} htmlFor="tx-to">
                          <select id="tx-to" className={inputClass} value={txToAccountId} onChange={(e) => setTxToAccountId(e.target.value)}>
                            {activeAccounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
                          </select>
                        </Field>
                        <Field label={t.destinationAmount} htmlFor="tx-to-amount">
                          <input id="tx-to-amount" className={inputClass} inputMode="decimal" value={txToAmount} onChange={(e) => setTxToAmount(e.target.value)} placeholder={t.amount} />
                        </Field>
                      </>
                    ) : (
                      <>
                        <Field label={t.account} htmlFor="tx-account">
                          <select id="tx-account" className={inputClass} value={txAccountId} onChange={(e) => setTxAccountId(e.target.value)}>
                            {activeAccounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
                          </select>
                        </Field>
                        <Field label={t.category} htmlFor="tx-category">
                          <select id="tx-category" className={inputClass} value={txCategoryId} onChange={(e) => setTxCategoryId(e.target.value)}>
                            {categoryOptions(txKind === "income" ? "income" : "expense").map((c) => (
                              <option key={c.id} value={c.id}>{c.parentId ? "— " : ""}{c.name}</option>
                            ))}
                          </select>
                        </Field>
                      </>
                    )}
                    <Field label={t.date} htmlFor="tx-date">
                      <DatePicker id="tx-date" label={t.date} value={txDate} onChange={setTxDate} calendar={calendar} lang={langState} />
                    </Field>
                    <Field label={t.note} htmlFor="tx-note">
                      <input id="tx-note" className={inputClass} value={txNote} onChange={(e) => setTxNote(e.target.value)} />
                    </Field>
                    <Field label={t.tags} htmlFor="tx-tags">
                      <input id="tx-tags" className={inputClass} value={txTags} onChange={(e) => setTxTags(e.target.value)} placeholder="food, monthly" />
                    </Field>
                  </div>

                  {txKind !== "transfer" && (
                    <div className="grid items-end gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60 sm:grid-cols-4">
                      <Field label={t.repeatFrequency} htmlFor="tx-freq">
                        <select id="tx-freq" className={inputClass} value={txFreq} onChange={(e) => setTxFreq(e.target.value as FreqChoice)}>
                          <option value="none">{t.none}</option>
                          <option value="daily">{t.periodDaily}</option>
                          <option value="weekly">{t.periodWeekly}</option>
                          <option value="biweekly">{t.periodBiweekly}</option>
                          <option value="monthly">{t.periodMonthly}</option>
                          <option value="yearly">{t.periodYearly}</option>
                        </select>
                      </Field>
                      <Field label={t.every} htmlFor="tx-interval">
                        <input id="tx-interval" type="number" min={1} max={365} className={inputClass} value={txInterval} onChange={(e) => setTxInterval(e.target.value)} />
                      </Field>
                      <label className="flex items-center gap-2 pb-2 text-sm">
                        <input type="checkbox" checked={txHasEnd} onChange={(e) => setTxHasEnd(e.target.checked)} /> {t.repeatEnds}
                      </label>
                      {txHasEnd && (
                        <Field label={t.repeatEnds}>
                          <DatePicker label={t.repeatEnds} value={txEndDate} onChange={setTxEndDate} calendar={calendar} lang={langState} />
                        </Field>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={txCleared} onChange={(e) => setTxCleared(e.target.checked)} /> {t.cleared}
                    </label>
                    {editingRuleId && (
                      <label className="flex items-center gap-2 text-sm">
                        {t.applyTo}
                        <select aria-label={t.applyTo} className={cn(inputClass, "w-auto")} value={scope} onChange={(e) => setScope(e.target.value as RecurringScope)}>
                          <option value="this">{t.thisOccurrence}</option>
                          <option value="future">{t.futureOccurrences}</option>
                          <option value="series">{t.wholeSeries}</option>
                        </select>
                      </label>
                    )}
                  </div>
                  {txError && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{txError}</p>}
                  <div className="flex flex-wrap gap-2">
                    <button type="submit" className={primaryButtonClass}>{editingTxId ? t.save : t.addTransaction}</button>
                    {editingTxId && (
                      <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-900/30"
                        onClick={() => { const tx = state.transactions.find((x) => x.id === editingTxId); if (tx) deleteTx(tx, editingRuleId ? scope : "this"); }}>
                        <Trash2 className="h-4 w-4" aria-hidden />{t.deleteTransaction}
                      </button>
                    )}
                  </div>
                </form>
              </section>
            )}

            <section className={sectionClass} aria-label={t.transactions}>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <h2 className="flex-1 text-base font-semibold">{t.transactions} ({filteredTxns.length})</h2>
                <span className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" aria-hidden />
                  <input aria-label={t.searchPlaceholder} className={cn(inputClass, "w-56 ps-8")} value={filters.text} placeholder={t.searchPlaceholder}
                    onChange={(e) => setFilters((p) => ({ ...p, text: e.target.value }))} />
                </span>
                <select aria-label={t.sortBy} className={cn(inputClass, "w-auto")} value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)}>
                  <option value="date-desc">Date ↓</option><option value="date-asc">Date ↑</option>
                  <option value="amount-desc">Amount ↓</option><option value="amount-asc">Amount ↑</option>
                  <option value="name-asc">Name A–Z</option><option value="name-desc">Name Z–A</option>
                </select>
                <button type="button" className={ghostButtonClass} onClick={handleExportCsv}><Download className="h-4 w-4" aria-hidden />{t.exportCsv}</button>
              </div>

              <details className="mb-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                <summary className="cursor-pointer text-sm font-medium">{t.filters}</summary>
                <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <p className="mb-1 text-xs font-medium text-slate-500 dark:text-slate-400">{t.anyType}</p>
                    {(["expense", "income", "transfer"] as TxKind[]).map((k) => (
                      <label key={k} className="mb-1 flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={filters.kinds.includes(k)} onChange={() => toggleListFilter("kinds", k)} />
                        {k === "expense" ? t.expense : k === "income" ? t.income : t.transfer}
                      </label>
                    ))}
                    <label className="mt-2 flex items-center gap-2 text-sm">
                      {t.cleared}
                      <select aria-label={t.cleared} className={cn(inputClass, "w-auto py-1")} value={filters.clearedOnly === null ? "any" : filters.clearedOnly ? "yes" : "no"}
                        onChange={(e) => setFilters((p) => ({ ...p, clearedOnly: e.target.value === "any" ? null : e.target.value === "yes" }))}>
                        <option value="any">—</option><option value="yes">✓ {t.cleared}</option><option value="no">✗ {t.cleared}</option>
                      </select>
                    </label>
                  </div>
                  <div>
                    <p className="mb-1 text-xs font-medium text-slate-500 dark:text-slate-400">{t.tabAccounts}</p>
                    <div className="max-h-36 overflow-y-auto">
                      {state.accounts.map((a) => (
                        <label key={a.id} className="mb-1 flex items-center gap-2 text-sm">
                          <input type="checkbox" checked={filters.accountIds.includes(a.id)} onChange={() => toggleListFilter("accountIds", a.id)} />{a.name}
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="mb-1 text-xs font-medium text-slate-500 dark:text-slate-400">{t.tabCategories}</p>
                    <div className="max-h-36 overflow-y-auto">
                      {state.categories.filter((c) => !c.archived).map((c) => (
                        <label key={c.id} className="mb-1 flex items-center gap-2 text-sm">
                          <input type="checkbox" checked={filters.categoryIds.includes(c.id)} onChange={() => toggleListFilter("categoryIds", c.id)} />
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} aria-hidden />{c.parentId ? "— " : ""}{c.name}
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="mb-1 text-xs font-medium text-slate-500 dark:text-slate-400">{t.dateRange}</p>
                    <DatePicker label={t.dateRange} value={filters.fromAD ?? todayAd()} calendar={calendar} lang={langState}
                      onChange={(iso) => setFilters((p) => ({ ...p, fromAD: iso }))} />
                    <p className="my-1 text-center text-xs text-slate-400">{t.to}</p>
                    <DatePicker label={t.dateRange} value={filters.toAD ?? todayAd()} calendar={calendar} lang={langState}
                      onChange={(iso) => setFilters((p) => ({ ...p, toAD: iso }))} />
                    {(filters.fromAD || filters.toAD) && (
                      <button type="button" className="mt-1 text-xs text-rose-600" onClick={() => setFilters((p) => ({ ...p, fromAD: null, toAD: null }))}>{t.delete} ✕</button>
                    )}
                    {tagsAll.length > 0 && (
                      <div className="mt-3">
                        <p className="mb-1 text-xs font-medium text-slate-500 dark:text-slate-400">{t.tags}</p>
                        {tagsAll.map((tag) => (
                          <label key={tag} className="mb-1 flex items-center gap-2 text-sm">
                            <input type="checkbox" checked={filters.tags.includes(tag)} onChange={() => toggleListFilter("tags", tag)} />#{tag}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <button type="button" className="mt-2 text-xs font-medium text-emerald-700 dark:text-emerald-300" onClick={() => setFilters({ ...EMPTY_FILTERS })}>{t.cancel}: {t.filters} ✕</button>
              </details>

              {deleteTarget && (
                <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm dark:border-rose-800 dark:bg-rose-900/20" role="alertdialog" aria-label={t.deleteTransaction}>
                  <span className="flex-1">{t.deleteTransaction}: <strong>{deleteTarget.payee || categoryName(state, deleteTarget.categoryId)}</strong> ({displayDate(deleteTarget.dateAD)})</span>
                  <select aria-label={t.applyTo} className={cn(inputClass, "w-auto")} value={deleteScope} onChange={(e) => setDeleteScope(e.target.value as RecurringScope)}>
                    <option value="this">{t.thisOccurrence}</option><option value="future">{t.futureOccurrences}</option><option value="series">{t.wholeSeries}</option>
                  </select>
                  <button type="button" className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white" onClick={() => deleteTx(deleteTarget, deleteScope)}>{t.delete}</button>
                  <button type="button" className={ghostButtonClass} onClick={() => setDeleteTarget(null)}>{t.cancel}</button>
                </div>
              )}

              {filteredTxns.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">{state.transactions.length === 0 ? t.noTransactions : t.noResults}</p>
              ) : (
                <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredTxns.map((tx) => {
                    const cat = categoryById(tx.categoryId);
                    const isTransfer = tx.kind === "transfer";
                    const signedPrefix = tx.kind === "income" ? "+" : tx.kind === "transfer" ? "" : tx.amountMinor < 0 ? "+" : "−";
                    return (
                      <li key={tx.id} className="flex items-center gap-3 py-2.5">
                        {isTransfer ? (
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-500 text-white" aria-hidden><ArrowLeftRight className="h-4 w-4" /></span>
                        ) : cat ? (
                          <CategoryIcon icon={cat.icon} color={cat.color} />
                        ) : (
                          <CategoryIcon icon="tag" color="#94a3b8" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {tx.payee || categoryName(state, tx.categoryId)}
                            {tx.recurringRuleId && <Repeat className="ms-1 inline h-3.5 w-3.5 text-slate-400" aria-label={t.recurring} />}
                            {tx.note && <span className="font-normal text-slate-500 dark:text-slate-400"> · {tx.note}</span>}
                          </p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {isTransfer ? `${accountById(tx.accountId)?.name ?? ""} → ${accountById(tx.toAccountId ?? "")?.name ?? ""}` : categoryName(state, tx.categoryId)}
                            {" · "}{displayDate(tx.dateAD)} · {accountById(tx.accountId)?.name ?? ""}
                            {tx.tags.length > 0 && ` · #${tx.tags.join(" #")}`}
                          </p>
                        </div>
                        <label className="flex items-center" title={t.cleared}>
                          <input type="checkbox" checked={tx.cleared} aria-label={t.cleared}
                            onChange={(e) => setState((prev) => ({ ...prev, transactions: prev.transactions.map((x) => (x.id === tx.id ? { ...x, cleared: e.target.checked } : x)) }))} />
                        </label>
                        <span className={cn("whitespace-nowrap text-sm font-semibold", tx.kind === "income" && "text-emerald-700 dark:text-emerald-400", tx.kind === "expense" && tx.amountMinor < 0 && "text-emerald-700 dark:text-emerald-400")}>
                          {signedPrefix}{fmt(Math.abs(tx.amountMinor), tx.currency)}
                        </span>
                        <button type="button" aria-label={t.edit} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-emerald-700 dark:hover:bg-slate-800" onClick={() => openEditTx(tx)}><Pencil className="h-4 w-4" aria-hidden /></button>
                        <button type="button" aria-label={t.delete} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800"
                          onClick={() => (tx.recurringRuleId ? (setDeleteTarget(tx), setDeleteScope("this")) : deleteTx(tx))}>
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </>
        )}

        {tab === "reports" && (
          <>
            <section className={sectionClass}>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <h2 className="flex items-center gap-2 text-base font-semibold">{t.reports}</h2>
                <Segmented ariaLabel={t.byCategory} value={reportKind}
                  options={[{ value: "expense", label: t.expense }, { value: "income", label: t.income }]} onChange={setReportKind} />
                <span className="ms-auto flex gap-2">
                  <button type="button" className={ghostButtonClass} onClick={() => window.print()}><Printer className="h-4 w-4" aria-hidden />{t.exportPdf}</button>
                </span>
              </div>
              <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">{displayDate(period.startAD)} → {displayDate(period.endAD)} · {t.baseCurrency}: {settings.baseCurrency}</p>
              <DonutChart segments={reportSegments} format={(n) => fmt(n)} centerLabel={reportKind === "expense" ? t.expense : t.income} />
              {totals.unconvertedCount > 0 && (
                <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">⚠ {totals.unconvertedCount} transaction(s) excluded — missing FX rate in Settings.</p>
              )}
            </section>
            <section className={sectionClass} aria-label={t.cashflow}>
              <h2 className="mb-3 text-base font-semibold">{t.cashflow} (12 × {periodTypeLabels[settings.periodType]})</h2>
              <CashflowChart
                points={cashflow.map((p) => ({ label: miniPeriodLabel(p, calendar, langState), incomeMinor: p.incomeMinor, expenseMinor: p.expenseMinor }))}
                format={(n) => fmt(n)} incomeLabel={t.income} expenseLabel={t.expense} />
            </section>
            <section className={sectionClass} aria-label={t.balanceHistory}>
              <h2 className="mb-3 text-base font-semibold">{t.balanceHistory}</h2>
              <BalanceLineChart points={balancePoints} format={(n) => fmt(n)} />
            </section>
            {catBudgetRows.length > 0 && (
              <section className={sectionClass} aria-label={t.budgetMode}>
                <h2 className="mb-3 text-base font-semibold">{t.budgetMode} · {t.tabCategories}</h2>
                <ul className="space-y-3">
                  {catBudgetRows.map((row) => (
                    <li key={row.category.id}>
                      <div className="mb-1 flex justify-between text-sm">
                        <span>{row.category.name}</span>
                        <span className="font-medium">{fmt(row.spentMinor)} / {fmt(row.budgetMinor)} ({row.percent}%)</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div className={cn("h-full rounded-full", row.percent >= 100 ? "bg-rose-600" : row.percent >= 80 ? "bg-amber-500" : "bg-emerald-600")} style={{ width: `${Math.min(100, row.percent)}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[11px] text-slate-400">({t.monthlyBudget}: {t.percent})</p>
              </section>
            )}
          </>
        )}

        {tab === "accounts" && (
          <>
            <section className={sectionClass} aria-label={t.tabAccounts}>
              <h2 className="mb-3 text-base font-semibold">{t.tabAccounts} · {t.netWorth}: {fmt(netWorth.totalMinor)}</h2>
              {state.accounts.length === 0 ? <p className="text-sm text-slate-500 dark:text-slate-400">{t.noAccounts}</p> : (
                <ul className="space-y-2">
                  {state.accounts.map((a) => (
                    <li key={a.id} className={cn("flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800", a.archived && "opacity-60")}>
                      <span className="h-4 w-4 shrink-0 rounded-full" style={{ backgroundColor: a.color }} aria-hidden />
                      <div className="min-w-40 flex-1">
                        <p className="text-sm font-semibold">{a.name}{a.archived && <span className="ms-1 text-xs text-slate-400">({t.archive})</span>}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{a.kind} · {a.currency} · {t.openingBalance}: {fmt(a.openingMinor, a.currency)}</p>
                      </div>
                      <span className="text-base font-bold">{fmt(balances.get(a.id) ?? 0, a.currency)}</span>
                      <button type="button" className={ghostButtonClass} onClick={() => { setAccEditingId(a.id); setAccName(a.name); setAccKind(a.kind); setAccCurrency(a.currency); setAccOpening(String(a.openingMinor / 100)); setAccColor(a.color); }}>{t.edit}</button>
                      <button type="button" className={ghostButtonClass}
                        onClick={() => setState((prev) => ({ ...prev, accounts: prev.accounts.map((x) => (x.id === a.id ? { ...x, archived: !x.archived } : x)) }))}>
                        {a.archived ? t.unarchive : t.archive}
                      </button>
                      <button type="button" aria-label={t.delete} disabled={state.accounts.length <= 1} className="rounded-lg p-2 text-slate-400 hover:text-rose-600 disabled:opacity-30" onClick={() => deleteAccount(a.id)}><Trash2 className="h-4 w-4" aria-hidden /></button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className={cn(sectionClass, "print:hidden")} aria-label={t.addAccount}>
              <h2 className="mb-3 text-base font-semibold">{accEditingId ? t.edit : t.addAccount}</h2>
              <form onSubmit={submitAccount} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <Field label={t.accountName} htmlFor="acc-name"><input id="acc-name" className={inputClass} value={accName} onChange={(e) => setAccName(e.target.value)} /></Field>
                <Field label={t.accountType} htmlFor="acc-kind">
                  <select id="acc-kind" className={inputClass} value={accKind} onChange={(e) => setAccKind(e.target.value as AccountKind)}>
                    {["cash", "bank", "card", "wallet", "savings", "investment", "other"].map((k) => <option key={k} value={k}>{k}</option>)}
                  </select>
                </Field>
                <Field label={t.currency} htmlFor="acc-currency">
                  <select id="acc-currency" className={inputClass} value={accCurrency} onChange={(e) => setAccCurrency(e.target.value)}>
                    {SUPPORTED_CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </Field>
                <Field label={t.openingBalance} htmlFor="acc-opening"><input id="acc-opening" className={inputClass} inputMode="decimal" value={accOpening} onChange={(e) => setAccOpening(e.target.value)} placeholder="0" /></Field>
                <Field label={t.color} htmlFor="acc-color"><input id="acc-color" type="color" className={cn(inputClass, "h-10 p-1")} value={accColor} onChange={(e) => setAccColor(e.target.value)} /></Field>
                <div className="flex gap-2">
                  <button type="submit" className={primaryButtonClass}>{accEditingId ? t.save : t.addAccount}</button>
                  {accEditingId && <button type="button" className={ghostButtonClass} onClick={() => { setAccEditingId(null); setAccName(""); setAccOpening(""); }}>{t.cancel}</button>}
                </div>
              </form>
            </section>
          </>
        )}

        {tab === "categories" && (
          <>
            <section className={sectionClass} aria-label={t.tabCategories}>
              {(["expense", "income"] as const).map((kind) => (
                <div key={kind} className="mb-4 last:mb-0">
                  <h2 className="mb-2 text-base font-semibold">{kind === "expense" ? t.expense : t.income}</h2>
                  {state.categories.filter((c) => c.kind === kind).length === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400">{t.noCategories}</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {state.categories.filter((c) => c.kind === kind && !c.parentId).map((c) => (
                        <CategoryRow key={c.id} category={c} depth={0} />
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </section>
            <section className={cn(sectionClass, "print:hidden")} aria-label={t.addCategory}>
              <h2 className="mb-3 text-base font-semibold">{catEditingId ? t.edit : t.addCategory}</h2>
              <form onSubmit={submitCategory} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Field label={t.categoryName} htmlFor="cat-name"><input id="cat-name" className={inputClass} value={catName} onChange={(e) => setCatName(e.target.value)} /></Field>
                <Field label={t.category} htmlFor="cat-kind">
                  <select id="cat-kind" className={inputClass} value={catKind} disabled={!!catEditingId} onChange={(e) => setCatKind(e.target.value as "expense" | "income")}>
                    <option value="expense">{t.expense}</option><option value="income">{t.income}</option>
                  </select>
                </Field>
                <Field label={t.icon} htmlFor="cat-icon">
                  <span className="flex items-center gap-2">
                    <CategoryIcon icon={catIcon} color={catColor} />
                    <select id="cat-icon" className={inputClass} value={catIcon} onChange={(e) => setCatIcon(e.target.value)}>
                      {Object.keys(CATEGORY_ICONS).map((k) => <option key={k} value={k}>{k}</option>)}
                    </select>
                  </span>
                </Field>
                <Field label={t.color} htmlFor="cat-color"><input id="cat-color" type="color" className={cn(inputClass, "h-10 p-1")} value={catColor} onChange={(e) => setCatColor(e.target.value)} /></Field>
                <Field label={t.parentCategory} htmlFor="cat-parent">
                  <select id="cat-parent" className={inputClass} value={catParentId} onChange={(e) => setCatParentId(e.target.value)}>
                    <option value="">{t.none}</option>
                    {state.categories.filter((c) => c.kind === catKind && !c.parentId && c.id !== catEditingId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </Field>
                <Field label={t.categoryBudget} htmlFor="cat-budget"><input id="cat-budget" className={inputClass} inputMode="decimal" value={catBudget} onChange={(e) => setCatBudget(e.target.value)} placeholder="0" /></Field>
                <div className="flex gap-2">
                  <button type="submit" className={primaryButtonClass}>{catEditingId ? t.save : t.addCategory}</button>
                  {catEditingId && <button type="button" className={ghostButtonClass} onClick={() => { setCatEditingId(null); setCatName(""); setCatBudget(""); setCatParentId(""); }}>{t.cancel}</button>}
                </div>
              </form>
            </section>
          </>
        )}

        {tab === "goals" && (
          <>
            <section className={sectionClass} aria-label={t.goals}>
              <h2 className="mb-3 flex items-center gap-2 text-base font-semibold"><Target className="h-5 w-5 text-emerald-600" aria-hidden />{t.goals}</h2>
              {state.goals.length === 0 ? <p className="mb-3 text-sm text-slate-500 dark:text-slate-400">{t.noGoals}</p> : (
                <ul className="mb-4 space-y-3">
                  {state.goals.map((goal) => {
                    const pct = Math.min(100, Math.round((goal.currentMinor / goal.targetMinor) * 100));
                    return (
                      <li key={goal.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                        <div className="mb-1 flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-semibold">{goal.name}</span>
                          <span className="text-slate-500 dark:text-slate-400">{fmt(goal.currentMinor, goal.currency)} / {fmt(goal.targetMinor, goal.currency)} ({pct}%)</span>
                          {goal.deadlineAD && <span className="text-xs text-slate-400">{t.deadline}: {displayDate(goal.deadlineAD)}</span>}
                          <span className="ms-auto flex gap-1">
                            <button type="button" className="text-xs font-medium text-emerald-700 dark:text-emerald-300" onClick={() => setGoalFundId(goalFundId === goal.id ? null : goal.id)}>{t.addFunds}</button>
                            <button type="button" aria-label={t.delete} className="text-slate-400 hover:text-rose-600" onClick={() => setState((p) => ({ ...p, goals: p.goals.filter((x) => x.id !== goal.id) }))}><Trash2 className="h-4 w-4" aria-hidden /></button>
                          </span>
                        </div>
                        <div className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                          <div className="h-full rounded-full bg-emerald-600" style={{ width: `${pct}%`, backgroundColor: goal.color }} />
                        </div>
                        {goalFundId === goal.id && (
                          <form className="mt-2 flex gap-2" onSubmit={(e) => {
                            e.preventDefault();
                            const add = parseAmountExpressionToMinor(goalFundAmount);
                            if (add === null || add <= 0) { setMessage(t.invalidAmount); return; }
                            setState((p) => ({ ...p, goals: p.goals.map((x) => (x.id === goal.id ? { ...x, currentMinor: x.currentMinor + add } : x)) }));
                            setGoalFundAmount(""); setGoalFundId(null);
                          }}>
                            <input aria-label={t.addFunds} className={inputClass} inputMode="decimal" value={goalFundAmount} onChange={(e) => setGoalFundAmount(e.target.value)} placeholder="0.00" />
                            <button type="submit" className={primaryButtonClass}>{t.addFunds}</button>
                          </form>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              <form className="grid items-end gap-3 sm:grid-cols-4" onSubmit={(e) => {
                e.preventDefault();
                const target = parseAmountExpressionToMinor(goalTarget);
                if (goalName.trim() === "" || target === null || target <= 0) { setMessage(t.invalidAmount); return; }
                setState((p) => ({
                  ...p,
                  goals: [...p.goals, { id: newId(), name: goalName.trim(), targetMinor: target, currentMinor: 0, currency: settings.baseCurrency, deadlineAD: goalDeadline || null, color: "#059669", createdAt: new Date().toISOString() }],
                }));
                setGoalName(""); setGoalTarget(""); setGoalDeadline("");
              }}>
                <Field label={t.goalName}><input className={inputClass} value={goalName} onChange={(e) => setGoalName(e.target.value)} placeholder={langState === "ne" ? "जस्तै: क्रिसमस कोष" : "e.g. Christmas fund"} /></Field>
                <Field label={t.target}><input className={inputClass} inputMode="decimal" value={goalTarget} onChange={(e) => setGoalTarget(e.target.value)} placeholder="0.00" /></Field>
                <Field label={t.deadline}><DatePicker label={t.deadline} value={goalDeadline || todayAd()} onChange={setGoalDeadline} calendar={calendar} lang={langState} /></Field>
                <button type="submit" className={primaryButtonClass}>{t.addGoal}</button>
              </form>
            </section>

            <section className={sectionClass} aria-label={t.loans}>
              <div className="mb-3 flex flex-wrap justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-semibold"><Coins className="h-5 w-5 text-emerald-600" aria-hidden />{t.loans}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t.toReceive}: <strong>{fmt(state.loans.filter((l) => !l.settled && l.direction === "lent").reduce((s, l) => s + l.amountMinor, 0), settings.baseCurrency)}</strong> · {t.toPay}: <strong>{fmt(state.loans.filter((l) => !l.settled && l.direction === "borrowed").reduce((s, l) => s + l.amountMinor, 0), settings.baseCurrency)}</strong></p>
              </div>
              <form className="mb-4 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(e) => {
                e.preventDefault();
                const amountMinor = parseAmountExpressionToMinor(loanAmount);
                if (loanPerson.trim() === "" || amountMinor === null || amountMinor <= 0) { setMessage(t.invalidAmount); return; }
                setState((p) => ({ ...p, loans: [{ id: newId(), person: loanPerson.trim(), direction: loanDirection, amountMinor, currency: settings.baseCurrency, dateAD: loanDate, settled: false, note: "" }, ...p.loans] }));
                setLoanPerson(""); setLoanAmount("");
              }}>
                <Field label={t.person}><input className={inputClass} value={loanPerson} onChange={(e) => setLoanPerson(e.target.value)} /></Field>
                <Field label={t.amount}><input className={inputClass} inputMode="decimal" value={loanAmount} onChange={(e) => setLoanAmount(e.target.value)} placeholder="0.00" /></Field>
                <Field label={t.date}><DatePicker label={t.date} value={loanDate} onChange={setLoanDate} calendar={calendar} lang={langState} /></Field>
                <div className="flex items-center gap-2">
                  <Segmented ariaLabel={`${t.lent} / ${t.borrowed}`} value={loanDirection} options={[{ value: "lent", label: t.lent }, { value: "borrowed", label: t.borrowed }]} onChange={setLoanDirection} />
                  <button type="submit" className={primaryButtonClass}>{t.addLoan}</button>
                </div>
              </form>
              {state.loans.length === 0 ? <p className="text-sm text-slate-500 dark:text-slate-400">{t.noLoans}</p> : (
                <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                  {state.loans.map((loan) => (
                    <li key={loan.id} className="flex flex-wrap items-center gap-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{loan.person} <span className="font-normal text-slate-500 dark:text-slate-400">· {loan.direction === "lent" ? t.lent : t.borrowed} · {displayDate(loan.dateAD)}</span></p>
                        {loan.settled && <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400"><Check className="h-3 w-3" aria-hidden />{t.settled}</span>}
                      </div>
                      <span className="text-sm font-semibold">{fmt(loan.amountMinor, loan.currency)}</span>
                      {!loan.settled && <button type="button" className={ghostButtonClass} onClick={() => setState((p) => ({ ...p, loans: p.loans.map((x) => (x.id === loan.id ? { ...x, settled: true } : x)) }))}>{t.markSettled}</button>}
                      <button type="button" aria-label={t.delete} className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600" onClick={() => setState((p) => ({ ...p, loans: p.loans.filter((x) => x.id !== loan.id) }))}><Trash2 className="h-4 w-4" aria-hidden /></button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={sectionClass} aria-label={t.wishlist}>
              <div className="mb-3 flex flex-wrap justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-semibold"><ShoppingBag className="h-5 w-5 text-emerald-600" aria-hidden />{t.wishlist}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t.wishlistRemaining}: <strong>{fmt(state.wishlist.filter((w) => !w.bought).reduce((s, w) => s + w.estMinor, 0))}</strong></p>
              </div>
              <form className="mb-4 grid items-end gap-3 sm:grid-cols-[1fr_12rem_auto]" onSubmit={(e) => {
                e.preventDefault();
                const estMinor = parseAmountExpressionToMinor(wishAmount);
                if (wishTitle.trim() === "" || estMinor === null || estMinor <= 0) { setMessage(t.invalidAmount); return; }
                setState((p) => ({ ...p, wishlist: [{ id: newId(), title: wishTitle.trim(), estMinor, currency: settings.baseCurrency, bought: false, createdAt: new Date().toISOString() }, ...p.wishlist] }));
                setWishTitle(""); setWishAmount("");
              }}>
                <Field label={t.title}><input className={inputClass} value={wishTitle} onChange={(e) => setWishTitle(e.target.value)} placeholder={t.wishPlaceholder} /></Field>
                <Field label={t.estimatedCost}><input className={inputClass} inputMode="decimal" value={wishAmount} onChange={(e) => setWishAmount(e.target.value)} placeholder="0.00" /></Field>
                <button type="submit" className={primaryButtonClass}>{t.addWish}</button>
              </form>
              {state.wishlist.length === 0 ? <p className="text-sm text-slate-500 dark:text-slate-400">{t.noWishlist}</p> : (
                <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                  {state.wishlist.map((item) => (
                    <li key={item.id} className="flex items-center gap-3 py-2.5">
                      <button type="button" aria-pressed={item.bought} aria-label={item.bought ? t.bought : t.markBought}
                        className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-md border", item.bought ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300 text-transparent dark:border-slate-600")}
                        onClick={() => setState((p) => ({ ...p, wishlist: p.wishlist.map((x) => (x.id === item.id ? { ...x, bought: !x.bought } : x)) }))}>
                        <Check className="h-4 w-4" aria-hidden />
                      </button>
                      <span className={cn("min-w-0 flex-1 truncate text-sm font-medium", item.bought && "text-slate-400 line-through")}>{item.title}</span>
                      <span className="text-sm font-semibold">{fmt(item.estMinor, item.currency)}</span>
                      <button type="button" aria-label={t.delete} className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600" onClick={() => setState((p) => ({ ...p, wishlist: p.wishlist.filter((x) => x.id !== item.id) }))}><Trash2 className="h-4 w-4" aria-hidden /></button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}

        {tab === "settings" && (
          <>
            <section className={sectionClass} aria-label={t.settings}>
              <h2 className="mb-3 text-base font-semibold">{t.settings}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t.tabSummary + " · " + t.periodDaily}>
                  <select aria-label={t.periodMonthly} className={inputClass} value={settings.periodType} onChange={(e) => updateSettings({ periodType: e.target.value as PeriodType })}>
                    {(Object.keys(periodTypeLabels) as PeriodType[]).map((pt) => <option key={pt} value={pt}>{periodTypeLabels[pt]}</option>)}
                  </select>
                </Field>
                <Field label={t.theme}>
                  <select aria-label={t.theme} className={inputClass} value={settings.theme} onChange={(e) => updateSettings({ theme: e.target.value as Settings["theme"] })}>
                    <option value="system">{t.themeSystem}</option><option value="light">{t.themeLight}</option><option value="dark">{t.themeDark}</option>
                  </select>
                </Field>
                <Field label={t.weekStart}>
                  <select aria-label={t.weekStart} className={inputClass} value={settings.weekStartDay} onChange={(e) => updateSettings({ weekStartDay: Number(e.target.value) })}>
                    {WEEKDAYS_EN.map((name, i) => <option key={name} value={i}>{name}</option>)}
                  </select>
                </Field>
                <Field label={t.monthStartDay}>
                  <input type="number" min={1} max={31} aria-label={t.monthStartDay} className={inputClass} value={settings.monthStartDay}
                    onChange={(e) => updateSettings({ monthStartDay: Math.min(31, Math.max(1, Number(e.target.value) || 1)) })} />
                </Field>
                <Field label={t.yearStartMonth}>
                  <select aria-label={t.yearStartMonth} className={inputClass} value={settings.yearStartMonth} onChange={(e) => updateSettings({ yearStartMonth: Number(e.target.value) })}>
                    {MONTHS_NE.map((name, i) => <option key={name} value={i + 1}>{langState === "ne" ? name : AD_MONTHS_SHORT[i]}</option>)}
                  </select>
                </Field>
                <Field label={t.baseCurrency}>
                  <select aria-label={t.baseCurrency} className={inputClass} value={settings.baseCurrency} onChange={(e) => updateSettings({ baseCurrency: e.target.value })}>
                    {SUPPORTED_CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </Field>
              </div>

              <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input type="checkbox" checked={settings.budgetMode} onChange={(e) => updateSettings({ budgetMode: e.target.checked })} /> {t.budgetMode}
                </label>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Field label={t.budgetAmount} htmlFor="budget-input">
                    <input id="budget-input" className={inputClass} inputMode="decimal" value={budgetText} placeholder="0"
                      onChange={(e) => setBudgetText(e.target.value)}
                      onBlur={() => {
                        if (budgetText.trim() === "") { updateSettings({ budgetMinor: 0 }); return; }
                        const parsed = parseAmountToPaisa(budgetText) ?? parseAmountExpressionToMinor(budgetText);
                        if (parsed !== null && parsed > 0) updateSettings({ budgetMinor: parsed });
                        else { setMessage(t.invalidAmount); setBudgetText(settings.budgetMinor > 0 ? String(settings.budgetMinor / 100) : ""); }
                      }} />
                  </Field>
                  <label className="flex items-end gap-2 pb-2 text-sm">
                    <input type="checkbox" checked={settings.carryOver} onChange={(e) => updateSettings({ carryOver: e.target.checked })} /> {t.carryOver}
                  </label>
                </div>
              </div>

              {currenciesPresent.length > 0 && (
                <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
                  <h3 className="mb-1 text-sm font-semibold">{t.fxRates}</h3>
                  <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">{t.fxHint}</p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {currenciesPresent.map((code) => (
                      <Field key={code} label={`1 ${code} = ? ${settings.baseCurrency}`}>
                        <input aria-label={`1 ${code} in ${settings.baseCurrency}`} className={inputClass} inputMode="decimal"
                          defaultValue={settings.fxRates[code] ?? ""}
                          onBlur={(e) => {
                            const rate = Number(e.target.value);
                            const fxRates = { ...settings.fxRates };
                            if (Number.isFinite(rate) && rate > 0) fxRates[code] = rate; else delete fxRates[code];
                            updateSettings({ fxRates });
                            e.target.value = fxRates[code] ? String(fxRates[code]) : "";
                          }} />
                      </Field>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-5 grid gap-4 border-t border-slate-200 pt-4 dark:border-slate-800 sm:grid-cols-2">
                <div>
                  <Field label={t.reminder}>
                    <span className="flex items-center gap-2">
                      <input type="time" aria-label={t.reminder} className={inputClass} value={settings.reminderTime ?? ""}
                        onChange={(e) => {
                          const v = e.target.value || null;
                          updateSettings({ reminderTime: v });
                          if (v && "Notification" in window && Notification.permission === "default") void Notification.requestPermission();
                        }} />
                      {settings.reminderTime && <button type="button" className={ghostButtonClass} onClick={() => updateSettings({ reminderTime: null })}>{t.delete} ✕</button>}
                    </span>
                  </Field>
                  <p className="mt-1 text-[11px] text-slate-400">{t.reminderHint}</p>
                  {notifPerm !== "unsupported" && (
                    <button type="button" className={ghostButtonClass} disabled={notifPerm === "granted"}
                      onClick={() => { void Notification.requestPermission().then((perm) => setNotifPerm(perm)); }}>
                      {notifPerm === "granted" ? `✓ ${t.enableNotifications}` : t.enableNotifications}
                    </button>
                  )}
                </div>
                <div>
                  <p className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">{t.pinLock}</p>
                  {settings.pinHash ? (
                    <button type="button" className={ghostButtonClass} onClick={() => { updateSettings({ pinSalt: null, pinHash: null }); try { sessionStorage.removeItem("st-unlocked"); } catch { /* ignore */ } }}>{t.removePin}</button>
                  ) : (
                    <span className="flex gap-2">
                      <input aria-label={t.pinLock} className={inputClass} inputMode="numeric" value={newPin} placeholder={t.pinPlaceholder}
                        onChange={(e) => setNewPin(e.target.value.replace(/[^\d]/g, "").slice(0, 6))} />
                      <button type="button" className={primaryButtonClass} onClick={() => void handleSetPin()}>{t.setPin}</button>
                    </span>
                  )}
                  <p className="mt-1 text-[11px] text-slate-400">{t.pinHint}</p>
                </div>
              </div>
            </section>

            <section className={sectionClass} aria-label={t.backup}>
              <h2 className="mb-1 text-base font-semibold">{t.backup}</h2>
              <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">{t.backupHint}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={primaryButtonClass} onClick={() => downloadFile(serializeBackup(state), `spending-tracker-backup-${todayAd()}.json`, "application/json")}><Download className="h-4 w-4" aria-hidden />{t.exportBackup}</button>
                <button type="button" className={ghostButtonClass} onClick={() => importRef.current?.click()}><Upload className="h-4 w-4" aria-hidden />{t.importBackup}</button>
                <button type="button" className={ghostButtonClass} onClick={handleExportCsv}><Download className="h-4 w-4" aria-hidden />{t.exportCsv}</button>
                <button type="button" className={ghostButtonClass} onClick={() => window.print()}><Printer className="h-4 w-4" aria-hidden />{t.exportPdf}</button>
                <input ref={importRef} type="file" accept="application/json,.json" className="hidden" aria-label={t.importBackup}
                  onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void handleImportFile(file); }} />
              </div>
              <div className="mt-5 border-t border-rose-200 pt-4 dark:border-rose-900/50">
                <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-900/30" onClick={handleReset}>
                  <Trash2 className="h-4 w-4" aria-hidden />{t.resetData}
                </button>
                <p className="mt-1 text-[11px] text-slate-400">{t.resetDataWarning}</p>
              </div>
            </section>
          </>
        )}

        {tab === "summary" && (
          <p className="text-center text-xs text-slate-400 dark:text-slate-500">{t.appTitle} · {displayDate(todayAd())}</p>
        )}
      </main>
    </div>
  );

  function CategoryRow({ category, depth }: { category: Category; depth: number }) {
    const subs = state.categories.filter((c) => c.parentId === category.id);
    const spent = periodTotals(state, period, (tx) => tx.kind === "expense" && tx.categoryId === category.id).expenseMinor;
    return (
      <>
        <li className={cn("flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/60", category.archived && "opacity-60")} style={{ marginLeft: depth * 20 }}>
          <CategoryIcon icon={category.icon} color={category.color} />
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{category.name}{category.archived && <span className="ms-1 text-xs text-slate-400">({t.archive})</span>}</span>
          {category.monthlyBudgetMinor > 0 && <span className="text-xs text-slate-500 dark:text-slate-400">{fmt(spent)} / {fmt(category.monthlyBudgetMinor)}</span>}
          <button type="button" className={ghostButtonClass} onClick={() => { setCatEditingId(category.id); setCatName(category.name); setCatKind(category.kind); setCatIcon(category.icon); setCatColor(category.color); setCatParentId(category.parentId ?? ""); setCatBudget(category.monthlyBudgetMinor > 0 ? String(category.monthlyBudgetMinor / 100) : ""); }}>{t.edit}</button>
          <button type="button" className={ghostButtonClass}
            onClick={() => setState((p) => ({ ...p, categories: p.categories.map((x) => (x.id === category.id ? { ...x, archived: !x.archived } : x)) }))}>
            {category.archived ? t.unarchive : t.archiveCategory}
          </button>
          <button type="button" aria-label={t.deleteCategory} className="rounded-lg p-2 text-slate-400 hover:text-rose-600" onClick={() => deleteCategory(category.id)}><Trash2 className="h-4 w-4" aria-hidden /></button>
        </li>
        {subs.map((sub) => <CategoryRow key={sub.id} category={sub} depth={depth + 1} />)}
      </>
    );
  }
}

function buildCsv(state: AppState, txns: Transaction[]): string {
  const accountName = (id: string | null) => (id ? state.accounts.find((a) => a.id === id)?.name ?? "" : "");
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const lines = ["Date,Type,Payee,Category,Account,To Account,Amount,Currency,Note,Tags,Cleared,Recurring"];
  for (const tx of txns) {
    lines.push([
      tx.dateAD, tx.kind, tx.payee, categoryName(state, tx.categoryId),
      accountName(tx.accountId), accountName(tx.toAccountId),
      (tx.amountMinor / 100).toFixed(2), tx.currency, tx.note,
      tx.tags.join(";"), tx.cleared ? "yes" : "no", tx.recurringRuleId ? "yes" : "no",
    ].map(esc).join(","));
  }
  return lines.join("\n");
}

// Keep TS aware these are used (re-exported for tests / future tabs).
export { buildCsv };
