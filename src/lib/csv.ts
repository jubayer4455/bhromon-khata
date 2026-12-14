import { getCategoryMeta } from "@/lib/categories";
import { computeTripLedger, FUND_DISPLAY_NAME } from "@/lib/balances";
import { saveOrShareTextFile } from "@/lib/export-file";
import type { TripBundle } from "@/types/database";

function csvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function csvRow(cells: Array<string | number | null | undefined>): string {
  return cells.map(csvCell).join(",");
}

export function buildTripCsv(bundle: TripBundle): string {
  const friendMap = new Map(bundle.friends.map((f) => [f.id, f.name]));
  const sharesByExpense = new Map<string, Array<{ name: string; amount: number }>>();

  for (const s of bundle.shares) {
    const arr = sharesByExpense.get(s.expense_id) ?? [];
    arr.push({
      name: friendMap.get(s.friend_id) ?? "অজানা",
      amount: s.share_amount,
    });
    sharesByExpense.set(s.expense_id, arr);
  }

  const splitLabel = (type: string): string => {
    if (type === "equal") return "সবাই সমান";
    if (type === "selected") return "নির্বাচিতরা";
    if (type === "percentage") return "শতাংশ (%)";
    if (type === "ratio") return "অংশ (অনুপাত)";
    return "নিজের মতো";
  };

  const lines: string[] = [];
  lines.push(csvRow(["ভ্রমণ খাতা — সম্পূর্ণ হিসাব"]));
  lines.push(csvRow(["ভ্রমণ", bundle.trip.title]));
  if (bundle.trip.destination) {
    lines.push(csvRow(["গন্তব্য", bundle.trip.destination]));
  }
  lines.push(csvRow(["শুরু", bundle.trip.start_date ?? "-", "শেষ", bundle.trip.end_date ?? "-"]));
  lines.push("");

  lines.push(csvRow(["=== খরচের তালিকা ==="]));
  lines.push(
    csvRow([
      "তারিখ",
      "বিবরণ",
      "স্থান",
      "ধরন",
      "পরিশোধকারী",
      "ভাগ পদ্ধতি",
      "টাকা (BDT)",
      "কার ভাগে কত",
      "নোট",
    ])
  );

  for (const exp of bundle.expenses) {
    const payer =
      exp.paid_by === "fund" ? FUND_DISPLAY_NAME : (friendMap.get(exp.paid_by) ?? "অজানা");
    const shareDetails = (sharesByExpense.get(exp.id) ?? [])
      .map((s) => `${s.name}: ${s.amount}`)
      .join(" | ");
    lines.push(
      csvRow([
        exp.spent_on,
        exp.title,
        exp.place ?? "",
        getCategoryMeta(exp.category).label,
        payer,
        splitLabel(exp.split_type),
        exp.amount,
        shareDetails,
        exp.note ?? "",
      ])
    );
  }

  lines.push("");
  lines.push(csvRow(["=== বন্ধুদের জমার তালিকা ==="]));
  lines.push(csvRow(["তারিখ", "বন্ধু", "টাকা (BDT)", "নোট"]));

  for (const c of bundle.contributions) {
    lines.push(
      csvRow([c.received_on, friendMap.get(c.friend_id) ?? "অজানা", c.amount, c.note ?? ""])
    );
  }

  const ledger = computeTripLedger({
    friends: bundle.friends,
    expenses: bundle.expenses,
    shares: bundle.shares,
    contributions: bundle.contributions,
    settlements: bundle.settlements,
  });

  lines.push("");
  lines.push(csvRow(["=== বন্ধুদের ব্যালেন্স সারসংক্ষেপ ==="]));
  lines.push(csvRow(["বন্ধু", "দিয়েছে", "ভাগের খরচ", "মীমাংসা", "ব্যালেন্স"]));
  for (const fb of ledger.friendBalances) {
    lines.push(csvRow([fb.friend.name, fb.gave, fb.share, fb.settled, fb.balance]));
  }
  lines.push(csvRow(["ট্রিপ ফান্ড (হাতে আছে / ঘাটতি)", "", "", "", ledger.cashInHand]));

  return "\uFEFF" + lines.join("\r\n");
}

export async function downloadTripCsv(bundle: TripBundle): Promise<"native-share" | "web-download"> {
  const csv = buildTripCsv(bundle);
  const safeName = bundle.trip.title.trim().replace(/[\\/:*?"<>|]+/g, "-") || "vromon-khata";
  return saveOrShareTextFile({
    filename: `${safeName}-hisab.csv`,
    content: csv,
    mimeType: "text/csv;charset=utf-8;",
    shareTitle: `${bundle.trip.title} — CSV হিসাব`,
  });
}
