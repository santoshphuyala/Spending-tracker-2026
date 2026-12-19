import { describe, expect, it } from "vitest";
import {
  createDefaultState,
  importLegacyMappedTransactions,
  migrateV1State,
  parseAppState,
  sanitizeSettings,
  sanitizeTransaction,
} from "./state";

describe("sanitizers", () => {
  it("rejects float/zero money and impossible dates", () => {
    const base = {
      id: "t", kind: "expense", accountId: "acc-cash", amountMinor: 1000,
      currency: "NPR", categoryId: "cat-food", payee: "X", note: "", dateAD: "2026-12-01",
    };
    expect(sanitizeTransaction(base)?.amountMinor).toBe(1000);
    expect(sanitizeTransaction({ ...base, amountMinor: 10.5 })).toBeNull();
    expect(sanitizeTransaction({ ...base, amountMinor: 0 })).toBeNull();
    expect(sanitizeTransaction({ ...base, dateAD: "2025-02-29" })).toBeNull();
    expect(sanitizeTransaction({ ...base, kind: "transfer", toAccountId: "acc-bank", toAmountMinor: 990 })?.toAmountMinor).toBe(990);
    // legacy v1 field name also accepted at sanitize layer
    expect(sanitizeTransaction({ ...base, amountMinor: undefined, amountPaisa: 2500 })?.amountMinor).toBe(2500);
  });

  it("sanitizes settings with safe defaults and FX validation", () => {
    const s = sanitizeSettings({
      periodType: "weekly", weekStartDay: 6, monthStartDay: 99, yearStartMonth: 0,
      budgetMode: true, budgetMinor: 12345, baseCurrency: "usd",
      fxRates: { USD: 130, EUR: -1, BAD: "x", GBP: 165.5 },
      theme: "dark", calendar: "BS", reminderTime: "07:30",
      pinSalt: "salt", pinHash: "hash",
    });
    expect(s.periodType).toBe("weekly");
    expect(s.monthStartDay).toBe(1); // out of range -> default
    expect(s.yearStartMonth).toBe(1);
    expect(s.baseCurrency).toBe("USD");
    expect(s.fxRates).toEqual({ USD: 130, GBP: 165.5 });
    expect(s.reminderTime).toBe("07:30");
    expect(s.pinSalt).toBe("salt");
    expect(sanitizeSettings({ pinSalt: "only-salt" }).pinHash).toBeNull();
  });
});

describe("migrateV1State", () => {
  it("creates categories/accounts and maps amounts", () => {
    const migrated = migrateV1State({
      transactions: [
        { id: "a", kind: "expense", title: "Tea", amountPaisa: 3000, category: "food", dateAD: "2024-01-01", note: "", createdAt: "" },
        { id: "b", kind: "expense", title: "Tea 2", amountPaisa: 4000, category: "food", dateAD: "2024-01-02", note: "", createdAt: "" },
        { id: "c", kind: "income", title: "Salary", amountPaisa: 9000000, category: "salary", dateAD: "2024-01-03", note: "", createdAt: "" },
        { id: "bad", kind: "expense", title: "Bad", amountPaisa: 1.5, category: "food", dateAD: "2024-01-04", note: "", createdAt: "" },
      ],
      loans: [],
      wishlist: [],
      budgetPaisa: 500000,
    });
    expect(migrated?.transactions).toHaveLength(3); // float entry dropped
    const foodTx = migrated?.transactions[0];
    expect(migrated?.categories.find((c) => c.id === foodTx?.categoryId)?.name).toBe("food");
    // both "food" expenses share one category
    expect(migrated?.transactions[0].categoryId).toBe(migrated?.transactions[1].categoryId);
    expect(migrated?.settings.budgetMinor).toBe(500000);
    expect(migrated?.settings.budgetMode).toBe(true);
  });

  it("returns null for non-v1 shapes", () => {
    expect(migrateV1State({})).toBeNull();
    expect(migrateV1State("x")).toBeNull();
  });
});

describe("importLegacyMappedTransactions", () => {
  it("imports into default cash account, dedupes by id", () => {
    const state = createDefaultState();
    const mapped = [
      { id: "legacy-1", kind: "expense", title: "Old tea", amountPaisa: 3000, category: "food", dateAD: "2023-01-01", note: "", createdAt: "2023-01-01" },
    ];
    const once = importLegacyMappedTransactions(state, mapped);
    expect(once.transactions).toHaveLength(1);
    expect(once.transactions[0].accountId).toBe("acc-cash");
    expect(once.transactions[0].amountMinor).toBe(3000);
    const twice = importLegacyMappedTransactions(once, mapped);
    expect(twice.transactions).toHaveLength(1);
  });
});

describe("parseAppState v2", () => {
  it("keeps accounts/categories/rules/goals", () => {
    const state = createDefaultState();
    state.goals = [{ id: "g1", name: "Trip", targetMinor: 100000, currentMinor: 25000, currency: "NPR", deadlineAD: null, color: "#059669", createdAt: "" }];
    const parsed = parseAppState(state);
    expect(parsed?.goals[0].name).toBe("Trip");
    expect(parsed?.version).toBe(2);
  });
});
