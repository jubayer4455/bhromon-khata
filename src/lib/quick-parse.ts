import { normalizeDigits } from "@/lib/format";
import type {
  ExpenseCategory,
  PersonalCategory,
  PersonalTransactionKind,
  PersonalWallet,
  TripFriend,
} from "@/types/database";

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

export interface ParsedQuickPersonal {
  title?: string;
  amount?: number;
  kind?: PersonalTransactionKind;
  category?: PersonalCategory;
  walletId?: string;
}

const PERSONAL_KEYWORDS: Array<{ category: PersonalCategory; keywords: string[] }> = [
  {
    category: "groceries",
    keywords: ["কাঁচাবাজার", "বাজার", "মাছ", "মাংস", "সবজি", "চাল", "ডাল", "তেল", "grocery", "bazar"],
  },
  {
    category: "food",
    keywords: ["নাস্তা", "খাবার", "দুপুরের", "রাতের", "বিরিয়ানি", "চা", "কফি", "রেস্টুরেন্ট", "হোটেল", "ভাত", "lunch", "dinner", "tea"],
  },
  {
    category: "transport",
    keywords: ["রিকশা", "অটো", "সিএনজি", "বাস", "মেট্রো", "উবার", "পাঠাও", "ভাড়া", "তেল", "cng", "bus", "uber", "metro"],
  },
  {
    category: "bills",
    keywords: ["বিল", "ওয়াইফাই", "ইন্টারনেট", "বিদ্যুৎ", "কারেন্ট", "গ্যাস", "পানি", "রিচার্জ", "মোবাইল", "wifi", "recharge", "bill"],
  },
  {
    category: "health",
    keywords: ["ওষুধ", "ডাক্তার", "ফার্মেসি", "হাসপাতাল", "মেডিকেল", "চিকিৎসা", "medicine", "doctor"],
  },
  {
    category: "education",
    keywords: ["বই", "খাতা", "কলম", "কোর্স", "টিউশন", "ভর্তি", "কলেজ", "ভার্সিটি", "book", "course"],
  },
  {
    category: "family",
    keywords: ["বাসা", "বাড়ি", "আম্মু", "আব্বু", "মা-বাবা", "বাবা", "পরিবার", "সংসার", "family", "rent"],
  },
  {
    category: "salary",
    keywords: ["বেতন", "স্যালারি", "বোনাস", "পেমেন্ট", "salary", "bonus"],
  },
  {
    category: "freelance",
    keywords: ["ফ্রিল্যান্স", "প্রজেক্ট", "ব্যবসা", "বিক্রি", "freelance", "client", "income"],
  },
  {
    category: "cashout",
    keywords: ["ক্যাশ-আউট", "ক্যাশ আউট", "ভাঙানো", "ভাঙা", "cashout"],
  },
  {
    category: "shopping",
    keywords: ["কেনাকাটা", "জামা", "জুতা", "শপিং", "শার্ট", "পাঞ্জাবি", "গিফট", "shopping"],
  },
];

export function parseQuickPersonalText(
  rawText: string,
  wallets: Array<Pick<PersonalWallet, "id" | "name" | "type">>
): ParsedQuickPersonal {
  const trimmed = rawText.trim();
  if (!trimmed) return {};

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

  let walletId: string | undefined;
  const lowerFull = trimmed.toLowerCase();
  for (const w of wallets) {
    const aliases: string[] = [w.name.toLowerCase()];
    if (w.type === "bkash") aliases.push("বিকাশ", "bkash");
    if (w.type === "nagad") aliases.push("নগদ", "nagad");
    if (w.type === "cash") aliases.push("ক্যাশ", "মানিব্যাগ", "হাতে", "নগদ টাকা", "cash");
    if (w.type === "bank") aliases.push("ব্যাংক", "কার্ড", "bank", "card");
    if (aliases.some((alias) => lowerFull.includes(alias))) {
      walletId = w.id;
      for (const alias of aliases) {
        const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        remaining = remaining.replace(new RegExp(`(^|\\s)${escaped}(?=\\s|$)`, "gi"), " ");
      }
      break;
    }
  }

  let kind: PersonalTransactionKind = "expense";
  if (/আয়|আয়|বেতন|স্যালারি|পেয়েছি|পেলাম|জমা|বোনাস|income|salary/i.test(lowerFull)) {
    kind = "income";
  }

  let category: PersonalCategory | undefined;
  for (const entry of PERSONAL_KEYWORDS) {
    if (entry.keywords.some((kw) => lowerFull.includes(kw.toLowerCase()))) {
      category = entry.category;
      break;
    }
  }

  const extraStrip = new Set(["আয়", "আয়", "খরচ", "থেকে", "দিয়ে", "দিয়ে", "টাকা"]);
  const title =
    remaining
      .split(/\s+/)
      .map((w) => w.trim())
      .filter((w) => w.length > 0 && !FILLER_WORDS.has(w.toLowerCase()) && !extraStrip.has(w.toLowerCase()))
      .join(" ")
      .trim() || undefined;

  return { title, amount, kind, category, walletId };
}
