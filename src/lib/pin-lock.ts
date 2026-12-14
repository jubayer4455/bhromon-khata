const PIN_STORAGE_KEY = "bhromon_khata_pin_hash_v1";
const SESSION_UNLOCK_KEY = "bhromon_khata_pin_unlocked_v1";

function fallbackHash(pin: string): string {
  const input = `bhromon-salt:${pin}:khata-2026`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `v1:${(h1 >>> 0).toString(16)}:${(h2 >>> 0).toString(16)}`;
}

export async function hashPin(pin: string): Promise<string> {
  const normalized = pin.trim();
  if (typeof crypto !== "undefined" && crypto.subtle && typeof TextEncoder !== "undefined") {
    try {
      const data = new TextEncoder().encode(`bhromon-khata:${normalized}:device-lock`);
      const digest = await crypto.subtle.digest("SHA-256", data);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      return `sha256:${hex}`;
    } catch {
      return fallbackHash(normalized);
    }
  }
  return fallbackHash(normalized);
}

export function isPinLockEnabled(): boolean {
  try {
    return Boolean(localStorage.getItem(PIN_STORAGE_KEY));
  } catch {
    return false;
  }
}

export function isSessionUnlocked(): boolean {
  if (!isPinLockEnabled()) return true;
  try {
    return sessionStorage.getItem(SESSION_UNLOCK_KEY) === "1";
  } catch {
    return false;
  }
}

export async function enablePinLock(pin: string): Promise<void> {
  if (!/^\d{4}$/.test(pin)) {
    throw new Error("৪ সংখ্যার ইংরেজি ডিজিটে পিন দিন।");
  }
  const hashed = await hashPin(pin);
  localStorage.setItem(PIN_STORAGE_KEY, hashed);
  try {
    sessionStorage.setItem(SESSION_UNLOCK_KEY, "1");
  } catch {
    // ignore
  }
}

export async function verifyPin(pin: string): Promise<boolean> {
  const stored = localStorage.getItem(PIN_STORAGE_KEY);
  if (!stored) return true;
  const candidate = await hashPin(pin);
  const ok = candidate === stored;
  if (ok) {
    try {
      sessionStorage.setItem(SESSION_UNLOCK_KEY, "1");
    } catch {
      // ignore
    }
  }
  return ok;
}

export function disablePinLock(): void {
  localStorage.removeItem(PIN_STORAGE_KEY);
  try {
    sessionStorage.removeItem(SESSION_UNLOCK_KEY);
  } catch {
    // ignore
  }
}

export function lockCurrentSession(): void {
  try {
    sessionStorage.removeItem(SESSION_UNLOCK_KEY);
  } catch {
    // ignore
  }
}
