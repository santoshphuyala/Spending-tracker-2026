export type Lang = "en" | "ne";

/** UI string bundle. Both locales are annotated `Record<Lang, Strings>`
 *  below, so a key missing from either locale is a compile error
 *  instead of a silent fallback. */
export interface Strings {
  appTitle: string;
  tagline: string;
  expense: string;
  income: string;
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
  categories: Record<string, string>;
}

export const STRINGS: Record<Lang, Strings> = {
  en: {
    appTitle: "Kharcha Tracker Pro",
    tagline: "Spending, loans, wishlist & budget — AD/BS, EN/ने",
    expense: "Expense",
    income: "Income",
    balance: "Balance",
    spentOfBudget: "of budget spent",
    noBudget: "Set a monthly budget below",
    monthlyBudget: "Monthly budget (रू)",
    quickAdd: "Quick add",
    addTransaction: "Add transaction",
    title: "Title",
    amount: "Amount (रू)",
    category: "Category",
    date: "Date",
    note: "Note (optional)",
    save: "Save",
    transactions: "Transactions",
    thisMonth: "This month",
    noTransactions: "No transactions this month yet.",
    month: "Month",
    categoryReport: "Spending by category",
    noSpending: "No spending recorded this month.",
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
    estimatedCost: "Estimated cost (रू)",
    addWish: "Add to wishlist",
    bought: "Bought",
    markBought: "Mark bought",
    wishlistRemaining: "Still to buy (estimate)",
    noWishlist: "Nothing on the wishlist.",
    backup: "Backup & restore",
    backupHint: "Download a JSON backup to move your data between browser, WebView and devices. Importing replaces current data.",
    exportBackup: "Export backup",
    importBackup: "Import backup",
    langLabel: "EN | ने",
    calendarLabel: "AD | BS",
    delete: "Delete",
    invalidAmount: "Enter a valid amount, e.g. 500 or 1,250.50",
    titleRequired: "Please enter a title.",
    importOk: "Backup imported.",
    categories: {
      food: "Food",
      transport: "Transport",
      shopping: "Shopping",
      bills: "Bills & utilities",
      health: "Health",
      education: "Education",
      entertainment: "Entertainment",
      salary: "Salary",
      business: "Business",
      other: "Other",
    } as Record<string, string>,
  },
  ne: {
    appTitle: "खर्च ट्र्याकर प्रो",
    tagline: "खर्च, ऋण, इच्छा सूची र बजेट — AD/BS, EN/ने",
    expense: "खर्च",
    income: "आम्दानी",
    balance: "बचत",
    spentOfBudget: "बजेट खर्च भयो",
    noBudget: "तल मासिक बजेट सेट गर्नुहोस्",
    monthlyBudget: "मासिक बजेट (रू)",
    quickAdd: "छिटो थप्नुहोस्",
    addTransaction: "कारोबार थप्नुहोस्",
    title: "शीर्षक",
    amount: "रकम (रू)",
    category: "वर्ग",
    date: "मिति",
    note: "टिप्पणी (ऐच्छिक)",
    save: "सेभ गर्नुहोस्",
    transactions: "कारोबारहरू",
    thisMonth: "यो महिना",
    noTransactions: "यो महिना अझै कुनै कारोबार छैन।",
    month: "महिना",
    categoryReport: "वर्गअनुसार खर्च",
    noSpending: "यो महिना कुनै खर्च रेकर्ड छैन।",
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
    estimatedCost: "अनुमानित मूल्य (रू)",
    addWish: "इच्छा सूचीमा थप्नुहोस्",
    bought: "किनिसकियो",
    markBought: "किनिसकेको भनेर चिन्ह लगाउनुहोस्",
    wishlistRemaining: "अझै किन्न बाँकी (अनुमानित)",
    noWishlist: "इच्छा सूची खाली छ।",
    backup: "ब्याकअप र पुनर्स्थापना",
    backupHint: "ब्राउजर, WebView र उपकरणहरूबीच डेटा सार्न JSON ब्याकअप डाउनलोड गर्नुहोस्। आयात गर्दा हालको डेटा बदलिन्छ।",
    exportBackup: "ब्याकअप निर्यात",
    importBackup: "ब्याकअप आयात",
    langLabel: "EN | ने",
    calendarLabel: "AD | BS",
    delete: "मेटाउनुहोस्",
    invalidAmount: "मान्य रकम लेख्नुहोस्, जस्तै 500 वा 1,250.50",
    titleRequired: "कृपया शीर्षक लेख्नुहोस्।",
    importOk: "ब्याकअप आयात भयो।",
    categories: {
      food: "खाना",
      transport: "यातायात",
      shopping: "किनमेल",
      bills: "बिल र सेवाहरू",
      health: "स्वास्थ्य",
      education: "शिक्षा",
      entertainment: "मनोरञ्जन",
      salary: "तलब",
      business: "व्यापार",
      other: "अन्य",
    } as Record<string, string>,
  },
};

export function stringsFor(lang: Lang): Strings {
  return STRINGS[lang];
}
