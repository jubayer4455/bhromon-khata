import type { PersonalCategory, PersonalTransactionKind, PersonalWalletType } from "@/types/database";

export interface ParsedSmsResult {
  walletType: PersonalWalletType;
  kind: PersonalTransactionKind;
  suggestBreakdown: boolean;
  amount: number;
  fee: number;
  title: string;
  category: PersonalCategory;
  trxId: string | null;
  note: string;
}

function toAsciiNumber(raw: string): number {
  const bn = "০১২৩৪৫৬৭৮৯";
  const normalized = raw
    .replace(/[০-৯]/g, (d) => String(bn.indexOf(d)))
    .replace(/,/g, "")
    .trim();
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
}

function extractAmountAfter(text: string, pattern: RegExp): number {
  const match = text.match(pattern);
  if (!match || !match[1]) return 0;
  return toAsciiNumber(match[1]);
}

export function parseFinancialSms(rawText: string): ParsedSmsResult | null {
  const text = rawText.replace(/\s+/g, " ").trim();
  if (!text) return null;

  const lower = text.toLowerCase();

  let walletType: PersonalWalletType = "bank";
  if (lower.includes("bkash") || lower.includes("বিকাশ")) {
    walletType = "bkash";
  } else if (lower.includes("nagad") || lower.includes("নগদ")) {
    walletType = "nagad";
  } else if (lower.includes("rocket") || lower.includes("dbbl")) {
    walletType = "bank";
  }

  // Extract main amount (supports Tk 5,000.00 / BDT 5000 / ৳500)
  const amount =
    extractAmountAfter(text, /(?:cash out|cash in|received|send money|payment|debited|credited|paid|amount|tk|bdt|৳)\s*(?:tk|bdt|৳|:)?\s*([\d০-৯,]+(?:\.[\d০-৯]+)?)/i) ||
    extractAmountAfter(text, /(?:tk|bdt|৳)\s*([\d০-৯,]+(?:\.[\d০-৯]+)?)/i);

  if (amount <= 0) return null;

  const fee = extractAmountAfter(
    text,
    /(?:fee|charge|চার্জ|ফি)\s*(?:tk|bdt|৳|:)?\s*([\d০-৯,]+(?:\.[\d০-৯]+)?)/i
  );

  const trxMatch = text.match(/(?:trxid|txn\s*id|txnid|trx)\s*[:#]?\s*([A-Z0-9]{6,20})/i);
  const trxId = trxMatch?.[1] ?? null;

  const noteParts = ["SMS থেকে যুক্ত"];
  if (trxId) noteParts.push(`TrxID: ${trxId}`);
  const note = noteParts.join(" · ");

  // Cash Out → transfer to cash + suggest breakdown batch
  if (lower.includes("cash out") || lower.includes("cash-out") || lower.includes("ক্যাশ আউট")) {
    const provider = walletType === "nagad" ? "নগদ" : "বিকাশ";
    return {
      walletType,
      kind: "transfer",
      suggestBreakdown: true,
      amount: Math.round(amount * 100) / 100,
      fee: Math.round(fee * 100) / 100,
      title: `${provider} থেকে ক্যাশ-আউট`,
      category: "cashout",
      trxId,
      note,
    };
  }

  // Income / Cash In / Received / Credited
  if (
    lower.includes("you have received") ||
    lower.includes("cash in") ||
    lower.includes("cash-in") ||
    lower.includes("credited") ||
    lower.includes("deposited") ||
    lower.includes("পেয়েছেন")
  ) {
    const fromMatch = text.match(/(?:from|by)\s+([A-Za-z0-9\s._+-]{2,32}?)(?:\.|,|fee|balance|trx|ref|$)/i);
    const fromName = fromMatch?.[1]?.trim();
    return {
      walletType,
      kind: "income",
      suggestBreakdown: false,
      amount: Math.round(amount * 100) / 100,
      fee: 0,
      title: fromName ? `${fromName} থেকে জমা` : "SMS থেকে আয় / জমা",
      category: "other",
      trxId,
      note,
    };
  }

  // Merchant Payment / Send Money / Debited
  const toMatch = text.match(/(?:to|at)\s+([A-Za-z0-9\s._+-]{2,32}?)(?:\.|,|fee|charge|balance|trx|ref|$)/i);
  const targetName = toMatch?.[1]?.trim();

  if (lower.includes("send money") || lower.includes("সেন্ড মানি")) {
    return {
      walletType,
      kind: "expense",
      suggestBreakdown: false,
      amount: Math.round(amount * 100) / 100,
      fee: Math.round(fee * 100) / 100,
      title: targetName ? `সেন্ড মানি (${targetName})` : "সেন্ড মানি",
      category: "other",
      trxId,
      note,
    };
  }

  if (lower.includes("payment") || lower.includes("paid") || lower.includes("debited") || lower.includes("purchase")) {
    return {
      walletType,
      kind: "expense",
      suggestBreakdown: false,
      amount: Math.round(amount * 100) / 100,
      fee: Math.round(fee * 100) / 100,
      title: targetName ? `${targetName} পেমেন্ট` : "পেমেন্ট খরচ",
      category: "shopping",
      trxId,
      note,
    };
  }

  return {
    walletType,
    kind: "expense",
    suggestBreakdown: false,
    amount: Math.round(amount * 100) / 100,
    fee: Math.round(fee * 100) / 100,
    title: "SMS লেনদেন",
    category: "other",
    trxId,
    note,
  };
}
