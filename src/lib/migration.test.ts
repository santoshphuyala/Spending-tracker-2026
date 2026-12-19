import { describe, expect, it } from "vitest";
import { mapLegacyRecord } from "./migration";

describe("mapLegacyRecord", () => {
  it("maps a typical legacy float-rupee record", () => {
    const mapped = mapLegacyRecord(
      { id: 7, title: "Groceries", amount: 1250.5, type: "expense", date: "2024-05-01", category: "food" },
      0,
    );
    expect(mapped).toMatchObject({
      kind: "expense",
      title: "Groceries",
      amountPaisa: 125050,
      dateAD: "2024-05-01",
      category: "food",
    });
    expect(mapped?.id).toBe("legacy-7");
  });

  it("maps PascalCase-ish variants and string amounts", () => {
    const mapped = mapLegacyRecord(
      { name: "Salary", amount: "50,000", kind: "income", createdAt: "2024-04-14T00:00:00.000Z" },
      3,
    );
    expect(mapped).toMatchObject({ kind: "income", title: "Salary", amountPaisa: 5000000, dateAD: "2024-04-14" });
    expect(mapped?.id).toBe("legacy-3");
  });

  it("prefers integer amountPaisa when present", () => {
    const mapped = mapLegacyRecord({ title: "Tea", amountPaisa: 3000, dateAD: "2024-01-01" }, 1);
    expect(mapped?.amountPaisa).toBe(3000);
  });

  it.each([
    [{ title: "No amount", date: "2024-01-01" }],
    [{ title: "Bad date", amount: 100, date: "not-a-date" }],
    [{ amount: 100, date: "2024-01-01" }],
    [{ title: "Negative", amount: -50, date: "2024-01-01" }],
    ["a string"],
    [null],
    [42],
  ])("skips unusable record %j", (record) => {
    expect(mapLegacyRecord(record, 0)).toBeNull();
  });
});
