const ENCRYPTED_FORMAT = "zubro_cost_encrypted_v1";

interface EncryptedBackupEnvelope {
  format: typeof ENCRYPTED_FORMAT;
  salt: string;
  iv: string;
  ciphertext: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buf = new ArrayBuffer(binary.length);
  const out = new Uint8Array(buf);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function deriveAesKey(password: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations: 100_000,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export function isEncryptedBackup(rawText: string): boolean {
  try {
    const parsed = JSON.parse(rawText) as { format?: string };
    return parsed?.format === ENCRYPTED_FORMAT;
  } catch {
    return false;
  }
}

export async function encryptBackupJson(plainJson: string, password: string): Promise<string> {
  const trimmed = password.trim();
  if (trimmed.length < 4) {
    throw new Error("পাসওয়ার্ড অন্তত ৪ অক্ষরের দিন।");
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(trimmed, salt);
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(plainJson)
  );
  const envelope: EncryptedBackupEnvelope = {
    format: ENCRYPTED_FORMAT,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
  };
  return JSON.stringify(envelope);
}

export async function decryptBackupJson(envelopeJson: string, password: string): Promise<string> {
  const parsed = JSON.parse(envelopeJson) as EncryptedBackupEnvelope;
  if (parsed?.format !== ENCRYPTED_FORMAT || !parsed.salt || !parsed.iv || !parsed.ciphertext) {
    throw new Error("এনক্রিপ্টেড ব্যাকআপ ফাইলটি সঠিক নয়।");
  }
  try {
    const key = await deriveAesKey(password.trim(), base64ToBytes(parsed.salt));
    const plainBuffer = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64ToBytes(parsed.iv) },
      key,
      base64ToBytes(parsed.ciphertext)
    );
    return new TextDecoder().decode(plainBuffer);
  } catch {
    throw new Error("পাসওয়ার্ড সঠিক নয় অথবা ব্যাকআপ ফাইলটি ক্ষতিগ্রস্ত হয়েছে।");
  }
}
