import { normalizeDigits } from "@/lib/format";
import type { ExpenseCategory, TripFriend } from "@/types/database";

export interface ParsedQuickExpense {
  title?: string;
  amount?: number;
  category?: ExpenseCategory;
  paidBy?: string;
}

const CATEGORY_KEYWORDS: Array<{ category: ExpenseCategory; keywords: string[] }> = [
  {
    category: "food",
    keywords: [
      "খাবার",
      "নাস্তা",
      "সকালের",
      "দুপুরের",
      "রাতের",
      "লাঞ্চ",
      "ডিনার",
      "বিরিয়ানি",
      "মাছ",
      "ভাত",
      "চা",
      "কফি",
      "রেস্টুরেন্ট",
      "রেস্তোরাঁ",
      "বারবিকিউ",
      "bbq",
      "food",
      "lunch",
      "dinner",
      "breakfast",
      "tea",
      "coffee",
      "snack",
    ],
  },
  {
    category: "hotel",
    keywords: [
      "হোটেল",
      "রিসোর্ট",
      "কটেজ",
      "রুম",
      "থাকা",
      "hotel",
      "resort",
      "cottage",
      "room",
      "stay",
    ],
  },
  {
    category: "tickets",
    keywords: [
      "টিকিট",
      "এন্ট্রি",
      "প্যারাসেইলিং",
      "রাইড",
      "পার্ক",
      "টিকেট",
      "ticket",
      "entry",
      "pass",
    ],
  },
  {
    category: "transport",
    keywords: [
      "বাস",
      "গাড়ি",
      "চান্দের",
      "অটো",
      "সিএনজি",
      "রিকশা",
      "নৌকা",
      "ট্রলার",
      "স্পিডবোট",
      "বোট",
      "ট্রেন",
      "ফ্লাইট",
      "বাইক",
      "যাতায়াত",
      "তেল",
      "ভাড়া",
      "bus",
      "car",
      "cng",
      "boat",
      "train",
      "uber",
      "auto",
      "transport",
    ],
  },
  {
    category: "shopping",
    keywords: [
      "শপিং",
      "কেনাকাটা",
      "বাজার",
      "গিফট",
      "কমলা",
      "শুটকি",
      "আচার",
      "shopping",
      "shop",
      "gift",
    ],
  },
];

const FILLER_WORDS = new Set(["দিয়েছে", "দিল", "দিয়েছে", "টাকা", "৳", "tk", "bdt", "থেকে"]);

export function parseQuickExpenseText(
  rawText: string,
  friends: Array<Pick<TripFriend, "id" | "name">>
): ParsedQuickExpense {
  const trimmed = rawText.trim();
  if (!trimmed) return {};

  // Extract first positive numeric token (supports Bangla ০-৯ or ASCII 0-9 with commas)
  const amountRegex = /(?:৳\s*)?([০-৯0-9][০-৯0-9,]*(?:\.[০-৯0-9]{1,2})?)\s*(?:টাকা|৳|tk|bdt)?/i;
  const amountMatch = amountRegex.exec(trimmed);
  let amount: number | undefined;
  let remaining = trimmed;

  if (amountMatch) {
    const numeric = Number(normalizeDigits(amountMatch[1]));
    if (Number.isFinite(numeric) && numeric > 0) {
      amount = Math.round(numeric * 100) / 100;
      remaining = `${trimmed.slice(0, amountMatch.index)} ${trimmed.slice(
        amountMatch.index + amountMatch[0].length
      )}`;
    }
  }

  // Match friend name if mentioned in the string
  let paidBy: string | undefined;
  const sortedFriends = [...friends].sort((a, b) => b.name.length - a.name.length);
  for (const friend of sortedFriends) {
    const escaped = friend.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const friendRegex = new RegExp(`(^|\\s)${escaped}(?=\\s|$)`, "i");
    if (friendRegex.test(remaining)) {
      paidBy = friend.id;
      remaining = remaining.replace(friendRegex, " ");
      break;
    }
  }

  if (!paidBy && /ফান্ড|fund/i.test(remaining)) {
    paidBy = "fund";
    remaining = remaining.replace(/ট্রিপ\s*ফান্ড|ফান্ড|fund/gi, " ");
  }

  // Detect category by keyword scan on full input
  const lowerFull = trimmed.toLowerCase();
  let category: ExpenseCategory | undefined;
  for (const entry of CATEGORY_KEYWORDS) {
    if (entry.keywords.some((kw) => lowerFull.includes(kw.toLowerCase()))) {
      category = entry.category;
      break;
    }
  }

  // Clean up remaining text for title
  const cleanedWords = remaining
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 0 && !FILLER_WORDS.has(w.toLowerCase()));

  const title = cleanedWords.join(" ").trim() || undefined;

  return {
    title,
    amount,
    category,
    paidBy,
  };
}
