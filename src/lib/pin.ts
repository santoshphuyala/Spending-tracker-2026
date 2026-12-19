/**
 * Optional PIN lock helpers.
 *
 * The PIN is never stored: only a per-install random salt and
 * SHA-256(salt + pin) hex. Verification recomputes and compares.
 * Falls back to a simple FNV-1a hash on non-secure contexts where
 * crypto.subtle is unavailable (local lock only — not a substitute
 * for device encryption; documented as such in Settings).
 */

function toHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function newPinSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `fnv:${hash.toString(16).padStart(8, "0")}`;
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const material = `${salt}:${pin}`;
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(material),
    );
    return `sha256:${toHex(new Uint8Array(digest))}`;
  }
  return fnv1a(material);
}

export async function verifyPin(
  pin: string,
  salt: string,
  expectedHash: string,
): Promise<boolean> {
  return (await hashPin(pin, salt)) === expectedHash;
}

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4,6}$/.test(pin);
}
