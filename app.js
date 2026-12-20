'use strict';

const STORAGE_KEY = 'pocketwise.state.v1';
const CURRENCIES = ['NPR', 'USD', 'EUR', 'GBP', 'INR'];
const CURRENCY_SYMBOLS = { NPR: 'Rs', USD: '$', EUR: '€', GBP: '£', INR: '₹' };
const DEFAULT_CATEGORIES = [
  'Food & Drink',
  'Transport',
  'Housing',
  'Utilities',
  'Shopping',
  'Health',
  'Entertainment',
  'Education',
  'Travel',
  'Salary',
  'Freelance',
  'Other'
];
const CATEGORY_COLORS = ['#635bdf', '#13866f', '#d17a36', '#d45b68', '#4385c5', '#9a63c6', '#b7791f', '#3b9c9c'];
const FREQUENCY_LABELS = { weekly: 'Weekly', biweekly: 'Every 2 weeks', monthly: 'Monthly', yearly: 'Yearly' };
const VIEW_META = {
  dashboard: { title: 'Dashboard', subtitle: 'Your money at a glance' },
  transactions: { title: 'Transactions', subtitle: 'Every income and expense in one place' },
  budgets: { title: 'Budgets', subtitle: 'Give every category a purpose' },
  reports: { title: 'Reports', subtitle: 'Understand your spending patterns' },
  settings: { title: 'Settings', subtitle: 'Make Pocketwise work for you' }
};

const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  transactions: '<path d="M6 3h12a2 2 0 0 1 2 2v16l-3-2-3 2-3-2-3 2-3-2-3 2V5a2 2 0 0 1 2-2Z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  budget: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H18a2 2 0 0 1 2 2v14H6.5A2.5 2.5 0 0 1 4 17.5v-11Z"/><path d="M4 7h16M15 12h5v4h-5a2 2 0 0 1 0-4Z"/>',
  reports: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1 1.55V21h-4v-.08a1.7 1.7 0 0 0-1-1.55 1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3v-4h.08a1.7 1.7 0 0 0 1.55-1 1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3h4v.08a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.4 9c.15.6.7 1 1.32 1H21v4h-.08A1.7 1.7 0 0 0 19.4 15Z"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8 7.5 9.5 4.3-1.5 7.5-4.9 7.5-9.5V6L12 3Z"/><path d="m9 12 2 2 4-4"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  moon: '<path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.66 6.34l1.41-1.41"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  edit: '<path d="m14 5 5 5M4 20l3.5-.7L20 6.8 17.2 4 4.7 16.5 4 20Z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
  download: '<path d="M12 3v12m0 0 4-4m-4 4-4-4M4 17v3h16v-3"/>',
  upload: '<path d="M12 16V4m0 0 4 4m-4-4L8 8M4 17v3h16v-3"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.9-4M4 4v5h5M4 13a8 8 0 0 0 14.9 4M20 20v-5h-5"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  wallet: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H18a2 2 0 0 1 2 2v14H6.5A2.5 2.5 0 0 1 4 17.5v-11Z"/><path d="M4 7h16M15 12h5v4h-5a2 2 0 0 1 0-4Z"/>',
  trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  pie: '<path d="M12 3a9 9 0 1 0 9 9h-9V3Z"/><path d="M15 3.6A9 9 0 0 1 20.4 9H15V3.6Z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  coins: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v4c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 10v4c0 1.7 3.1 3 7 3s7-1.3 7-3v-4"/>',
  receipt: '<path d="M6 3h12a2 2 0 0 1 2 2v16l-3-2-3 2-3-2-3 2-3-2-3 2V5a2 2 0 0 1 2-2Z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  play: '<path d="m8 5 11 7-11 7V5Z"/>'
};

const ui = {
  view: 'dashboard',
  filters: { search: '', type: 'all', category: 'all', month: 'all' },
  budgetMonth: currentMonth(),
  reportMonth: currentMonth()
};

let state;
let toastTimer;

const viewRoot = document.getElementById('view-root');

function icon(name, className = '') {
  return `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.receipt}</svg>`;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[character]);
}

function pad(value) {
  return String(value).padStart(2, '0');
}

function toISODate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function todayISO() {
  return toISODate(new Date());
}

function currentMonth() {
  return todayISO().slice(0, 7);
}

function parseDate(dateString) {
  return new Date(`${dateString}T00:00:00`);
}

function dateInMonth(month, day) {
  const [year, monthNumber] = month.split('-').map(Number);
  const lastDay = new Date(year, monthNumber, 0).getDate();
  return `${month}-${pad(Math.min(Math.max(day, 1), lastDay))}`;
}

function monthShift(month, offset) {
  const [year, monthNumber] = month.split('-').map(Number);
  const date = new Date(year, monthNumber - 1 + offset, 1);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

function lastMonths(count) {
  const months = [];
  for (let index = count - 1; index >= 0; index -= 1) {
    months.push(monthShift(currentMonth(), -index));
  }
  return months;
}

function addFrequency(dateString, frequency) {
  const date = parseDate(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  const originalDay = date.getDate();
  if (frequency === 'weekly') date.setDate(date.getDate() + 7);
  if (frequency === 'biweekly') date.setDate(date.getDate() + 14);
  if (frequency === 'monthly') {
    date.setDate(1);
    date.setMonth(date.getMonth() + 1);
    const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    date.setDate(Math.min(originalDay, lastDay));
  }
  if (frequency === 'yearly') {
    date.setDate(1);
    date.setFullYear(date.getFullYear() + 1);
    const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    date.setDate(Math.min(originalDay, lastDay));
  }
  return toISODate(date);
}

function formatDate(dateString) {
  const date = parseDate(dateString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function monthLabel(month, short = false) {
  const [year, monthNumber] = month.split('-').map(Number);
  if (!year || !monthNumber) return month;
  return new Date(year, monthNumber - 1, 1).toLocaleDateString('en-US', short
    ? { month: 'short' }
    : { month: 'long', year: 'numeric' });
}

function currencySymbol() {
  return CURRENCY_SYMBOLS[state?.settings?.currency] || 'Rs';
}

function formatMoney(amount) {
  const value = Number(amount) || 0;
  const absolute = Math.abs(value);
  const decimals = Number.isInteger(absolute) ? 0 : 2;
  const currency = state?.settings?.currency || 'NPR';
  const symbol = CURRENCY_SYMBOLS[currency] || `${currency} `;
  const separator = ['USD', 'EUR', 'GBP', 'INR'].includes(currency) ? '' : ' ';
  const formatted = absolute.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: 2 });
  return `${value < 0 ? '−' : ''}${symbol}${separator}${formatted}`;
}

function uid() {
  return globalThis.crypto?.randomUUID?.() || `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function sum(items, selector = (item) => item.amount) {
  return items.reduce((total, item) => total + (Number(selector(item)) || 0), 0);
}

function blankState() {
  return {
    version: 1,
    transactions: [],
    recurring: [],
    budgets: [],
    settings: { currency: 'NPR', theme: 'light' }
  };
}

function createDemoState() {
  const month = currentMonth();
  const previous = monthShift(month, -1);
  const earlier = monthShift(month, -2);
  const currentDay = Number(todayISO().slice(-2));
  const currentDate = (day) => dateInMonth(month, Math.min(day, currentDay));
  const pastDate = (monthKey, day) => dateInMonth(monthKey, day);
  const transaction = (id, type, amount, description, category, date, notes = '', recurringId = null) => ({
    id, type, amount, description, category, date, notes, recurringId
  });
  const salaryStart = dateInMonth(month, 1);
  const rentStart = dateInMonth(month, 1);

  const transactions = [
    transaction('demo-001', 'income', 85000, 'Monthly salary', 'Salary', currentDate(1), 'Primary income', 'demo-recurring-salary'),
    transaction('demo-002', 'income', 18000, 'Freelance project', 'Freelance', currentDate(12), 'Design consultation'),
    transaction('demo-003', 'expense', 18000, 'Apartment rent', 'Housing', currentDate(1), 'Monthly rent', 'demo-recurring-rent'),
    transaction('demo-004', 'expense', 2450, 'Weekly groceries', 'Food & Drink', currentDate(3)),
    transaction('demo-005', 'expense', 1200, 'Metro card top-up', 'Transport', currentDate(5)),
    transaction('demo-006', 'expense', 950, 'Dinner with friends', 'Food & Drink', currentDate(8)),
    transaction('demo-007', 'expense', 1800, 'Electricity bill', 'Utilities', currentDate(10)),
    transaction('demo-008', 'expense', 1500, 'Books and courses', 'Education', currentDate(11)),
    transaction('demo-009', 'expense', 650, 'Movie night', 'Entertainment', currentDate(14)),
    transaction('demo-010', 'expense', 1800, 'Fuel', 'Transport', currentDate(16)),
    transaction('demo-011', 'expense', 3200, 'New sneakers', 'Shopping', currentDate(18)),
    transaction('demo-012', 'income', 85000, 'Monthly salary', 'Salary', pastDate(previous, 1)),
    transaction('demo-013', 'income', 12000, 'Freelance project', 'Freelance', pastDate(previous, 20)),
    transaction('demo-014', 'expense', 18000, 'Apartment rent', 'Housing', pastDate(previous, 1)),
    transaction('demo-015', 'expense', 3100, 'Groceries', 'Food & Drink', pastDate(previous, 4)),
    transaction('demo-016', 'expense', 2600, 'Transport', 'Transport', pastDate(previous, 7)),
    transaction('demo-017', 'expense', 1200, 'Weekend plans', 'Entertainment', pastDate(previous, 15)),
    transaction('demo-018', 'income', 85000, 'Monthly salary', 'Salary', pastDate(earlier, 1)),
    transaction('demo-019', 'expense', 18000, 'Apartment rent', 'Housing', pastDate(earlier, 1)),
    transaction('demo-020', 'expense', 4200, 'Groceries and utilities', 'Food & Drink', pastDate(earlier, 6)),
    transaction('demo-021', 'expense', 3000, 'Transport', 'Transport', pastDate(earlier, 12))
  ];

  const recurring = [
    {
      id: 'demo-recurring-salary', type: 'income', amount: 85000, description: 'Monthly salary', category: 'Salary',
      startDate: salaryStart, frequency: 'monthly', nextDate: addFrequency(salaryStart, 'monthly'), notes: 'Primary income', active: true
    },
    {
      id: 'demo-recurring-rent', type: 'expense', amount: 18000, description: 'Apartment rent', category: 'Housing',
      startDate: rentStart, frequency: 'monthly', nextDate: addFrequency(rentStart, 'monthly'), notes: 'Monthly rent', active: true
    }
  ];

  const budgets = [
    { id: 'demo-budget-housing', category: 'Housing', amount: 20000, month },
    { id: 'demo-budget-food', category: 'Food & Drink', amount: 10000, month },
    { id: 'demo-budget-transport', category: 'Transport', amount: 5000, month },
    { id: 'demo-budget-shopping', category: 'Shopping', amount: 8000, month },
    { id: 'demo-budget-entertainment', category: 'Entertainment', amount: 4000, month },
    { id: 'demo-budget-utilities', category: 'Utilities', amount: 3000, month }
  ];

  return { version: 1, transactions, recurring, budgets, settings: { currency: 'NPR', theme: 'light' } };
}

function normalizeState(input) {
  const base = blankState();
  const settings = input?.settings || {};
  return {
    version: 1,
    transactions: Array.isArray(input?.transactions) ? input.transactions.map((item) => ({
      ...item,
      amount: Math.abs(Number(item.amount) || 0),
      type: item.type === 'income' ? 'income' : 'expense'
    })) : [],
    recurring: Array.isArray(input?.recurring) ? input.recurring.map((item) => ({
      ...item,
      amount: Math.abs(Number(item.amount) || 0),
      type: item.type === 'income' ? 'income' : 'expense',
      active: item.active !== false
    })) : [],
    budgets: Array.isArray(input?.budgets) ? input.budgets.map((item) => ({
      ...item,
      amount: Math.abs(Number(item.amount) || 0)
    })) : [],
    settings: {
      currency: CURRENCIES.includes(settings.currency) ? settings.currency : base.settings.currency,
      theme: settings.theme === 'dark' ? 'dark' : 'light'
    }
  };
}

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && Array.isArray(parsed.transactions)) return normalizeState(parsed);
    }
  } catch (error) {
    // A fresh demo state is a safe fallback when storage is unavailable or invalid.
  }
  return createDemoState();
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    // The app remains usable in memory if browser storage is blocked.
  }
}

function processRecurring() {
  let added = 0;
  const today = todayISO();
  state.recurring.forEach((template) => {
    if (!template.active || !template.nextDate) return;
    const frequency = ['weekly', 'biweekly', 'monthly', 'yearly'].includes(template.frequency) ? template.frequency : 'monthly';
    let guard = 0;
    while (template.nextDate <= today && guard < 100) {
      state.transactions.push({
        id: uid(),
        type: template.type === 'income' ? 'income' : 'expense',
        amount: Math.abs(Number(template.amount) || 0),
        description: template.description || 'Recurring transaction',
        category: template.category || 'Other',
        date: template.nextDate,
        notes: template.notes || '',
        recurringId: template.id
      });
      template.nextDate = addFrequency(template.nextDate, frequency);
      added += 1;
      guard += 1;
    }
  });
  if (added) saveState();
  return added;
}

function categoryColor(category) {
  const value = String(category || 'Other');
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) hash = ((hash * 31) + value.charCodeAt(index)) >>> 0;
  return CATEGORY_COLORS[hash % CATEGORY_COLORS.length];
}

function getCategoryOptions() {
  const categories = new Set(DEFAULT_CATEGORIES);
  [...state.transactions, ...state.recurring, ...state.budgets].forEach((item) => {
    if (item.category) categories.add(item.category);
  });
  return [...categories].sort((a, b) => a.localeCompare(b));
}

function getMonthOptions() {
  const months = new Set([currentMonth(), ui.budgetMonth, ui.reportMonth]);
  state.transactions.forEach((item) => { if (item.date) months.add(item.date.slice(0, 7)); });
  state.budgets.forEach((item) => { if (item.month) months.add(item.month); });
  return [...months].filter(Boolean).sort().reverse();
}

function transactionsInMonth(month, type = null) {
  return state.transactions.filter((item) => item.date?.startsWith(month) && (!type || item.type === type));
}

function spendingForCategory(month, category) {
  return sum(transactionsInMonth(month, 'expense').filter((item) => item.category === category));
}

function categorySpending(month) {
  const totals = new Map();
  transactionsInMonth(month, 'expense').forEach((item) => {
    const category = item.category || 'Other';
    totals.set(category, (totals.get(category) || 0) + (Number(item.amount) || 0));
  });
  return [...totals.entries()]
    .map(([category, amount]) => ({ category, amount, color: categoryColor(category) }))
    .sort((a, b) => b.amount - a.amount);
}

function filteredTransactions() {
  const query = ui.filters.search.trim().toLowerCase();
  return state.transactions.filter((item) => {
    const searchable = `${item.description || ''} ${item.category || ''} ${item.notes || ''}`.toLowerCase();
    if (query && !searchable.includes(query)) return false;
    if (ui.filters.type !== 'all' && item.type !== ui.filters.type) return false;
    if (ui.filters.category !== 'all' && item.category !== ui.filters.category) return false;
    if (ui.filters.month !== 'all' && !item.date?.startsWith(ui.filters.month)) return false;
    return true;
  }).sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)));
}

function statCard({ label, value, note, iconName, tone = '', featured = false, noteTone = '' }) {
  return `<article class="stat-card${featured ? ' featured' : ''}">
    <div class="stat-card-top"><span class="stat-label">${escapeHtml(label)}</span><span class="stat-icon ${tone}">${icon(iconName)}</span></div>
    <div class="stat-value">${escapeHtml(value)}</div>
    <p class="stat-note ${noteTone}">${escapeHtml(note)}</p>
  </article>`;
}

function emptyState(title, message, actionLabel = '', action = '') {
  return `<div class="empty-state"><span class="empty-state-icon">${icon('receipt')}</span><strong>${escapeHtml(title)}</strong><p>${escapeHtml(message)}</p>${actionLabel ? `<button class="button button-soft button-small" data-action="${escapeHtml(action)}">${icon('plus')}${escapeHtml(actionLabel)}</button>` : ''}</div>`;
}

function renderCashflowChart() {
  const series = lastMonths(6).map((month) => ({
    month,
    income: sum(transactionsInMonth(month, 'income')),
    expense: sum(transactionsInMonth(month, 'expense'))
  }));
  const maximum = Math.max(1, ...series.flatMap((item) => [item.income, item.expense]));
  return `<div class="chart-legend"><span class="legend-item"><span class="legend-dot income"></span>Income</span><span class="legend-item"><span class="legend-dot"></span>Expenses</span></div>
    <div class="bar-chart" aria-label="Income and expenses for the last six months">${series.map((item) => `
      <div class="bar-group" title="${escapeHtml(monthLabel(item.month))}: ${escapeHtml(formatMoney(item.income))} income, ${escapeHtml(formatMoney(item.expense))} expenses">
        <div class="bars"><span class="bar income" style="height:${item.income ? Math.max(5, Math.round((item.income / maximum) * 100)) : 0}%"></span><span class="bar" style="height:${item.expense ? Math.max(5, Math.round((item.expense / maximum) * 100)) : 0}%"></span></div>
        <span class="bar-label">${escapeHtml(monthLabel(item.month, true))}</span>
      </div>`).join('')}</div>`;
}

function renderCategoryBreakdown(month) {
  const spending = categorySpending(month);
  const total = sum(spending);
  if (!total) return emptyState('No expenses yet', 'Add an expense to see your category breakdown.');
  return `<div class="category-list">${spending.map((item) => {
    const percent = Math.round((item.amount / total) * 100);
    return `<div class="category-item"><div class="category-item-top"><span class="category-name"><span class="category-dot" style="--category-color:${item.color}"></span>${escapeHtml(item.category)}</span><span class="category-amount">${escapeHtml(formatMoney(item.amount))}</span></div><div class="progress-track"><div class="progress-fill" style="--category-color:${item.color};width:${Math.min(100, percent)}%"></div></div><p class="category-percent">${percent}% of spending</p></div>`;
  }).join('')}</div>`;
}

function renderRecentItem(item) {
  const color = categoryColor(item.category);
  const initial = String(item.description || '?').trim().charAt(0).toUpperCase() || '?';
  return `<div class="recent-item"><span class="category-avatar" style="--category-color:${color}">${escapeHtml(initial)}</span><div class="recent-copy"><strong>${escapeHtml(item.description || 'Untitled transaction')}</strong><span>${escapeHtml(item.category || 'Other')} · ${escapeHtml(formatDate(item.date))}</span></div><span class="transaction-amount ${item.type}">${item.type === 'income' ? '+' : '−'}${escapeHtml(formatMoney(item.amount))}</span></div>`;
}

function renderBudgetSnapshot(month) {
  const budgets = state.budgets.filter((item) => item.month === month).slice(0, 3);
  if (!budgets.length) return emptyState('No budgets yet', 'Set a limit to keep spending on track.', 'Add budget', 'add-budget');
  return `<div class="budget-snapshot-list">${budgets.map((budget) => {
    const spent = spendingForCategory(month, budget.category);
    const percent = budget.amount ? Math.min(100, Math.round((spent / budget.amount) * 100)) : 0;
    return `<div class="budget-snapshot-item"><div class="budget-snapshot-top"><strong>${escapeHtml(budget.category)}</strong><span>${escapeHtml(formatMoney(spent))} / ${escapeHtml(formatMoney(budget.amount))}</span></div><div class="progress-track"><div class="progress-fill" style="--category-color:${categoryColor(budget.category)};width:${percent}%"></div></div><div class="budget-snapshot-bottom"><span>${percent}% used</span><span>${spent > budget.amount ? 'Over budget' : `${escapeHtml(formatMoney(budget.amount - spent))} left`}</span></div></div>`;
  }).join('')}</div>`;
}

function renderDashboard() {
  const month = currentMonth();
  const monthlyIncome = sum(transactionsInMonth(month, 'income'));
  const monthlyExpenses = sum(transactionsInMonth(month, 'expense'));
  const balance = sum(state.transactions.filter((item) => item.type === 'income')) - sum(state.transactions.filter((item) => item.type === 'expense'));
  const savingsRate = monthlyIncome ? ((monthlyIncome - monthlyExpenses) / monthlyIncome) * 100 : 0;
  const recent = [...state.transactions].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 5);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return `<section class="welcome-row"><div><p class="eyebrow">${escapeHtml(formatDate(todayISO()))}</p><h2>${greeting}, here’s your money at a glance.</h2><p>A clear view of your spending, savings, and next steps.</p></div><button class="button button-primary" data-action="add-transaction">${icon('plus')}Add transaction</button></section>
    <div class="stats-grid">
      ${statCard({ label: 'Total balance', value: formatMoney(balance), note: 'Across all transactions', iconName: 'wallet', featured: true })}
      ${statCard({ label: 'Income this month', value: formatMoney(monthlyIncome), note: `${transactionsInMonth(month, 'income').length} income entries`, iconName: 'trend', tone: 'green', noteTone: 'positive' })}
      ${statCard({ label: 'Expenses this month', value: formatMoney(monthlyExpenses), note: `${transactionsInMonth(month, 'expense').length} expense entries`, iconName: 'receipt', tone: 'red', noteTone: monthlyExpenses > monthlyIncome ? 'negative' : '' })}
      ${statCard({ label: 'Savings rate', value: `${savingsRate.toFixed(1)}%`, note: monthlyIncome ? 'Of this month’s income' : 'Add income to calculate', iconName: 'pie', tone: 'amber', noteTone: savingsRate >= 0 ? 'positive' : 'negative' })}
    </div>
    <div class="dashboard-grid">
      <section class="panel"><div class="panel-header"><div><p class="eyebrow">6 MONTH OVERVIEW</p><h3>Cash flow</h3></div><button class="link-button" data-view="reports">View report${icon('arrow')}</button></div>${renderCashflowChart()}</section>
      <section class="panel"><div class="panel-header"><div><p class="eyebrow">THIS MONTH</p><h3>Where money goes</h3></div><span class="status-badge">${escapeHtml(monthLabel(month, true))}</span></div>${renderCategoryBreakdown(month)}</section>
    </div>
    <div class="dashboard-grid lower">
      <section class="panel"><div class="panel-header"><div><p class="eyebrow">LATEST ACTIVITY</p><h3>Recent transactions</h3></div><button class="link-button" data-view="transactions">View all${icon('arrow')}</button></div><div class="recent-list">${recent.length ? recent.map(renderRecentItem).join('') : emptyState('No transactions yet', 'Add your first income or expense to get started.', 'Add transaction', 'add-transaction')}</div></section>
      <section class="panel"><div class="panel-header"><div><p class="eyebrow">PLAN AHEAD</p><h3>Budget snapshot</h3></div><button class="link-button" data-view="budgets">Manage${icon('arrow')}</button></div>${renderBudgetSnapshot(month)}</section>
    </div>`;
}

function transactionTable(rows) {
  if (!rows.length) return emptyState('No matching transactions', 'Try another search or add a new transaction.', 'Add transaction', 'add-transaction');
  return `<div class="table-wrap"><table class="transaction-table"><thead><tr><th>Transaction</th><th>Category</th><th>Date</th><th>Amount</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${rows.map((item) => {
    const color = categoryColor(item.category);
    const initial = String(item.description || '?').trim().charAt(0).toUpperCase() || '?';
    return `<tr><td><div class="table-transaction-name"><span class="category-avatar" style="--category-color:${color}">${escapeHtml(initial)}</span><div><strong>${escapeHtml(item.description || 'Untitled transaction')}</strong><span>${escapeHtml(item.notes || (item.recurringId ? 'Recurring transaction' : 'Manual entry'))}</span></div></div></td><td><span class="category-pill"><span class="category-dot" style="--category-color:${color}"></span>${escapeHtml(item.category || 'Other')}</span></td><td class="date-cell">${escapeHtml(formatDate(item.date))}</td><td><span class="transaction-amount ${item.type}">${item.type === 'income' ? '+' : '−'}${escapeHtml(formatMoney(item.amount))}</span></td><td class="row-actions"><button class="row-action" data-action="edit-transaction" data-id="${escapeHtml(item.id)}" aria-label="Edit ${escapeHtml(item.description)}">${icon('edit')}</button><button class="row-action delete" data-action="delete-transaction" data-id="${escapeHtml(item.id)}" aria-label="Delete ${escapeHtml(item.description)}">${icon('trash')}</button></td></tr>`;
  }).join('')}</tbody></table></div>`;
}

function renderTransactionResults() {
  return transactionTable(filteredTransactions());
}

function renderRecurringList() {
  if (!state.recurring.length) return emptyState('No recurring transactions', 'Turn a transaction into a repeating series to save time.', 'New recurring', 'add-recurring');
  return `<div class="recurring-list">${state.recurring.map((item) => `<div class="recurring-item${item.active ? '' : ' inactive'}"><span class="category-avatar" style="--category-color:${categoryColor(item.category)}">${escapeHtml(String(item.description || '?').charAt(0).toUpperCase())}</span><div class="recurring-copy"><strong>${escapeHtml(item.description || 'Recurring transaction')}</strong><span>${escapeHtml(FREQUENCY_LABELS[item.frequency] || item.frequency || 'Monthly')} · Next: ${escapeHtml(formatDate(item.nextDate))}</span></div><span class="recurring-amount">${item.type === 'income' ? '+' : '−'}${escapeHtml(formatMoney(item.amount))}</span><span class="status-badge${item.active ? '' : ' inactive'}">${item.active ? 'Active' : 'Paused'}</span><div class="row-actions"><button class="row-action" data-action="toggle-recurring" data-id="${escapeHtml(item.id)}" aria-label="${item.active ? 'Pause' : 'Resume'} ${escapeHtml(item.description)}">${icon(item.active ? 'pause' : 'play')}</button><button class="row-action delete" data-action="delete-recurring" data-id="${escapeHtml(item.id)}" aria-label="Delete ${escapeHtml(item.description)}">${icon('trash')}</button></div></div>`).join('')}</div>`;
}

function renderTransactions() {
  const categories = getCategoryOptions();
  const months = getMonthOptions();
  if (ui.filters.month !== 'all' && !months.includes(ui.filters.month)) months.unshift(ui.filters.month);
  const rows = filteredTransactions();
  return `<div class="view-heading"><div><p class="eyebrow">YOUR LEDGER</p><h2>Transactions</h2><p>Search, filter, and keep every detail organized.</p></div><button class="button button-primary" data-action="add-transaction">${icon('plus')}Add transaction</button></div>
    <section class="panel"><div class="filters"><label class="search-field">${icon('search')}<input id="transaction-search" type="search" value="${escapeHtml(ui.filters.search)}" placeholder="Search description, category, or notes" aria-label="Search transactions" /></label><select id="filter-type" aria-label="Filter by type"><option value="all"${ui.filters.type === 'all' ? ' selected' : ''}>All types</option><option value="expense"${ui.filters.type === 'expense' ? ' selected' : ''}>Expenses</option><option value="income"${ui.filters.type === 'income' ? ' selected' : ''}>Income</option></select><select id="filter-category" aria-label="Filter by category"><option value="all">All categories</option>${categories.map((category) => `<option value="${escapeHtml(category)}"${ui.filters.category === category ? ' selected' : ''}>${escapeHtml(category)}</option>`).join('')}</select><select id="filter-month" aria-label="Filter by month"><option value="all"${ui.filters.month === 'all' ? ' selected' : ''}>All months</option>${months.map((month) => `<option value="${escapeHtml(month)}"${ui.filters.month === month ? ' selected' : ''}>${escapeHtml(monthLabel(month))}</option>`).join('')}</select></div><div class="results-meta"><span id="transaction-count">${rows.length} transaction${rows.length === 1 ? '' : 's'}</span><button class="link-button" data-action="export-csv">${icon('download')}Export CSV</button></div><div id="transaction-results">${renderTransactionResults()}</div></section>
    <section class="panel recurring-panel"><div class="panel-header"><div><p class="eyebrow">AUTOMATE THE REPETITIVE</p><h3>Recurring transactions</h3><p>Due occurrences are added automatically when Pocketwise opens.</p></div><div class="report-toolbar"><button class="button button-secondary button-small" data-action="sync-recurring">${icon('refresh')}Sync due</button><button class="button button-soft button-small" data-action="add-recurring">${icon('plus')}New recurring</button></div></div>${renderRecurringList()}</section>`;
}

function renderBudgetCard(budget) {
  const month = budget.month;
  const spent = spendingForCategory(month, budget.category);
  const remaining = budget.amount - spent;
  const percent = budget.amount ? Math.min(100, Math.round((spent / budget.amount) * 100)) : 0;
  const color = categoryColor(budget.category);
  return `<article class="budget-card"><div class="budget-card-header"><div class="budget-card-title"><span class="category-avatar" style="--category-color:${color}">${escapeHtml(String(budget.category || '?').charAt(0).toUpperCase())}</span><strong>${escapeHtml(budget.category || 'Other')}</strong></div><div class="budget-card-actions"><button class="row-action" data-action="edit-budget" data-id="${escapeHtml(budget.id)}" aria-label="Edit ${escapeHtml(budget.category)} budget">${icon('edit')}</button><button class="row-action delete" data-action="delete-budget" data-id="${escapeHtml(budget.id)}" aria-label="Delete ${escapeHtml(budget.category)} budget">${icon('trash')}</button></div></div><div class="budget-card-value">${escapeHtml(formatMoney(spent))}</div><p class="budget-card-caption">spent of ${escapeHtml(formatMoney(budget.amount))}</p><div class="progress-track"><div class="progress-fill" style="--category-color:${color};width:${percent}%"></div></div><div class="budget-card-footer"><span>${percent}% used</span><span class="${remaining < 0 ? 'over' : 'remaining'}">${remaining < 0 ? `${escapeHtml(formatMoney(Math.abs(remaining)))} over` : `${escapeHtml(formatMoney(remaining))} left`}</span></div></article>`;
}

function renderBudgets() {
  const month = ui.budgetMonth;
  const budgets = state.budgets.filter((item) => item.month === month);
  const totalLimit = sum(budgets);
  const totalSpent = sum(budgets.map((budget) => ({ amount: spendingForCategory(month, budget.category) })));
  const remaining = totalLimit - totalSpent;
  return `<div class="view-heading"><div><p class="eyebrow">SPEND WITH INTENTION</p><h2>Budgets</h2><p>Set limits, track progress, and stay in control.</p></div><div class="budget-toolbar"><input class="month-input" id="budget-view-month" type="month" value="${escapeHtml(month)}" aria-label="Budget month" /><button class="button button-primary" data-action="add-budget">${icon('plus')}Add budget</button></div></div>
    <div class="report-summary">${statCard({ label: 'Total budget', value: formatMoney(totalLimit), note: monthLabel(month), iconName: 'budget', tone: 'amber' })}${statCard({ label: 'Spent', value: formatMoney(totalSpent), note: 'Across budgeted categories', iconName: 'receipt', tone: 'red' })}${statCard({ label: remaining >= 0 ? 'Remaining' : 'Over budget', value: formatMoney(Math.abs(remaining)), note: remaining >= 0 ? 'Available to spend' : 'Reduce spending to get back on track', iconName: 'wallet', tone: remaining >= 0 ? 'green' : 'red', noteTone: remaining >= 0 ? 'positive' : 'negative' })}</div>
    ${budgets.length ? `<div class="budget-grid">${budgets.map(renderBudgetCard).join('')}</div>` : `<section class="panel">${emptyState('No budgets for this month', 'Create a category budget to start tracking your progress.', 'Add budget', 'add-budget')}</section>`}`;
}

function renderReports() {
  const month = ui.reportMonth;
  const income = sum(transactionsInMonth(month, 'income'));
  const expenses = sum(transactionsInMonth(month, 'expense'));
  const net = income - expenses;
  return `<div class="view-heading"><div><p class="eyebrow">INSIGHTS & TRENDS</p><h2>Reports</h2><p>See the story behind your numbers.</p></div><div class="report-toolbar"><input class="month-input" id="report-month" type="month" value="${escapeHtml(month)}" aria-label="Report month" /><button class="button button-secondary" data-action="export-csv">${icon('download')}Export CSV</button></div></div>
    <div class="report-summary">${statCard({ label: 'Income', value: formatMoney(income), note: monthLabel(month), iconName: 'trend', tone: 'green', noteTone: 'positive' })}${statCard({ label: 'Expenses', value: formatMoney(expenses), note: monthLabel(month), iconName: 'receipt', tone: 'red' })}${statCard({ label: 'Net savings', value: formatMoney(net), note: income ? `${((net / income) * 100).toFixed(1)}% savings rate` : 'Add income to calculate', iconName: 'wallet', tone: net >= 0 ? 'green' : 'red', noteTone: net >= 0 ? 'positive' : 'negative' })}</div>
    <div class="report-grid"><section class="panel"><div class="panel-header"><div><p class="eyebrow">6 MONTH OVERVIEW</p><h3>Income vs. expenses</h3></div></div>${renderCashflowChart()}</section><section class="panel"><div class="panel-header"><div><p class="eyebrow">CATEGORY BREAKDOWN</p><h3>Spending by category</h3></div><span class="status-badge">${escapeHtml(monthLabel(month, true))}</span></div>${renderCategoryBreakdown(month)}</section></div>
    <section class="panel"><div class="panel-header"><div><p class="eyebrow">MONTHLY SNAPSHOT</p><h3>${escapeHtml(monthLabel(month))}</h3><p>${transactionsInMonth(month).length} transactions · ${categorySpending(month).length} spending categories</p></div><button class="link-button" data-view="transactions">View transactions${icon('arrow')}</button></div>${transactionsInMonth(month).length ? `<div class="recent-list">${[...transactionsInMonth(month)].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 6).map(renderRecentItem).join('')}</div>` : emptyState('No activity this month', 'Choose another month or add a transaction.')}</section>`;
}

function renderSettings() {
  const dark = state.settings.theme === 'dark';
  return `<div class="view-heading"><div><p class="eyebrow">MAKE IT YOURS</p><h2>Settings</h2><p>Preferences and backups for your local workspace.</p></div></div><div class="settings-grid"><section class="panel settings-panel"><div class="panel-header"><div><p class="eyebrow">PREFERENCES</p><h3>Look and feel</h3></div></div><div class="setting-row"><div class="setting-copy"><strong>Display currency</strong><p>Used for amounts throughout Pocketwise.</p></div><div class="setting-control"><select id="settings-currency" aria-label="Display currency">${CURRENCIES.map((currency) => `<option value="${currency}"${state.settings.currency === currency ? ' selected' : ''}>${currency} · ${CURRENCY_SYMBOLS[currency]}</option>`).join('')}</select></div></div><div class="setting-row"><div class="setting-copy"><strong>Color theme</strong><p>Choose a light or dark interface.</p></div><div class="setting-control"><button class="button button-secondary button-small" data-action="toggle-theme">${icon(dark ? 'sun' : 'moon')}${dark ? 'Use light theme' : 'Use dark theme'}</button></div></div></section><section class="panel settings-panel"><div class="panel-header"><div><p class="eyebrow">BACKUP & DATA</p><h3>Your information</h3><p>Everything is stored locally in this browser.</p></div></div><div class="setting-row"><div class="setting-copy"><strong>Backup and restore</strong><p>Export a JSON backup or import one from another device.</p></div></div><div class="data-actions"><button class="button button-secondary button-small" data-action="export-json">${icon('download')}Export JSON</button><button class="button button-secondary button-small" data-action="import-json">${icon('upload')}Import JSON</button><button class="button button-secondary button-small" data-action="reset-demo">${icon('refresh')}Reset demo</button><button class="button button-danger button-small" data-action="clear-data">${icon('trash')}Clear data</button></div></section></div><section class="panel about-panel"><p class="eyebrow">ABOUT THIS EDITION</p><h3>A clean-room spending tracker</h3><p>Pocketwise is an original, local-first implementation. It does not include copied APK code, artwork, branding, or proprietary assets. Export a backup regularly so your information is never tied to one browser.</p></section>`;
}

function applyTheme() {
  const theme = state.settings.theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  const toggle = document.getElementById('theme-toggle');
  if (toggle) toggle.innerHTML = icon(theme === 'dark' ? 'sun' : 'moon');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.content = theme === 'dark' ? '#101623' : '#131d32';
  updateCurrencyLabels();
}

function updateCurrencyLabels() {
  const symbol = currencySymbol();
  const amountSymbol = document.getElementById('amount-symbol');
  if (amountSymbol) amountSymbol.textContent = symbol;
  document.querySelectorAll('.budget-amount-symbol').forEach((element) => { element.textContent = symbol; });
}

function render() {
  const meta = VIEW_META[ui.view] || VIEW_META.dashboard;
  document.getElementById('page-title').textContent = meta.title;
  document.title = `${meta.title} · Pocketwise`;
  document.querySelectorAll('.nav-item').forEach((item) => item.classList.toggle('active', item.dataset.view === ui.view));
  applyTheme();
  if (ui.view === 'transactions') viewRoot.innerHTML = renderTransactions();
  else if (ui.view === 'budgets') viewRoot.innerHTML = renderBudgets();
  else if (ui.view === 'reports') viewRoot.innerHTML = renderReports();
  else if (ui.view === 'settings') viewRoot.innerHTML = renderSettings();
  else viewRoot.innerHTML = renderDashboard();
  closeMobileNav();
}

function closeMobileNav() {
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('sidebar-overlay')?.classList.remove('open');
}

function showToast(message) {
  const toast = document.getElementById('toast');
  document.getElementById('toast-message').textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 3500);
}

function updateTransactionResults() {
  const results = document.getElementById('transaction-results');
  if (results) results.innerHTML = renderTransactionResults();
  const count = document.getElementById('transaction-count');
  if (count) {
    const length = filteredTransactions().length;
    count.textContent = `${length} transaction${length === 1 ? '' : 's'}`;
  }
}

function openTransactionDialog(id = null, preset = {}) {
  const existing = id ? state.transactions.find((item) => item.id === id) : null;
  const template = existing?.recurringId ? state.recurring.find((item) => item.id === existing.recurringId) : null;
  const form = document.getElementById('transaction-form');
  form.reset();
  document.getElementById('transaction-id').value = existing?.id || '';
  document.getElementById('transaction-type').value = existing?.type || preset.type || 'expense';
  document.getElementById('transaction-amount').value = existing?.amount ?? '';
  document.getElementById('transaction-description').value = existing?.description || '';
  document.getElementById('transaction-category').value = existing?.category || '';
  document.getElementById('transaction-date').value = existing?.date || todayISO();
  document.getElementById('transaction-notes').value = existing?.notes || '';
  document.getElementById('transaction-repeat').value = template?.frequency || preset.repeat || 'none';
  document.getElementById('transaction-repeat').disabled = Boolean(existing?.recurringId);
  document.getElementById('transaction-repeat-note').textContent = existing?.recurringId
    ? 'This entry belongs to a recurring series. Manage the series from the Transactions page.'
    : 'Recurring transactions automatically create due occurrences.';
  document.getElementById('transaction-dialog-title').textContent = existing ? 'Edit transaction' : preset.repeat ? 'Add recurring transaction' : 'Add a transaction';
  document.getElementById('transaction-submit').textContent = existing ? 'Save changes' : 'Save transaction';
  updateCurrencyLabels();
  document.getElementById('transaction-dialog').showModal();
  setTimeout(() => document.getElementById('transaction-amount').focus(), 0);
}

function openBudgetDialog(id = null) {
  const existing = id ? state.budgets.find((item) => item.id === id) : null;
  document.getElementById('budget-form').reset();
  document.getElementById('budget-id').value = existing?.id || '';
  document.getElementById('budget-category').value = existing?.category || '';
  document.getElementById('budget-amount').value = existing?.amount ?? '';
  document.getElementById('budget-month').value = existing?.month || ui.budgetMonth;
  document.getElementById('budget-dialog-title').textContent = existing ? 'Edit category budget' : 'Set a category budget';
  document.getElementById('budget-submit').textContent = existing ? 'Save changes' : 'Save budget';
  updateCurrencyLabels();
  document.getElementById('budget-dialog').showModal();
  setTimeout(() => document.getElementById('budget-category').focus(), 0);
}

function createRecurringTemplate(data, frequency) {
  return {
    id: uid(),
    type: data.type,
    amount: data.amount,
    description: data.description,
    category: data.category,
    startDate: data.date,
    frequency,
    nextDate: addFrequency(data.date, frequency),
    notes: data.notes,
    active: true
  };
}

function handleTransactionSubmit(event) {
  event.preventDefault();
  const id = document.getElementById('transaction-id').value;
  const existing = id ? state.transactions.find((item) => item.id === id) : null;
  const amount = Number(document.getElementById('transaction-amount').value);
  const description = document.getElementById('transaction-description').value.trim();
  const category = document.getElementById('transaction-category').value.trim();
  const date = document.getElementById('transaction-date').value;
  if (!Number.isFinite(amount) || amount <= 0 || !description || !category || !date) {
    showToast('Please complete all required transaction fields.');
    return;
  }
  const data = {
    type: document.getElementById('transaction-type').value === 'income' ? 'income' : 'expense',
    amount,
    description,
    category,
    date,
    notes: document.getElementById('transaction-notes').value.trim()
  };
  const repeat = document.getElementById('transaction-repeat').value;

  if (existing) {
    Object.assign(existing, data);
    if (!existing.recurringId && repeat !== 'none') {
      const template = createRecurringTemplate(data, repeat);
      state.recurring.push(template);
      existing.recurringId = template.id;
    }
  } else {
    const transaction = { id: uid(), ...data, recurringId: null };
    if (repeat !== 'none') {
      const template = createRecurringTemplate(data, repeat);
      state.recurring.push(template);
      transaction.recurringId = template.id;
    }
    state.transactions.push(transaction);
  }
  saveState();
  processRecurring();
  document.getElementById('transaction-dialog').close();
  render();
  showToast(existing ? 'Transaction updated.' : 'Transaction added.');
}

function handleBudgetSubmit(event) {
  event.preventDefault();
  const id = document.getElementById('budget-id').value;
  const existing = id ? state.budgets.find((item) => item.id === id) : null;
  const category = document.getElementById('budget-category').value.trim();
  const amount = Number(document.getElementById('budget-amount').value);
  const month = document.getElementById('budget-month').value;
  if (!category || !Number.isFinite(amount) || amount <= 0 || !month) {
    showToast('Please complete all required budget fields.');
    return;
  }
  const duplicate = state.budgets.find((item) => item.id !== id && item.month === month && item.category.toLowerCase() === category.toLowerCase());
  if (duplicate) {
    showToast('A budget for this category and month already exists.');
    return;
  }
  if (existing) Object.assign(existing, { category, amount, month });
  else state.budgets.push({ id: uid(), category, amount, month });
  saveState();
  document.getElementById('budget-dialog').close();
  ui.budgetMonth = month;
  render();
  showToast(existing ? 'Budget updated.' : 'Budget created.');
}

function downloadFile(filename, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(value) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

function exportTransactionsCsv() {
  let rows = state.transactions;
  if (ui.view === 'reports') rows = transactionsInMonth(ui.reportMonth);
  if (ui.view === 'transactions') rows = filteredTransactions();
  rows = [...rows].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const lines = [['Date', 'Type', 'Description', 'Category', 'Amount', 'Notes'].map(csvCell).join(',')];
  rows.forEach((item) => lines.push([item.date, item.type, item.description, item.category, item.amount, item.notes || ''].map(csvCell).join(',')));
  downloadFile(`pocketwise-transactions-${todayISO()}.csv`, lines.join('\n'), 'text/csv;charset=utf-8');
  showToast('CSV export downloaded.');
}

function exportJson() {
  downloadFile(`pocketwise-backup-${todayISO()}.json`, JSON.stringify(state, null, 2), 'application/json');
  showToast('JSON backup downloaded.');
}

async function importJsonFile(file) {
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!parsed || !Array.isArray(parsed.transactions)) throw new Error('Invalid backup');
    if (!window.confirm('Replace the current data with this backup?')) return;
    state = normalizeState(parsed);
    saveState();
    processRecurring();
    render();
    showToast('Backup imported successfully.');
  } catch (error) {
    showToast('That file is not a valid Pocketwise JSON backup.');
  } finally {
    document.getElementById('import-file').value = '';
  }
}

function handleAction(action, element) {
  const id = element.dataset.id;
  if (action === 'mobile-menu') {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebar-overlay').classList.add('open');
  } else if (action === 'close-mobile') closeMobileNav();
  else if (action === 'add-transaction') openTransactionDialog(null, { type: element.dataset.type || 'expense' });
  else if (action === 'add-recurring') openTransactionDialog(null, { repeat: 'monthly' });
  else if (action === 'edit-transaction') openTransactionDialog(id);
  else if (action === 'delete-transaction') {
    const transaction = state.transactions.find((item) => item.id === id);
    if (transaction && window.confirm(`Delete “${transaction.description}”?`)) {
      state.transactions = state.transactions.filter((item) => item.id !== id);
      saveState();
      render();
      showToast('Transaction deleted.');
    }
  } else if (action === 'add-budget') openBudgetDialog();
  else if (action === 'edit-budget') openBudgetDialog(id);
  else if (action === 'delete-budget') {
    const budget = state.budgets.find((item) => item.id === id);
    if (budget && window.confirm(`Delete the ${budget.category} budget?`)) {
      state.budgets = state.budgets.filter((item) => item.id !== id);
      saveState();
      render();
      showToast('Budget deleted.');
    }
  } else if (action === 'toggle-recurring') {
    const template = state.recurring.find((item) => item.id === id);
    if (template) {
      template.active = !template.active;
      saveState();
      processRecurring();
      render();
      showToast(template.active ? 'Recurring transaction resumed.' : 'Recurring transaction paused.');
    }
  } else if (action === 'delete-recurring') {
    const template = state.recurring.find((item) => item.id === id);
    if (template && window.confirm(`Delete the recurring series “${template.description}”? Existing entries will be kept.`)) {
      state.recurring = state.recurring.filter((item) => item.id !== id);
      saveState();
      render();
      showToast('Recurring series deleted.');
    }
  } else if (action === 'sync-recurring') {
    const added = processRecurring();
    render();
    showToast(added ? `${added} due occurrence${added === 1 ? '' : 's'} added.` : 'No recurring transactions are due.');
  } else if (action === 'toggle-theme') {
    state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
    saveState();
    render();
  } else if (action === 'export-csv') exportTransactionsCsv();
  else if (action === 'export-json') exportJson();
  else if (action === 'import-json') document.getElementById('import-file').click();
  else if (action === 'reset-demo') {
    if (window.confirm('Replace your current data with fresh demo data?')) {
      state = createDemoState();
      saveState();
      render();
      showToast('Demo data restored.');
    }
  } else if (action === 'clear-data') {
    if (window.confirm('Clear all transactions, budgets, and recurring series? This cannot be undone.')) {
      state = blankState();
      saveState();
      render();
      showToast('All local data cleared.');
    }
  } else if (action === 'dismiss-toast') document.getElementById('toast').classList.remove('visible');
}

document.addEventListener('click', (event) => {
  const closeButton = event.target.closest('[data-close-dialog]');
  if (closeButton) {
    closeButton.closest('dialog')?.close();
    return;
  }
  const viewButton = event.target.closest('[data-view]');
  if (viewButton) {
    event.preventDefault();
    ui.view = viewButton.dataset.view;
    render();
    return;
  }
  const actionButton = event.target.closest('[data-action]');
  if (!actionButton) return;
  event.preventDefault();
  handleAction(actionButton.dataset.action, actionButton);
});

document.addEventListener('input', (event) => {
  if (event.target.id === 'transaction-search') {
    ui.filters.search = event.target.value;
    updateTransactionResults();
  }
});

document.addEventListener('change', (event) => {
  const target = event.target;
  if (target.id === 'filter-type') { ui.filters.type = target.value; updateTransactionResults(); }
  else if (target.id === 'filter-category') { ui.filters.category = target.value; updateTransactionResults(); }
  else if (target.id === 'filter-month') { ui.filters.month = target.value; updateTransactionResults(); }
  else if (target.id === 'budget-view-month' && target.value) { ui.budgetMonth = target.value; render(); }
  else if (target.id === 'report-month' && target.value) { ui.reportMonth = target.value; render(); }
  else if (target.id === 'settings-currency') {
    state.settings.currency = target.value;
    saveState();
    render();
    showToast('Display currency updated.');
  } else if (target.id === 'import-file') importJsonFile(target.files?.[0]);
});

document.getElementById('transaction-form').addEventListener('submit', handleTransactionSubmit);
document.getElementById('budget-form').addEventListener('submit', handleBudgetSubmit);
document.querySelectorAll('dialog').forEach((dialog) => dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
}));

function initialize() {
  state = loadState();
  processRecurring();
  saveState();
  document.querySelectorAll('[data-icon]').forEach((element) => { element.innerHTML = icon(element.dataset.icon); });
  document.getElementById('category-options').innerHTML = getCategoryOptions().map((category) => `<option value="${escapeHtml(category)}"></option>`).join('');
  render();
}

initialize();
