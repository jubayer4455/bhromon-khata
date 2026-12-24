import { todayIsoDate } from "@/lib/format";
import type { PersonalCategory, PersonalTransactionKind, PersonalWallet } from "@/types/database";

export interface ImportedCsvRow {
  occurred_on: string;
  kind: PersonalTransactionKind;
  title: string;
  amount: number;
  fee_amount: number;
  category: PersonalCategory;
  wallet_id: string;
  note: string | null;
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeDate(raw: string): string {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const dm = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dm) {
    return `${dm[3]}-${dm[2].padStart(2, "0")}-${dm[1].padStart(2, "0")}`;
  }
  return todayIsoDate();
}

function normalizeNumber(raw: string | undefined): number {
  if (!raw) return 0;
  const bn = "০১২৩৪৫৬৭৮৯";
  const cleaned = raw
    .replace(/[০-৯]/g, (d) => String(bn.indexOf(d)))
    .replace(/[৳,$\s]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

export function parsePersonalCsv(csvText: string, wallets: PersonalWallet[]): ImportedCsvRow[] {
  const cleanText = csvText.replace(/^\uFEFF/, "").trim();
  if (!cleanText) return [];
  const lines = cleanText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const findIdx = (keywords: string[]) =>
    headers.findIndex((h) => keywords.some((k) => h.includes(k)));

  const dateIdx = findIdx(["date", "তারিখ"]);
  const kindIdx = findIdx(["type", "kind", "ধরন"]);
  const titleIdx = findIdx(["title", "description", "বিবরণ", "শিরোনাম", "name", "memo"]);
  const amountIdx = findIdx(["amount", "টাকা", "পরিমাণ", "debit", "value"]);
  const feeIdx = findIdx(["fee", "charge", "চার্জ", "ফি"]);
  const walletIdx = findIdx(["wallet", "account", "ওয়ালেট", "অ্যাকাউন্ট"]);
  const noteIdx = findIdx(["note", "নোট", "মন্তব্য"]);

  const fallbackWalletId = wallets[0]?.id ?? "";
  if (!fallbackWalletId) return [];

  const rows: ImportedCsvRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const rawAmt = amountIdx >= 0 ? normalizeNumber(cols[amountIdx]) : normalizeNumber(cols[1]);
    if (rawAmt === 0) continue;

    const kindRaw = (kindIdx >= 0 ? cols[kindIdx] : "").toLowerCase();
    let kind: PersonalTransactionKind = rawAmt < 0 ? "expense" : "expense";
    if (kindRaw.includes("income") || kindRaw.includes("আয়") || kindRaw.includes("জমা") || kindRaw.includes("credit")) {
      kind = "income";
    } else if (kindRaw.includes("transfer") || kindRaw.includes("ট্রান্সফার")) {
      kind = "transfer";
    }

    const walletRaw = (walletIdx >= 0 ? cols[walletIdx] : "").toLowerCase();
    const matchedWallet = wallets.find(
      (w) =>
        walletRaw &&
        (w.name.toLowerCase().includes(walletRaw) || walletRaw.includes(w.type))
    );

    const title = (titleIdx >= 0 ? cols[titleIdx] : cols[2])?.trim() || "CSV এন্ট্রি";
    rows.push({
      occurred_on: normalizeDate(dateIdx >= 0 ? (cols[dateIdx] ?? "") : (cols[0] ?? "")),
      kind,
      title: title.slice(0, 120),
      amount: Math.abs(Math.round(rawAmt * 100) / 100),
      fee_amount: feeIdx >= 0 ? Math.max(0, normalizeNumber(cols[feeIdx])) : 0,
      category: kind === "income" ? "other" : "other",
      wallet_id: matchedWallet?.id ?? fallbackWalletId,
      note: noteIdx >= 0 ? cols[noteIdx]?.trim() || null : "CSV ইমপোর্ট",
    });
  }

  return rows;
}
