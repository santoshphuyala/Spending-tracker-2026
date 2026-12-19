import { describe, expect, it } from "vitest";
import {
  accountBalanceMinor,
  addDays,
  addMonthsClamped,
  applyRecurringEdit,
  budgetForPeriod,
  categoryTotals,
  convertMinor,
  deleteRecurring,
  filterTransactions,
  materializeRecurring,
  occurrenceDates,
  periodForDate,
  periodTotals,
  shiftPeriod,
  sortTransactions,
  transactionsToCsv,
  upcomingOccurrences,
} from "./engine";
import { createDefaultState } from "./state";
import type { AppState, RecurringRule, Transaction } from "./types";

function tx(partial: Partial<Transaction>): Transaction {
  return {
    id: "t", kind: "expense", accountId: "acc-cash", toAccountId: null, toAmountMinor: null,
    amountMinor: 1000, currency: "NPR", categoryId: "cat-food", payee: "Shop",
    note: "", dateAD: "2026-12-01", tags: [], cleared: false,
    recurringRuleId: null, occurrenceKey: null, createdAt: "",
    ...partial,
  };
}

function rule(partial: Partial<RecurringRule> = {}): RecurringRule {
  return {
    id: "r1", kind: "expense", accountId: "acc-cash", categoryId: "cat-housing",
    payee: "Rent", note: "", amountMinor: 1500000, currency: "NPR",
    frequency: "monthly", interval: 1, startAD: "2026-01-31", endAD: null, tags: [],
    ...partial,
  };
}

describe("date arithmetic", () => {
  it("adds days/months with clamping from the anchor", () => {
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addMonthsClamped("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonthsClamped("2026-01-31", 2)).toBe("2026-03-31"); // anchor-based, no drift
  });
});

describe("flexible periods", () => {
  const base = { weekStartDay: 0, monthStartDay: 1, yearStartMonth: 1 };
  it("daily/weekly spans", () => {
    expect(periodForDate("2026-12-19", { ...base, periodType: "daily" })).toEqual({
      type: "daily", startAD: "2026-12-19", endAD: "2026-12-19",
    });
    // 2026-12-19 is a Saturday; Sunday-start week = Dec 13 (Sun) - Dec 19 (Sat)
    expect(periodForDate("2026-12-19", { ...base, periodType: "weekly" })).toMatchObject({
      startAD: "2026-12-13", endAD: "2026-12-19",
    });
  });

  it("monthly with custom start day", () => {
    const s = { ...base, periodType: "monthly" as const, monthStartDay: 8 };
    expect(periodForDate("2026-09-01", s)).toMatchObject({ startAD: "2026-08-08", endAD: "2026-09-07" });
    expect(periodForDate("2026-09-08", s)).toMatchObject({ startAD: "2026-09-08", endAD: "2026-10-07" });
  });

  it("yearly with custom start month", () => {
    const s = { ...base, periodType: "yearly" as const, yearStartMonth: 4, monthStartDay: 1 };
    expect(periodForDate("2026-01-15", s)).toMatchObject({ startAD: "2025-04-01", endAD: "2026-03-31" });
    expect(periodForDate("2026-06-15", s)).toMatchObject({ startAD: "2026-04-01", endAD: "2027-03-31" });
  });

  it("shifts periods backwards/forwards", () => {
    const monthly = { ...base, periodType: "monthly" as const };
    const dec = periodForDate("2026-12-19", monthly);
    expect(shiftPeriod(dec.startAD, 1, monthly)).toMatchObject({ startAD: "2027-01-01", endAD: "2027-01-31" });
    expect(shiftPeriod(dec.startAD, -1, monthly)).toMatchObject({ startAD: "2026-11-01", endAD: "2026-11-30" });
  });
});

describe("balances & currency conversion", () => {
  it("computes account balances incl. transfers and refunds", () => {
    const state = createDefaultState();
    state.accounts[0].openingMinor = 100000;
    state.transactions = [
      tx({ id: "a", kind: "income", amountMinor: 50000, dateAD: "2026-12-02" }),
      tx({ id: "b", kind: "expense", amountMinor: 30000, dateAD: "2026-12-03" }),
      tx({ id: "c", kind: "expense", amountMinor: -5000, dateAD: "2026-12-04" }), // refund
      tx({ id: "d", kind: "transfer", amountMinor: 20000, toAccountId: "acc-bank", dateAD: "2026-12-05" }),
    ];
    expect(accountBalanceMinor(state, "acc-cash")).toBe(100000 + 50000 - 30000 + 5000 - 20000);
    expect(accountBalanceMinor(state, "acc-bank")).toBe(20000);
    expect(accountBalanceMinor(state, "acc-cash", "2026-12-03")).toBe(120000);
  });

  it("converts with FX rates and returns null without one", () => {
    expect(convertMinor(10000, "USD", "NPR", { USD: 130 })).toBe(1300000);
    expect(convertMinor(10000, "NPR", "NPR", {})).toBe(10000);
    expect(convertMinor(10000, "EUR", "NPR", {})).toBeNull();
  });
});

describe("period & category totals", () => {
  it("sums income/expense in base currency, skipping transfers", () => {
    const state = createDefaultState();
    state.transactions = [
      tx({ id: "a", kind: "income", amountMinor: 100000, dateAD: "2026-12-05" }),
      tx({ id: "b", kind: "expense", amountMinor: 40000, dateAD: "2026-12-06" }),
      tx({ id: "c", kind: "expense", amountMinor: -10000, dateAD: "2026-12-07" }), // refund
      tx({ id: "d", kind: "transfer", amountMinor: 99999, dateAD: "2026-12-08" }),
      tx({ id: "e", kind: "expense", amountMinor: 777, dateAD: "2026-11-08" }), // other period
    ];
    const period = periodForDate("2026-12-19", { periodType: "monthly", weekStartDay: 0, monthStartDay: 1, yearStartMonth: 1 });
    const totals = periodTotals(state, period);
    expect(totals).toMatchObject({ incomeMinor: 100000, expenseMinor: 30000, balanceMinor: 70000 });
    const cats = categoryTotals(state, state.transactions.filter((t) => t.dateAD >= period.startAD), "expense");
    expect(cats[0]).toMatchObject({ totalMinor: 30000 });
    expect(cats[0].category.name).toBe("Food & Drink");
  });
});

describe("budget mode with carryover", () => {
  function budgetState(): AppState {
    const state = createDefaultState();
    state.settings.budgetMode = true;
    state.settings.budgetMinor = 100000; // रू 1,000 / month
    state.settings.carryOver = true;
    return state;
  }

  it("carries unspent budget forward", () => {
    const state = budgetState();
    state.transactions = [
      tx({ id: "jan-exp", amountMinor: 40000, dateAD: "2026-01-10" }), // Jan left 60,000
      tx({ id: "feb-exp", amountMinor: 50000, dateAD: "2026-02-10" }),
    ];
    const feb = periodForDate("2026-02-15", state.settings);
    const summary = budgetForPeriod(state, feb);
    expect(summary.carryInMinor).toBe(60000);
    expect(summary.limitMinor).toBe(160000);
    expect(summary.remainingMinor).toBe(110000);
  });

  it("does not carry deficits (overspend does not roll negative)", () => {
    const state = budgetState();
    state.transactions = [tx({ id: "jan-big", amountMinor: 250000, dateAD: "2026-01-10" })];
    const feb = periodForDate("2026-02-15", state.settings);
    expect(budgetForPeriod(state, feb).carryInMinor).toBe(0);
  });

  it("income increases the effective budget limit", () => {
    const state = budgetState();
    state.settings.carryOver = false;
    state.transactions = [tx({ id: "inc", kind: "income", amountMinor: 200000, dateAD: "2026-02-03" })];
    const feb = periodForDate("2026-02-15", state.settings);
    const summary = budgetForPeriod(state, feb);
    expect(summary.limitMinor).toBe(300000);
    expect(summary.remainingMinor).toBe(300000);
  });
});

describe("recurring transactions", () => {
  it("generates monthly occurrences clamped from the anchor day", () => {
    const dates = occurrenceDates(rule(), "2026-01-01", "2026-05-31");
    expect(dates).toEqual(["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30", "2026-05-31"]);
  });

  it("respects interval and end date", () => {
    const dates = occurrenceDates(rule({ interval: 2, endAD: "2026-05-30" }), "2026-01-01", "2026-12-31");
    expect(dates).toEqual(["2026-01-31", "2026-03-31", "2026-05-31"].filter((d) => d <= "2026-05-30"));
  });

  it("materializes due occurrences idempotently", () => {
    const state = createDefaultState();
    state.recurringRules = [rule()];
    const first = materializeRecurring(state, "2026-03-15");
    expect(first.added.map((t) => t.dateAD)).toEqual(["2026-01-31", "2026-02-28"]); // Mar 31 is after Mar 15
    const second = materializeRecurring(first.state, "2026-03-15");
    expect(second.added).toHaveLength(0);
    expect(second.state).toBe(first.state);
  });

  it("edits this-occurrence / future / series distinctly", () => {
    const state = createDefaultState();
    state.recurringRules = [rule({ startAD: "2026-01-15" })];
    const mat = materializeRecurring(state, "2026-04-20").state;
    expect(mat.transactions).toHaveLength(4); // Jan15 Feb15 Mar15 Apr15

    const thisOnly = applyRecurringEdit(mat, "r1", "this", "2026-02-15", { amountMinor: 999 }, "2026-04-20");
    const feb = thisOnly.transactions.find((t) => t.dateAD === "2026-02-15");
    expect(feb?.amountMinor).toBe(999);
    expect(feb?.recurringRuleId).toBeNull();
    expect(thisOnly.transactions.find((t) => t.dateAD === "2026-03-15")?.amountMinor).toBe(1500000);

    const future = applyRecurringEdit(mat, "r1", "future", "2026-03-15", { amountMinor: 777 }, "2026-04-20");
    expect(future.transactions.find((t) => t.dateAD === "2026-01-15")?.amountMinor).toBe(1500000);
    expect(future.transactions.find((t) => t.dateAD === "2026-03-15")?.amountMinor).toBe(777);
    expect(future.transactions.find((t) => t.dateAD === "2026-04-15")?.amountMinor).toBe(777);

    const series = applyRecurringEdit(mat, "r1", "series", "2026-03-15", { amountMinor: 555 }, "2026-04-20");
    expect(series.transactions.every((t) => t.amountMinor === 555)).toBe(true);
    expect(series.transactions).toHaveLength(4);
  });

  it("deletes this/future/series occurrences", () => {
    const state = createDefaultState();
    state.recurringRules = [rule({ startAD: "2026-01-15" })];
    const mat = materializeRecurring(state, "2026-04-20").state;

    const future = deleteRecurring(mat, "r1", "future", "2026-03-15");
    expect(future.transactions.map((t) => t.dateAD)).toEqual(["2026-01-15", "2026-02-15"]);
    expect(future.recurringRules[0].endAD).toBe("2026-03-14");

    const series = deleteRecurring(mat, "r1", "series", "2026-02-15");
    expect(series.transactions).toHaveLength(0);
    expect(series.recurringRules).toHaveLength(0);

    const upcoming = upcomingOccurrences(mat, "2026-04-16", 30);
    expect(upcoming.map((u) => u.dateAD)).toEqual(["2026-05-15"]);
  });
});

describe("filtering, sorting, CSV", () => {
  function filterState(): AppState {
    const state = createDefaultState();
    state.transactions = [
      tx({ id: "1", payee: "Bhattarai Store", amountMinor: 5000, dateAD: "2026-12-01", tags: ["food"] }),
      tx({ id: "2", payee: "Taxi", kind: "expense", categoryId: "cat-transport", amountMinor: 90000, dateAD: "2026-12-02" }),
      tx({ id: "3", payee: "Salary Co", kind: "income", categoryId: "cat-salary", amountMinor: 500000, dateAD: "2026-12-03" }),
    ];
    return state;
  }

  it("multi-filter by kind/category/account/text/range/tags", () => {
    const state = filterState();
    const all = { text: "", kinds: [] as never[], accountIds: [] as string[], categoryIds: [] as string[], tags: [] as string[], fromAD: null, toAD: null, clearedOnly: null };
    expect(filterTransactions(state, all)).toHaveLength(3);
    expect(filterTransactions(state, { ...all, kinds: ["income"] }).map((t) => t.id)).toEqual(["3"]);
    expect(filterTransactions(state, { ...all, categoryIds: ["cat-food", "cat-transport"] })).toHaveLength(2);
    expect(filterTransactions(state, { ...all, text: "BHAT" }).map((t) => t.id)).toEqual(["1"]);
    expect(filterTransactions(state, { ...all, tags: ["food"] }).map((t) => t.id)).toEqual(["1"]);
    expect(filterTransactions(state, { ...all, fromAD: "2026-12-02", toAD: "2026-12-02" }).map((t) => t.id)).toEqual(["2"]);
  });

  it("sorts by date, amount (abs) and name", () => {
    const state = filterState();
    const txns = state.transactions;
    expect(sortTransactions(state, txns, "amount-desc").map((t) => t.id)).toEqual(["3", "2", "1"]);
    expect(sortTransactions(state, txns, "name-asc").map((t) => t.id)).toEqual(["1", "3", "2"]);
    expect(sortTransactions(state, txns, "date-asc").map((t) => t.id)).toEqual(["1", "2", "3"]);
  });

  it("exports escaped CSV with header", () => {
    const state = filterState();
    state.transactions[0].payee = 'Store, "Big"';
    const csv = transactionsToCsv(state, state.transactions);
    const lines = csv.split("\n");
    expect(lines[0]).toContain("Date,Type,Payee");
    expect(lines.length).toBe(4);
    expect(csv).toContain('"Store, ""Big"""');
    expect(csv).toContain("5000.00");
  });
});
