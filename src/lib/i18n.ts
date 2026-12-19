export type Lang = "en" | "ne";

/** UI strings. English is the complete reference bundle; Nepali is a
 *  partial overlay (main chrome/labels translated, advanced screens
 *  fall back to English until translated). */
interface StringsShape {
  appTitle: string;
  tagline: string;
  expense: string;
  income: string;
  transfer: string;
  balance: string;
  spentOfBudget: string;
  noBudget: string;
  monthlyBudget: string;
  quickAdd: string;
  addTransaction: string;
  title: string;
  amount: string;
  category: string;
  date: string;
  note: string;
  save: string;
  cancel: string;
  edit: string;
  transactions: string;
  thisMonth: string;
  noTransactions: string;
  month: string;
  categoryReport: string;
  noSpending: string;
  loans: string;
  person: string;
  lent: string;
  borrowed: string;
  addLoan: string;
  settled: string;
  markSettled: string;
  toReceive: string;
  toPay: string;
  noLoans: string;
  wishlist: string;
  wishPlaceholder: string;
  estimatedCost: string;
  addWish: string;
  bought: string;
  markBought: string;
  wishlistRemaining: string;
  noWishlist: string;
  backup: string;
  backupHint: string;
  exportBackup: string;
  importBackup: string;
  langLabel: string;
  calendarLabel: string;
  delete: string;
  invalidAmount: string;
  titleRequired: string;
  importOk: string;
  // v2 tabs & quick entry
  tabSummary: string;
  tabTransactions: string;
  tabReports: string;
  tabAccounts: string;
  tabCategories: string;
  tabGoals: string;
  tabSettings: string;
  quickExpense: string;
  quickIncome: string;
  quickTransfer: string;
  // transaction form / recurring
  account: string;
  fromAccount: string;
  toAccount: string;
  payee: string;
  tags: string;
  cleared: string;
  recurring: string;
  repeatFrequency: string;
  every: string;
  repeatEnds: string;
  editTransaction: string;
  deleteTransaction: string;
  applyTo: string;
  thisOccurrence: string;
  futureOccurrences: string;
  wholeSeries: string;
  amountHint: string;
  destinationAmount: string;
  // filters / sorting
  searchPlaceholder: string;
  filters: string;
  sortBy: string;
  dateRange: string;
  to: string;
  anyType: string;
  noResults: string;
  // accounts
  addAccount: string;
  accountName: string;
  accountType: string;
  openingBalance: string;
  archive: string;
  unarchive: string;
  netWorth: string;
  noAccounts: string;
  // categories
  addCategory: string;
  categoryName: string;
  icon: string;
  color: string;
  parentCategory: string;
  subcategory: string;
  none: string;
  archiveCategory: string;
  deleteCategory: string;
  noCategories: string;
  categoryBudget: string;
  // periods & budget
  periodDaily: string;
  periodWeekly: string;
  periodBiweekly: string;
  periodMonthly: string;
  periodYearly: string;
  today: string;
  previous: string;
  next: string;
  budgetMode: string;
  budgetAmount: string;
  carryOver: string;
  leftToSpend: string;
  overspentBy: string;
  weekStart: string;
  monthStartDay: string;
  yearStartMonth: string;
  // reports
  reports: string;
  byCategory: string;
  cashflow: string;
  balanceHistory: string;
  topSpending: string;
  percent: string;
  // goals
  goals: string;
  addGoal: string;
  goalName: string;
  target: string;
  current: string;
  addFunds: string;
  deadline: string;
  noGoals: string;
  upcoming: string;
  // settings / data
  settings: string;
  theme: string;
  themeSystem: string;
  themeLight: string;
  themeDark: string;
  baseCurrency: string;
  fxRates: string;
  fxHint: string;
  reminder: string;
  reminderHint: string;
  reminderBody: string;
  enableNotifications: string;
  pinLock: string;
  pinHint: string;
  setPin: string;
  removePin: string;
  unlock: string;
  pinTitle: string;
  pinIncorrect: string;
  pinPlaceholder: string;
  resetData: string;
  resetDataWarning: string;
  exportCsv: string;
  exportPdf: string;
  currency: string;
  confirmDelete: string;
  categories: Record<string, string>;
}

const EN: StringsShape = {
  appTitle: "Spending Tracker",
  tagline: "Expenses, income, accounts & budgets — AD/BS, EN/ने",
  expense: "Expense",
  income: "Income",
  transfer: "Transfer",
  balance: "Balance",
  spentOfBudget: "of budget spent",
  noBudget: "Budget mode is off — set a budget in Settings",
  monthlyBudget: "Monthly budget (base currency)",
  quickAdd: "Quick add",
  addTransaction: "Add transaction",
  title: "Title",
  amount: "Amount",
  category: "Category",
  date: "Date",
  note: "Note",
  save: "Save",
  cancel: "Cancel",
  edit: "Edit",
  transactions: "Transactions",
  thisMonth: "This period",
  noTransactions: "No transactions in this period yet.",
  month: "Month",
  categoryReport: "Spending by category",
  noSpending: "No spending recorded in this period.",
  loans: "Loans",
  person: "Person",
  lent: "I lent",
  borrowed: "I borrowed",
  addLoan: "Add loan",
  settled: "Settled",
  markSettled: "Mark settled",
  toReceive: "To receive",
  toPay: "To pay",
  noLoans: "No loans yet. Record money you lend or borrow.",
  wishlist: "Wishlist",
  wishPlaceholder: "What do you want to buy?",
  estimatedCost: "Estimated cost",
  addWish: "Add to wishlist",
  bought: "Bought",
  markBought: "Mark bought",
  wishlistRemaining: "Still to buy (estimate)",
  noWishlist: "Nothing on the wishlist.",
  backup: "Backup & restore",
  backupHint: "Download a JSON backup to move your data between devices. Importing replaces current data (v1 Kharcha backups are migrated automatically).",
  exportBackup: "Export backup",
  importBackup: "Import backup",
  langLabel: "EN | ने",
  calendarLabel: "AD | BS",
  delete: "Delete",
  invalidAmount: "Enter a valid amount, e.g. 500, 1,250.50 or 250+50",
  titleRequired: "Please enter a title.",
  importOk: "Backup imported.",
  tabSummary: "Summary",
  tabTransactions: "Transactions",
  tabReports: "Reports",
  tabAccounts: "Accounts",
  tabCategories: "Categories",
  tabGoals: "Goals & More",
  tabSettings: "Settings",
  quickExpense: "+ Expense",
  quickIncome: "+ Income",
  quickTransfer: "Transfer",
  account: "Account",
  fromAccount: "From account",
  toAccount: "To account",
  payee: "Payee / payer",
  tags: "Tags (comma separated)",
  cleared: "Cleared",
  recurring: "Repeat",
  repeatFrequency: "Repeat frequency",
  every: "Every",
  repeatEnds: "Repeat ends",
  editTransaction: "Edit transaction",
  deleteTransaction: "Delete transaction",
  applyTo: "Apply changes to",
  thisOccurrence: "This occurrence only",
  futureOccurrences: "This and future occurrences",
  wholeSeries: "Whole series",
  amountHint: "Expressions allowed: 250+50, (30+70)*2. Negative expense = refund.",
  destinationAmount: "Amount received (destination currency)",
  searchPlaceholder: "Search payee, note, category, tags…",
  filters: "Filters",
  sortBy: "Sort by",
  dateRange: "Date range",
  to: "to",
  anyType: "All types",
  noResults: "No transactions match these filters.",
  addAccount: "Add account",
  accountName: "Account name",
  accountType: "Type",
  openingBalance: "Opening balance",
  archive: "Archive",
  unarchive: "Unarchive",
  netWorth: "Net worth",
  noAccounts: "No accounts yet.",
  addCategory: "Add category",
  categoryName: "Category name",
  icon: "Icon",
  color: "Color",
  parentCategory: "Parent category (subcategory)",
  subcategory: "Subcategory",
  none: "None",
  archiveCategory: "Archive category",
  deleteCategory: "Delete category",
  noCategories: "No categories yet.",
  categoryBudget: "Monthly category budget (base currency, 0 = none)",
  periodDaily: "Daily",
  periodWeekly: "Weekly",
  periodBiweekly: "Biweekly",
  periodMonthly: "Monthly",
  periodYearly: "Yearly",
  today: "Today",
  previous: "Previous period",
  next: "Next period",
  budgetMode: "Budget mode",
  budgetAmount: "Budget per period",
  carryOver: "Carry over unspent budget",
  leftToSpend: "left to spend",
  overspentBy: "overspent by",
  weekStart: "Week starts on",
  monthStartDay: "Monthly period starts on day",
  yearStartMonth: "Yearly period starts in month",
  reports: "Reports",
  byCategory: "By category",
  cashflow: "Cash flow",
  balanceHistory: "Balance history",
  topSpending: "Top spending categories",
  percent: "%",
  goals: "Savings goals",
  addGoal: "Add goal",
  goalName: "Goal name",
  target: "Target",
  current: "Saved so far",
  addFunds: "Add funds",
  deadline: "Deadline",
  noGoals: "No savings goals yet — e.g. a Christmas or vacation fund.",
  upcoming: "Upcoming recurring",
  settings: "Settings",
  theme: "Theme",
  themeSystem: "System",
  themeLight: "Light",
  themeDark: "Dark",
  baseCurrency: "Base currency",
  fxRates: "FX rates to base currency",
  fxHint: "1 unit of the currency = this many base units. Leave blank to exclude that currency from converted totals.",
  reminder: "Daily reminder time",
  reminderHint: "Checked on launch and every minute while the app is open. Enable browser notifications for a system reminder too.",
  reminderBody: "Remember to log today's spending.",
  enableNotifications: "Enable notifications",
  pinLock: "PIN lock",
  pinHint: "Local PIN lock (4–6 digits). Stored as a salted hash only. Clearing site data removes it — export a backup first.",
  setPin: "Set PIN",
  removePin: "Remove PIN",
  unlock: "Unlock",
  pinTitle: "Enter your PIN",
  pinIncorrect: "Incorrect PIN. Try again.",
  pinPlaceholder: "4–6 digit PIN",
  resetData: "Reset all data",
  resetDataWarning: "This permanently deletes accounts, categories, transactions, goals, loans and wishlist on this device. Export a backup first.",
  exportCsv: "Export CSV (filtered)",
  exportPdf: "Print / PDF report",
  currency: "Currency",
  confirmDelete: "Are you sure?",
  categories: {
    food: "Food & Drink",
    transport: "Transport",
    shopping: "Shopping",
    bills: "Housing & Bills",
    health: "Health",
    education: "Education",
    entertainment: "Entertainment",
    salary: "Salary",
    business: "Business",
    other: "Other",
  },
};

const NE: Partial<Strings> = {
  reminderBody: "आजको खर्च लेख्न नबिर्सनुहोस्।",
  enableNotifications: "सूचना सक्षम पार्नुहोस्",
  appTitle: "खर्च ट्र्याकर",
  tagline: "खर्च, आम्दानी, खाता र बजेट — AD/BS, EN/ने",
  expense: "खर्च",
  income: "आम्दानी",
  transfer: "स्थानान्तरण",
  balance: "बचत/ब्यालेन्स",
  quickAdd: "छिटो थप्नुहोस्",
  addTransaction: "कारोबार थप्नुहोस्",
  title: "शीर्षक",
  amount: "रकम",
  category: "वर्ग",
  date: "मिति",
  note: "टिप्पणी",
  save: "सेभ गर्नुहोस्",
  cancel: "रद्द गर्नुहोस्",
  edit: "सम्पादन",
  transactions: "कारोबारहरू",
  thisMonth: "यो अवधि",
  noTransactions: "यो अवधिमा अझै कुनै कारोबार छैन।",
  month: "महिना",
  categoryReport: "वर्गअनुसार खर्च",
  noSpending: "यो अवधिमा कुनै खर्च रेकर्ड छैन।",
  loans: "ऋण",
  person: "व्यक्ति",
  lent: "मैले दिएँ",
  borrowed: "मैले लिएँ",
  addLoan: "ऋण थप्नुहोस्",
  settled: "फर्छ भइसकेको",
  markSettled: "फर्छ भएको भनेर चिन्ह लगाउनुहोस्",
  toReceive: "पाउन बाँकी",
  toPay: "तिर्न बाँकी",
  noLoans: "अझै ऋण छैन। दिएको/लिएको रकम रेकर्ड गर्नुहोस्।",
  wishlist: "इच्छा सूची",
  wishPlaceholder: "के किन्न चाहनुहुन्छ?",
  estimatedCost: "अनुमानित मूल्य",
  addWish: "इच्छा सूचीमा थप्नुहोस्",
  bought: "किनिसकियो",
  markBought: "किनिसकेको भनेर चिन्ह लगाउनुहोस्",
  wishlistRemaining: "अझै किन्न बाँकी (अनुमानित)",
  noWishlist: "इच्छा सूची खाली छ।",
  backup: "ब्याकअप र पुनर्स्थापना",
  exportBackup: "ब्याकअप निर्यात",
  importBackup: "ब्याकअप आयात",
  delete: "मेटाउनुहोस्",
  tabSummary: "सारांश",
  tabTransactions: "कारोबार",
  tabReports: "रिपोर्ट",
  tabAccounts: "खाताहरू",
  tabCategories: "वर्गहरू",
  tabGoals: "लक्ष्य र अन्य",
  tabSettings: "सेटिङ",
  quickExpense: "+ खर्च",
  quickIncome: "+ आम्दानी",
  account: "खाता",
  fromAccount: "दिने खाता",
  toAccount: "लिने खाता",
  payee: "पाउने/तिर्ने व्यक्ति वा पसल",
  cleared: "मिलान भएको",
  recurring: "दोहोरिने",
  repeatFrequency: "दोहोरिने अवधि",
  searchPlaceholder: "खोज्नुहोस्…",
  filters: "फिल्टर",
  sortBy: "क्रमबद्ध",
  addAccount: "खाता थप्नुहोस्",
  accountName: "खाताको नाम",
  openingBalance: "सुरुवाती ब्यालेन्स",
  netWorth: "कुल सम्पत्ति",
  addCategory: "वर्ग थप्नुहोस्",
  categoryName: "वर्गको नाम",
  icon: "आइकन",
  color: "रङ",
  parentCategory: "मुख्य वर्ग (उपवर्गका लागि)",
  none: "छैन",
  periodDaily: "दैनिक",
  periodWeekly: "साप्ताहिक",
  periodBiweekly: "दुई-साप्ताहिक",
  periodMonthly: "मासिक",
  periodYearly: "वार्षिक",
  today: "आज",
  budgetMode: "बजेट मोड",
  budgetAmount: "प्रति अवधि बजेट",
  carryOver: "बाँकी बजेट अर्को अवधिमा सार्ने",
  leftToSpend: "खर्च गर्न बाँकी",
  overspentBy: "बढी खर्च भयो",
  reports: "रिपोर्टहरू",
  byCategory: "वर्गअनुसार",
  cashflow: "नगद प्रवाह",
  balanceHistory: "ब्यालेन्स इतिहास",
  goals: "बचत लक्ष्यहरू",
  addGoal: "लक्ष्य थप्नुहोस्",
  settings: "सेटिङहरू",
  theme: "थिम",
  themeSystem: "प्रणाली",
  themeLight: "उज्यालो",
  themeDark: "अँध्यारो",
  baseCurrency: "आधार मुद्रा",
  currency: "मुद्रा",
  unlock: "खोल्नुहोस्",
  pinTitle: "PIN हाल्नुहोस्",
  exportCsv: "CSV निर्यात",
  confirmDelete: "पक्का हुनुहुन्छ?",
  categories: {
    food: "खाना र पेय",
    transport: "यातायात",
    shopping: "किनमेल",
    bills: "घर र बिलहरू",
    health: "स्वास्थ्य",
    education: "शिक्षा",
    entertainment: "मनोरञ्जन",
    salary: "तलब",
    business: "व्यापार",
    other: "अन्य",
  },
};

export type Strings = typeof EN;

export function stringsFor(lang: Lang): Strings {
  return lang === "ne" ? { ...EN, ...NE } : EN;
}
