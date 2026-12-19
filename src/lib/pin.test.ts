import { describe, expect, it } from "vitest";
import { hashPin, isValidPinFormat, newPinSalt, verifyPin } from "./pin";

describe("PIN lock helpers", () => {
  it("validates PIN format (4-6 digits)", () => {
    expect(isValidPinFormat("1234")).toBe(true);
    expect(isValidPinFormat("123456")).toBe(true);
    expect(isValidPinFormat("123")).toBe(false);
    expect(isValidPinFormat("1234567")).toBe(false);
    expect(isValidPinFormat("12a4")).toBe(false);
  });

  it("hashes deterministically per salt and verifies", async () => {
    const salt = newPinSalt();
    expect(salt).toMatch(/^[0-9a-f]{32}$/);
    const hash = await hashPin("1234", salt);
    expect(await verifyPin("1234", salt, hash)).toBe(true);
    expect(await verifyPin("9999", salt, hash)).toBe(false);
    expect(await hashPin("1234", newPinSalt())).not.toBe(hash);
  });
});
