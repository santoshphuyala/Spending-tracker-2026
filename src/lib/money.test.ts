import { describe, expect, it } from "vitest";
import { evaluateAmountExpression, formatMinor, formatPaisa, parseAmountExpressionToMinor, parseAmountToPaisa, rupeesToPaisa } from "./money";

describe("parseAmountToPaisa", () => {
  it("parses plain and grouped rupee strings exactly", () => {
    expect(parseAmountToPaisa("500")).toBe(50000);
    expect(parseAmountToPaisa("1,250.50")).toBe(125050);
    expect(parseAmountToPaisa("1,00,000")).toBe(10000000);
    expect(parseAmountToPaisa(" 250.5 ")).toBe(25050);
  });

  it("accepts common currency prefixes", () => {
    expect(parseAmountToPaisa("रू 500")).toBe(50000);
    expect(parseAmountToPaisa("Rs. 500")).toBe(50000);
    expect(parseAmountToPaisa("NPR 500")).toBe(50000);
  });

  it("replaces float error: 0.10 + 0.20 is exactly 30 paisa", () => {
    const a = parseAmountToPaisa("0.10");
    const b = parseAmountToPaisa("0.20");
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect((a ?? 0) + (b ?? 0)).toBe(30);
  });

  it.each(["", "abc", "-5", "10.999", "0", "0.00", "1.2.3", "रू", "12x"])(
    "rejects %j",
    (input) => {
      expect(parseAmountToPaisa(input)).toBeNull();
    },
  );
});

describe("formatPaisa", () => {
  it("formats whole rupees without decimals and paisa with two decimals", () => {
    expect(formatPaisa(50000)).toBe("रू 500");
    expect(formatPaisa(125050)).toBe("रू 1,250.50");
    expect(formatPaisa(5)).toBe("रू 0.05");
  });

  it("uses lakh grouping for large amounts", () => {
    expect(formatPaisa(10000000)).toBe("रू 1,00,000");
  });

  it("formats negatives and rejects non-integers", () => {
    expect(formatPaisa(-25050)).toBe("-रू 250.50");
    expect(() => formatPaisa(10.5)).toThrow();
  });
});

describe("rupeesToPaisa (legacy boundary)", () => {
  it("rounds float rupees to nearest paisa and rejects invalid input", () => {
    expect(rupeesToPaisa(19.99)).toBe(1999);
    expect(rupeesToPaisa(0)).toBeNull();
    expect(rupeesToPaisa(-3)).toBeNull();
    expect(rupeesToPaisa(Number.NaN)).toBeNull();
  });
});

describe("amount expressions (calculator entry)", () => {
  it("evaluates + - * / and parentheses", () => {
    expect(evaluateAmountExpression("250+50")).toBe(300);
    expect(evaluateAmountExpression("1,250.50 - 200")).toBe(1050.5);
    expect(evaluateAmountExpression("(30+70)*2")).toBe(200);
    expect(evaluateAmountExpression("100/4")).toBe(25);
    expect(evaluateAmountExpression("-500")).toBe(-500);
    expect(evaluateAmountExpression("रू 500+250.50")).toBe(750.5);
  });

  it("converts to signed minor units and rejects invalid input", () => {
    expect(parseAmountExpressionToMinor("250+50")).toBe(30000);
    expect(parseAmountExpressionToMinor("-500")).toBe(-50000); // refund
    expect(parseAmountExpressionToMinor("10.999")).toBe(1100); // rounded at boundary
    expect(parseAmountExpressionToMinor("abc")).toBeNull();
    expect(parseAmountExpressionToMinor("10/0")).toBeNull();
    expect(parseAmountExpressionToMinor("((250)")).toBeNull();
    expect(parseAmountExpressionToMinor("")).toBeNull();
    expect(parseAmountExpressionToMinor("0")).toBeNull();
    expect(parseAmountExpressionToMinor("1++2")).toBe(300); // unary plus after binary plus
  });
});

describe("formatMinor multi-currency", () => {
  it("formats NPR like formatPaisa and other currencies with symbols", () => {
    expect(formatMinor(50000, "NPR")).toBe("रू 500");
    expect(formatMinor(125050, "USD")).toBe("$1,250.50");
    expect(formatMinor(-50000, "EUR")).toBe("-€500");
    expect(formatMinor(10000000, "INR")).toBe("₹ 1,00,000");
  });
});
