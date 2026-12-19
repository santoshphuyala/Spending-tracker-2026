import { describe, expect, it } from "vitest";
import { parseBackup, serializeBackup } from "./backup";
import { createDefaultState, parseAppState } from "./state";
import type { AppState } from "./types";

function sampleState(): AppState {
  const state = createDefaultState();
  state.transactions = [
    {
      id: "t1", kind: "expense", accountId: "acc-cash", toAccountId: null, toAmountMinor: null,
      amountMinor: 25050, currency: "NPR", categoryId: "cat-food", payee: "Lunch",
      note: "", dateAD: "2026-12-19", tags: ["food"], cleared: true,
      recurringRuleId: null, occurrenceKey: null, createdAt: "2026-12-19T00:00:00.000Z",
    },
  ];
  state.settings.budgetMode = true;
  state.settings.budgetMinor = 3000000;
  return state;
}

describe("v2 backup round-trip", () => {
  it("serializes and parses back to identical state", () => {
    const sample = sampleState();
    const text = serializeBackup(sample, "2026-12-19T00:00:00.000Z");
    expect(parseBackup(text)).toEqual(sample);
  });

  it("rejects non-JSON, foreign files, and wrong versions with clear errors", () => {
    expect(() => parseBackup("not json")).toThrow(/not valid JSON/);
    expect(() => parseBackup(JSON.stringify({ app: "other", version: 2, state: sampleState() }))).toThrow(/not exported/);
    expect(() => parseBackup(JSON.stringify({ app: "spending-tracker", version: 99, state: sampleState() }))).toThrow(/Unsupported backup version/);
    expect(() => parseBackup(JSON.stringify(null))).toThrow();
  });

  it("drops tampered entries (float money, bad dates) instead of importing them", () => {
    const sample = sampleState();
    const tampered = {
      app: "spending-tracker",
      version: 2,
      exportedAt: "2026-12-19T00:00:00.000Z",
      state: {
        ...sample,
        transactions: [
          sample.transactions[0],
          { ...sample.transactions[0], id: "t2", amountMinor: 12.5 },
          { ...sample.transactions[0], id: "t3", dateAD: "2025-02-29" },
          { ...sample.transactions[0], id: "t4", amountMinor: 0 },
        ],
        settings: { ...sample.settings, budgetMinor: -5 },
      },
    };
    const parsed = parseBackup(JSON.stringify(tampered));
    expect(parsed.transactions).toHaveLength(1);
    expect(parsed.settings.budgetMinor).toBe(0);
  });
});

describe("legacy v1 backup migration on import", () => {
  const v1Backup = {
    app: "kharcha-tracker-pro",
    version: 1,
    exportedAt: "2024-01-01T00:00:00.000Z",
    state: {
      transactions: [
        { id: "old1", kind: "expense", title: "Groceries", amountPaisa: 125050, category: "food", dateAD: "2024-05-01", note: "", createdAt: "" },
        { id: "old2", kind: "income", title: "Salary", amountPaisa: 5000000, category: "salary", dateAD: "2024-05-02", note: "", createdAt: "" },
      ],
      loans: [],
      wishlist: [{ id: "w1", title: "Shoes", estPaisa: 350000, bought: false, createdAt: "" }],
      budgetPaisa: 3000000,
    },
  };

  it("migrates v1 transactions/categories/budget into v2", () => {
    const parsed = parseBackup(JSON.stringify(v1Backup));
    expect(parsed.version).toBe(2);
    expect(parsed.transactions).toHaveLength(2);
    expect(parsed.transactions[0]).toMatchObject({
      kind: "expense", amountMinor: 125050, payee: "Groceries", dateAD: "2024-05-01", currency: "NPR",
    });
    const cat = parsed.categories.find((c) => c.id === parsed.transactions[0].categoryId);
    expect(cat?.name).toBe("food");
    expect(parsed.settings.budgetMode).toBe(true);
    expect(parsed.settings.budgetMinor).toBe(3000000);
    expect(parsed.wishlist[0].estMinor).toBe(350000);
    expect(parsed.accounts[0].currency).toBe("NPR");
  });
});

describe("parseAppState", () => {
  it("returns null for non-state shapes", () => {
    expect(parseAppState("hello")).toBeNull();
    expect(parseAppState({})).toBeNull();
    expect(parseAppState(null)).toBeNull();
  });

  it("accepts v2 defaults shape", () => {
    const parsed = parseAppState(createDefaultState());
    expect(parsed?.version).toBe(2);
    expect(parsed?.accounts.length).toBeGreaterThan(0);
  });
});
