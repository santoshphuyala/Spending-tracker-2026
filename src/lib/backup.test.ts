import { describe, expect, it } from "vitest";
import { parseBackup, serializeBackup } from "./backup";
import { parseAppState } from "./state";
import type { AppState } from "./types";

const sample: AppState = {
  transactions: [
    {
      id: "t1",
      kind: "expense",
      title: "Lunch",
      amountPaisa: 25050,
      category: "food",
      dateAD: "2026-12-19",
      note: "",
      createdAt: "2026-12-19T00:00:00.000Z",
    },
    {
      id: "t2",
      kind: "income",
      title: "Salary",
      amountPaisa: 5000000,
      category: "salary",
      dateAD: "2026-12-01",
      note: "Dec",
      createdAt: "2026-12-01T00:00:00.000Z",
    },
  ],
  loans: [
    {
      id: "l1",
      person: "Maya",
      direction: "lent",
      amountPaisa: 500000,
      dateAD: "2026-12-10",
      settled: false,
      note: "",
    },
  ],
  wishlist: [{ id: "w1", title: "Shoes", estPaisa: 350000, bought: false, createdAt: "" }],
  budgetPaisa: 3000000,
};

describe("backup round-trip", () => {
  it("serializes and parses back to identical state", () => {
    const text = serializeBackup(sample, "2026-12-19T00:00:00.000Z");
    expect(parseBackup(text)).toEqual(sample);
  });

  it("rejects non-JSON, foreign files, and wrong versions with clear errors", () => {
    expect(() => parseBackup("not json")).toThrow(/not valid JSON/);
    expect(() => parseBackup(JSON.stringify({ app: "other", version: 1, state: sample }))).toThrow(/not exported/);
    expect(() =>
      parseBackup(JSON.stringify({ app: "kharcha-tracker-pro", version: 99, state: sample })),
    ).toThrow(/Unsupported backup version/);
    expect(() => parseBackup(JSON.stringify(null))).toThrow();
  });

  it("drops tampered entries (float money, bad dates) instead of importing them", () => {
    const tampered = {
      app: "kharcha-tracker-pro",
      version: 1,
      exportedAt: "2026-12-19T00:00:00.000Z",
      state: {
        ...sample,
        transactions: [
          sample.transactions[0],
          { ...sample.transactions[1], amountPaisa: 12.5 }, // float paisa: invalid
          { ...sample.transactions[0], id: "t3", dateAD: "2025-02-29" }, // unreal date
        ],
        budgetPaisa: -5,
      },
    };
    const parsed = parseBackup(JSON.stringify(tampered));
    expect(parsed.transactions).toHaveLength(1);
    expect(parsed.budgetPaisa).toBe(0);
  });
});

describe("parseAppState", () => {
  it("returns null for non-state shapes and empty lists for partial shapes", () => {
    expect(parseAppState("hello")).toBeNull();
    expect(parseAppState({})).toBeNull();
    expect(parseAppState({ transactions: [] })).toEqual({
      transactions: [],
      loans: [],
      wishlist: [],
      budgetPaisa: 0,
    });
  });
});
