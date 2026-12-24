import type {
  ExpenseCategory,
  PersonalTransactionKind,
  PersonalWalletType,
  SplitType,
} from "@/types/database";
import { EXPENSE_CATEGORIES } from "@/lib/categories";
import { parseNonNegativeAmount, parsePositiveAmount } from "@/lib/format";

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

const VALID_WALLET_TYPES = new Set<string>(["cash", "bkash", "nagad", "bank", "savings"]);

export function validateWalletInput(input: {
  name: string;
  type: PersonalWalletType | string;
  opening_balance: string | number;
}): string | null {
  const name = input.name.trim();
  if (!name) return "ওয়ালেটের নাম লিখুন।";
  if (name.length > 60) return "ওয়ালেটের নাম সর্বোচ্চ ৬০ অক্ষরের মধ্যে হতে হবে।";
  if (!VALID_WALLET_TYPES.has(input.type)) return "সঠিক ওয়ালেটের ধরন নির্বাচন করুন।";
  const bal = parseNonNegativeAmount(input.opening_balance);
  if (bal === null || bal > MAX_AMOUNT) return "সঠিক প্রারম্ভিক ব্যালেন্স লিখুন (০ বা বেশি)।";
  return null;
}

export function validatePersonalTransactionInput(input: {
  kind: PersonalTransactionKind;
  title: string;
  purpose?: string | null;
  amount: string | number;
  fee_amount?: string | number | null;
  wallet_id: string;
  to_wallet_id?: string | null;
  occurred_on: string;
  note?: string | null;
}): string | null {
  const title = input.title.trim();
  if (!title) return "লেনদেনের বিবরণ লিখুন।";
  if (title.length > MAX_EXPENSE_TITLE) return "বিবরণ সর্বোচ্চ ১৪০ অক্ষরের মধ্যে হতে হবে।";
  if (input.purpose && input.purpose.trim().length > MAX_EXPENSE_PLACE) {
    return "কাজের বিবরণ সর্বোচ্চ ১৪০ অক্ষরের মধ্যে হতে হবে।";
  }
  const amount = parsePositiveAmount(input.amount);
  if (amount === null || amount > MAX_AMOUNT) return "সঠিক টাকার পরিমাণ লিখুন (০-এর বেশি)।";
  if (input.fee_amount !== undefined && input.fee_amount !== null && String(input.fee_amount).trim() !== "") {
    const fee = parseNonNegativeAmount(input.fee_amount);
    if (fee === null || fee > MAX_AMOUNT) return "সঠিক চার্জ/ফি লিখুন।";
  }
  if (!input.wallet_id.trim()) return "ওয়ালেট নির্বাচন করুন।";
  if (input.kind === "transfer") {
    if (!input.to_wallet_id?.trim()) return "কোন ওয়ালেটে নেবেন তা নির্বাচন করুন।";
    if (input.to_wallet_id === input.wallet_id) return "উৎস ও গন্তব্য ওয়ালেট আলাদা হতে হবে।";
  }
  if (!input.occurred_on.trim()) return "তারিখ নির্বাচন করুন।";
  if (input.note && input.note.length > MAX_NOTE) return "নোট সর্বোচ্চ ৫০০ অক্ষরের মধ্যে হতে হবে।";
  return null;
}

export function validateBreakdownBatchInput(input: {
  title: string;
  target_wallet_id: string;
  source_wallet_id?: string | null;
  initial_amount: string | number;
  fee_amount?: string | number | null;
}): string | null {
  const title = input.title.trim();
  if (!title) return "নোট বা টাকা ভাঙানোর শিরোনাম লিখুন।";
  if (title.length > MAX_EXPENSE_TITLE) return "শিরোনাম সর্বোচ্চ ১৪০ অক্ষরের মধ্যে হতে হবে।";
  if (!input.target_wallet_id.trim()) return "কোন ওয়ালেটে টাকা রাখবেন তা নির্বাচন করুন।";
  if (input.source_wallet_id && input.source_wallet_id === input.target_wallet_id) {
    return "উৎস ও গন্তব্য ওয়ালেট আলাদা হতে হবে।";
  }
  const amount = parsePositiveAmount(input.initial_amount);
  if (amount === null || amount > MAX_AMOUNT) return "ভাঙানো টাকার সঠিক পরিমাণ লিখুন।";
  if (input.fee_amount !== undefined && input.fee_amount !== null && String(input.fee_amount).trim() !== "") {
    const fee = parseNonNegativeAmount(input.fee_amount);
    if (fee === null || fee > MAX_AMOUNT) return "সঠিক চার্জের পরিমাণ লিখুন।";
  }
  return null;
}

export function validateDebtInput(input: {
  person_name: string;
  amount: string | number;
  occurred_on: string;
}): string | null {
  const name = input.person_name.trim();
  if (!name) return "ব্যক্তির নাম লিখুন।";
  if (name.length > MAX_FRIEND_NAME) return "নাম সর্বোচ্চ ৬০ অক্ষরের মধ্যে হতে হবে।";
  const amount = parsePositiveAmount(input.amount);
  if (amount === null || amount > MAX_AMOUNT) return "সঠিক টাকার পরিমাণ লিখুন (০-এর বেশি)।";
  if (!input.occurred_on.trim()) return "তারিখ নির্বাচন করুন।";
  return null;
}

export function validateRecurringBillInput(input: {
  title: string;
  amount: string | number;
  wallet_id: string;
  next_due_on: string;
}): string | null {
  if (!input.title.trim()) return "বিল বা সাবস্ক্রিপশনের নাম লিখুন।";
  const amount = parsePositiveAmount(input.amount);
  if (amount === null || amount > MAX_AMOUNT) return "সঠিক বিলের পরিমাণ লিখুন।";
  if (!input.wallet_id.trim()) return "ওয়ালেট নির্বাচন করুন।";
  if (!input.next_due_on.trim()) return "পরিশোধের তারিখ দিন।";
  return null;
}

export function validateSavingsGoalInput(input: {
  title: string;
  target_amount: string | number;
  saved_amount?: string | number | null;
}): string | null {
  if (!input.title.trim()) return "জমানোর লক্ষ্যের নাম লিখুন।";
  const target = parsePositiveAmount(input.target_amount);
  if (target === null || target > MAX_AMOUNT) return "সঠিক লক্ষ্যমাত্রা লিখুন (০-এর বেশি)।";
  if (input.saved_amount !== undefined && input.saved_amount !== null && String(input.saved_amount).trim() !== "") {
    const saved = parseNonNegativeAmount(input.saved_amount);
    if (saved === null || saved > MAX_AMOUNT) return "সঠিক জমানো পরিমাণ লিখুন।";
  }
  return null;
}
