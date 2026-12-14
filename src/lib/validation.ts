import type { ExpenseCategory, SplitType } from "@/types/database";
import { EXPENSE_CATEGORIES } from "@/lib/categories";
import { parsePositiveAmount } from "@/lib/format";

export const MAX_TRIP_TITLE = 120;
export const MAX_DESTINATION = 120;
export const MAX_FRIEND_NAME = 60;
export const MAX_FRIEND_PHONE = 30;
export const MAX_EXPENSE_TITLE = 140;
export const MAX_EXPENSE_PLACE = 140;
export const MAX_NOTE = 500;
export const MAX_AMOUNT = 100_000_000;

const VALID_CATEGORIES = new Set<string>(EXPENSE_CATEGORIES.map((c) => c.id));
const VALID_SPLIT_TYPES = new Set<string>(["equal", "selected", "custom", "percentage", "ratio"]);

export interface TripInput {
  title: string;
  destination?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  budget?: string | number | null;
  friendNames?: string[];
}

export function validateTripInput(input: TripInput): string | null {
  const title = input.title.trim();
  if (!title) return "ভ্রমণের নাম লিখুন।";
  if (title.length > MAX_TRIP_TITLE) {
    return "ভ্রমণের নাম সর্বোচ্চ ১২০ অক্ষরের মধ্যে হতে হবে।";
  }

  const destination = (input.destination ?? "").trim();
  if (destination.length > MAX_DESTINATION) {
    return "গন্তব্যের নাম সর্বোচ্চ ১২০ অক্ষরের মধ্যে হতে হবে।";
  }

  if (input.start_date && input.end_date && input.end_date < input.start_date) {
    return "শেষের তারিখ শুরুর তারিখের আগে হতে পারবে না।";
  }

  if (input.budget !== undefined && input.budget !== null && String(input.budget).trim() !== "") {
    const parsedBudget = parsePositiveAmount(input.budget);
    if (parsedBudget === null || parsedBudget > MAX_AMOUNT) {
      return "সঠিক বাজেটের পরিমাণ লিখুন (০-এর বেশি)।";
    }
  }

  if (input.friendNames) {
    for (const rawName of input.friendNames) {
      const n = rawName.trim();
      if (n.length > MAX_FRIEND_NAME) {
        return `বন্ধুর নাম "${n.slice(0, 15)}…" সর্বোচ্চ ৬০ অক্ষরের মধ্যে হতে হবে।`;
      }
    }
  }

  return null;
}

export function validateFriendInput(
  name: string,
  phone?: string | null,
  existingNames: string[] = []
): string | null {
  const trimmed = name.trim();
  if (!trimmed) return "বন্ধুর নাম লিখুন।";
  if (trimmed.length > MAX_FRIEND_NAME) {
    return "বন্ধুর নাম সর্বোচ্চ ৬০ অক্ষরের মধ্যে হতে হবে।";
  }
  const normalized = trimmed.toLowerCase();
  if (existingNames.some((e) => e.trim().toLowerCase() === normalized)) {
    return "এই নামে একজন বন্ধু ইতিমধ্যে যোগ করা আছে।";
  }

  const trimmedPhone = (phone ?? "").trim();
  if (trimmedPhone.length > MAX_FRIEND_PHONE) {
    return "ফোন নম্বর সর্বোচ্চ ৩০ অক্ষরের মধ্যে হতে হবে।";
  }

  return null;
}

export interface ExpenseValidationInput {
  title: string;
  place?: string | null;
  category: ExpenseCategory | string;
  amount: string | number;
  paid_by: string;
  split_type: SplitType | string;
  spent_on: string;
  note?: string | null;
  shares: Array<{ friend_id: string; share_amount: number }>;
}

export function validateExpenseInput(input: ExpenseValidationInput): string | null {
  const title = input.title.trim();
  if (!title) return "খরচের বিবরণ লিখুন।";
  if (title.length > MAX_EXPENSE_TITLE) {
    return "খরচের বিবরণ সর্বোচ্চ ১৪০ অক্ষরের মধ্যে হতে হবে।";
  }

  const place = (input.place ?? "").trim();
  if (place.length > MAX_EXPENSE_PLACE) {
    return "খরচের স্থান সর্বোচ্চ ১৪০ অক্ষরের মধ্যে হতে হবে।";
  }

  if (!VALID_CATEGORIES.has(input.category)) {
    return "সঠিক খরচের ধরন নির্বাচন করুন।";
  }

  const amount = parsePositiveAmount(input.amount);
  if (amount === null || amount > MAX_AMOUNT) {
    return "সঠিক টাকার পরিমাণ লিখুন (০-এর বেশি)।";
  }

  if (!input.paid_by.trim()) {
    return "কে টাকা দিয়েছেন তা নির্বাচন করুন।";
  }

  if (!VALID_SPLIT_TYPES.has(input.split_type)) {
    return "সঠিক ভাগ করার পদ্ধতি নির্বাচন করুন।";
  }

  if (!input.spent_on.trim()) {
    return "খরচের তারিখ নির্বাচন করুন।";
  }

  if (input.note && input.note.length > MAX_NOTE) {
    return "নোট সর্বোচ্চ ৫০০ অক্ষরের মধ্যে হতে হবে।";
  }

  if (!input.shares || input.shares.length === 0) {
    return "অন্তত একজন বন্ধুকে খরচের ভাগে নির্বাচন করুন।";
  }

  let sum = 0;
  for (const s of input.shares) {
    if (!Number.isFinite(s.share_amount) || s.share_amount < 0) {
      return "কারো ভাগের পরিমাণ ঋণাত্মক হতে পারবে না।";
    }
    sum += s.share_amount;
  }

  if (Math.abs(Math.round(sum * 100) - Math.round(amount * 100)) > 1) {
    return "সবার ভাগের যোগফল মোট খরচের সমান হতে হবে।";
  }

  return null;
}

export function validateContributionInput(input: {
  friend_id: string;
  amount: string | number;
  received_on: string;
  note?: string | null;
}): string | null {
  if (!input.friend_id.trim()) {
    return "বন্ধু নির্বাচন করুন।";
  }
  const amount = parsePositiveAmount(input.amount);
  if (amount === null || amount > MAX_AMOUNT) {
    return "সঠিক জমার পরিমাণ লিখুন (০-এর বেশি)।";
  }
  if (!input.received_on.trim()) {
    return "জমার তারিখ নির্বাচন করুন।";
  }
  if (input.note && input.note.length > MAX_NOTE) {
    return "নোট সর্বোচ্চ ৫০০ অক্ষরের মধ্যে হতে হবে।";
  }
  return null;
}
