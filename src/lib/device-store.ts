import {
  clearAllIdb,
  deleteReceiptImage,
  getReceiptsMap,
  idbGetDbSnapshot,
  idbPutDbSnapshot,
  saveReceiptImage,
} from "@/lib/indexed-db";
import type {
  ChecklistCategory,
  CustomCategory,
  ExpenseCategory,
  MoneyBreakdownBatch,
  PersonalBudget,
  PersonalCategory,
  PersonalDebt,
  PersonalTransaction,
  PersonalTransactionKind,
  PersonalWallet,
  PersonalWalletType,
  PublicTripSummary,
  RecurringBill,
  SavingsGoal,
  SplitType,
  Trip,
  TripBundle,
  TripChecklistItem,
  TripContribution,
  TripExpense,
  TripExpenseShare,
  TripFriend,
  TripSettlement,
} from "@/types/database";

const STORAGE_KEY = "bhromon_khata_device_v1";
const LEGACY_DEMO_KEY = "bhromon_khata_demo_v1";
export const DEVICE_USER_ID = "device-local-user";

export interface DeviceDatabase {
  version: number;
  trips: Trip[];
  friends: TripFriend[];
  expenses: TripExpense[];
  shares: TripExpenseShare[];
  contributions: TripContribution[];
  settlements: TripSettlement[];
  checklists: TripChecklistItem[];
  wallets: PersonalWallet[];
  personal_transactions: PersonalTransaction[];
  personal_breakdowns: MoneyBreakdownBatch[];
  personal_budgets: PersonalBudget[];
  personal_debts: PersonalDebt[];
  recurring_bills: RecurringBill[];
  savings_goals: SavingsGoal[];
  custom_categories: CustomCategory[];
}

export interface PersonalBundle {
  wallets: PersonalWallet[];
  transactions: PersonalTransaction[];
  breakdowns: MoneyBreakdownBatch[];
  budgets: PersonalBudget[];
  debts: PersonalDebt[];
  bills: RecurringBill[];
  savingsGoals: SavingsGoal[];
  customCategories: CustomCategory[];
}

export type ChecklistPresetKey = "general" | "beach" | "hill" | "foreign";

export const CHECKLIST_PRESETS: Record<
  ChecklistPresetKey,
  { label: string; items: Array<{ title: string; category: ChecklistCategory }> }
> = {
  general: {
    label: "সাধারণ ট্যুর",
    items: [
      { title: "বাস / ট্রেনের টিকিট কনফার্মেশন", category: "booking" },
      { title: "হোটেল বা রিসোর্ট বুকিং যাচাই", category: "booking" },
      { title: "পাওয়ার ব্যাংক ও চার্জার নেওয়া", category: "packing" },
      { title: "এনআইডি কার্ড ও প্রয়োজনীয় ওষুধ", category: "prep" },
    ],
  },
  beach: {
    label: "সমুদ্র ও দ্বীপ",
    items: [
      { title: "জাহাজ / ট্রলারের সময়সূচি ও টিকিট", category: "booking" },
      { title: "সানস্ক্রিন, চশমা ও ওয়াটারপ্রুফ পাউচ", category: "packing" },
      { title: "বাড়তি হালকা কাপড় ও তোয়ালে", category: "packing" },
      { title: "নগদ টাকা রাখা (দ্বীপে এটিএম কম)", category: "prep" },
    ],
  },
  hill: {
    label: "পাহাড় ও ট্রেকিং",
    items: [
      { title: "স্থানীয় গাইড ও চাঁদের গাড়ি বুকিং", category: "booking" },
      { title: "ভালো গ্রিপের জুতা ও ট্রেকিং ব্যাগ", category: "packing" },
      { title: "মশা-জোঁক প্রতিরোধক ও ফাস্ট-এইড", category: "prep" },
      { title: "এনআইডি কপি (চেকপোস্টের জন্য)", category: "prep" },
    ],
  },
  foreign: {
    label: "বিদেশ ভ্রমণ",
    items: [
      { title: "পাসপোর্ট, ভিসা ও হোটেল ভাউচার প্রিন্ট", category: "prep" },
      { title: "বিমান টিকিট ও বোর্ডিং তথ্য", category: "booking" },
      { title: "ডলার / স্থানীয় মুদ্রা এনডোর্সমেন্ট", category: "prep" },
      { title: "রোমিং বা লোকাল সিম ও ইউনিভার্সাল অ্যাডাপ্টার", category: "packing" },
    ],
  },
};

function uid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function nowIso(): string {
  return new Date().toISOString();
}

function createDefaultWallets(ts: string = nowIso()): PersonalWallet[] {
  return [
    { id: uid(), name: "মানিব্যাগ (ক্যাশ)", type: "cash", opening_balance: 0, created_at: ts },
    { id: uid(), name: "বিকাশ", type: "bkash", opening_balance: 0, created_at: ts },
    { id: uid(), name: "নগদ", type: "nagad", opening_balance: 0, created_at: ts },
    { id: uid(), name: "ব্যাংক / কার্ড", type: "bank", opening_balance: 0, created_at: ts },
  ];
}

function advanceScheduleDate(iso: string, frequency: "monthly" | "weekly"): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!m) return iso;
  const year = Number(m[1]);
  const month = Number(m[2]); // 1..12
  const day = Number(m[3]);
  if (frequency === "weekly") {
    const dt = new Date(Date.UTC(year, month - 1, day + 7));
    return dt.toISOString().slice(0, 10);
  }
  const targetMonthIndex = month; // 0-based next month = month
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const nextMonthZeroBased = targetMonthIndex % 12;
  const maxDayInTarget = new Date(Date.UTC(targetYear, nextMonthZeroBased + 1, 0)).getUTCDate();
  const nextDay = Math.min(day, maxDayInTarget);
  return `${targetYear}-${String(nextMonthZeroBased + 1).padStart(2, "0")}-${String(nextDay).padStart(2, "0")}`;
}

function createEmptyDb(): DeviceDatabase {
  return {
    version: 4,
    trips: [],
    friends: [],
    expenses: [],
    shares: [],
    contributions: [],
    settlements: [],
    checklists: [],
    wallets: createDefaultWallets(),
    personal_transactions: [],
    personal_breakdowns: [],
    personal_budgets: [],
    personal_debts: [],
    recurring_bills: [],
    savings_goals: [],
    custom_categories: [],
  };
}

function normalizeDb(parsed: Partial<DeviceDatabase>): DeviceDatabase {
  const hasWallets = Array.isArray(parsed.wallets) && parsed.wallets.length > 0;
  return {
    version: 4,
    trips: Array.isArray(parsed.trips) ? parsed.trips : [],
    friends: Array.isArray(parsed.friends) ? parsed.friends : [],
    expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
    shares: Array.isArray(parsed.shares) ? parsed.shares : [],
    contributions: Array.isArray(parsed.contributions) ? parsed.contributions : [],
    settlements: Array.isArray(parsed.settlements) ? parsed.settlements : [],
    checklists: Array.isArray(parsed.checklists) ? parsed.checklists : [],
    wallets: hasWallets ? parsed.wallets! : createDefaultWallets(),
    personal_transactions: Array.isArray(parsed.personal_transactions)
      ? parsed.personal_transactions
      : [],
    personal_breakdowns: Array.isArray(parsed.personal_breakdowns) ? parsed.personal_breakdowns : [],
    personal_budgets: Array.isArray(parsed.personal_budgets) ? parsed.personal_budgets : [],
    personal_debts: Array.isArray(parsed.personal_debts) ? parsed.personal_debts : [],
    recurring_bills: Array.isArray(parsed.recurring_bills) ? parsed.recurring_bills : [],
    savings_goals: Array.isArray(parsed.savings_goals) ? parsed.savings_goals : [],
    custom_categories: Array.isArray(parsed.custom_categories) ? parsed.custom_categories : [],
  };
}

export function buildSampleTripData(): DeviceDatabase {
  const tripId = uid();
  const f1 = uid();
  const f2 = uid();
  const f3 = uid();
  const f4 = uid();

  const e1 = uid();
  const e2 = uid();
  const e3 = uid();
  const e4 = uid();
  const ts = nowIso();

  return {
    ...createEmptyDb(),
    version: 3,
    trips: [
      {
        id: tripId,
        user_id: DEVICE_USER_ID,
        title: "কক্সবাজার ট্রিপ",
        destination: "কক্সবাজার ও ইনানী",
        start_date: "2026-12-10",
        end_date: "2026-12-13",
        currency: "BDT",
        budget: 25000,
        share_token: null,
        is_public: false,
        created_at: ts,
      },
    ],
    friends: [
      { id: f1, user_id: DEVICE_USER_ID, trip_id: tripId, name: "রাহিম", phone: "01711-000001", created_at: ts },
      { id: f2, user_id: DEVICE_USER_ID, trip_id: tripId, name: "করিম", phone: "01811-000002", created_at: ts },
      { id: f3, user_id: DEVICE_USER_ID, trip_id: tripId, name: "সাকিব", phone: "", created_at: ts },
      { id: f4, user_id: DEVICE_USER_ID, trip_id: tripId, name: "নাফিস", phone: "", created_at: ts },
    ],
    expenses: [
      {
        id: e1,
        user_id: DEVICE_USER_ID,
        trip_id: tripId,
        title: "ঢাকা-কক্সবাজার বাস ভাড়া",
        place: "গ্রিন লাইন কাউন্টার",
        category: "transport",
        amount: 6400,
        paid_by: "fund",
        split_type: "equal",
        spent_on: "2026-12-10",
        note: "৪ জনের এসি বাস টিকিট",
        created_at: ts,
      },
      {
        id: e2,
        user_id: DEVICE_USER_ID,
        trip_id: tripId,
        title: "রিসোর্ট রুম ভাড়া (২ রাত)",
        place: "মেরিন ড্রাইভ রিসোর্ট",
        category: "hotel",
        amount: 8000,
        paid_by: "fund",
        split_type: "equal",
        spent_on: "2026-12-11",
        note: null,
        created_at: ts,
      },
      {
        id: e3,
        user_id: DEVICE_USER_ID,
        trip_id: tripId,
        title: "দুপুরের সামুদ্রিক মাছের খাবার",
        place: "পৌষী রেস্তোরাঁ",
        category: "food",
        amount: 2400,
        paid_by: f1,
        split_type: "equal",
        spent_on: "2026-12-11",
        note: "রুপচাঁদা ও কোরাল ভুনা",
        created_at: ts,
      },
      {
        id: e4,
        user_id: DEVICE_USER_ID,
        trip_id: tripId,
        title: "প্যারাসেইলিং টিকিট",
        place: "হিমছড়ি বিচ",
        category: "tickets",
        amount: 3000,
        paid_by: f2,
        split_type: "selected",
        spent_on: "2026-12-12",
        note: "করিম ও সাকিব করেছে",
        created_at: ts,
      },
    ],
    shares: [
      { id: uid(), user_id: DEVICE_USER_ID, expense_id: e1, friend_id: f1, share_amount: 1600, created_at: ts },
      { id: uid(), user_id: DEVICE_USER_ID, expense_id: e1, friend_id: f2, share_amount: 1600, created_at: ts },
      { id: uid(), user_id: DEVICE_USER_ID, expense_id: e1, friend_id: f3, share_amount: 1600, created_at: ts },
      { id: uid(), user_id: DEVICE_USER_ID, expense_id: e1, friend_id: f4, share_amount: 1600, created_at: ts },
      { id: uid(), user_id: DEVICE_USER_ID, expense_id: e2, friend_id: f1, share_amount: 2000, created_at: ts },
      { id: uid(), user_id: DEVICE_USER_ID, expense_id: e2, friend_id: f2, share_amount: 2000, created_at: ts },
      { id: uid(), user_id: DEVICE_USER_ID, expense_id: e2, friend_id: f3, share_amount: 2000, created_at: ts },
      { id: uid(), user_id: DEVICE_USER_ID, expense_id: e2, friend_id: f4, share_amount: 2000, created_at: ts },
      { id: uid(), user_id: DEVICE_USER_ID, expense_id: e3, friend_id: f1, share_amount: 600, created_at: ts },
      { id: uid(), user_id: DEVICE_USER_ID, expense_id: e3, friend_id: f2, share_amount: 600, created_at: ts },
      { id: uid(), user_id: DEVICE_USER_ID, expense_id: e3, friend_id: f3, share_amount: 600, created_at: ts },
      { id: uid(), user_id: DEVICE_USER_ID, expense_id: e3, friend_id: f4, share_amount: 600, created_at: ts },
      { id: uid(), user_id: DEVICE_USER_ID, expense_id: e4, friend_id: f2, share_amount: 1500, created_at: ts },
      { id: uid(), user_id: DEVICE_USER_ID, expense_id: e4, friend_id: f3, share_amount: 1500, created_at: ts },
    ],
    contributions: [
      { id: uid(), user_id: DEVICE_USER_ID, trip_id: tripId, friend_id: f1, amount: 4000, received_on: "2026-12-09", note: "বিকাশ", created_at: ts },
      { id: uid(), user_id: DEVICE_USER_ID, trip_id: tripId, friend_id: f2, amount: 4000, received_on: "2026-12-09", note: "নগদ", created_at: ts },
      { id: uid(), user_id: DEVICE_USER_ID, trip_id: tripId, friend_id: f3, amount: 4000, received_on: "2026-12-10", note: "হাতে হাতে", created_at: ts },
      { id: uid(), user_id: DEVICE_USER_ID, trip_id: tripId, friend_id: f4, amount: 3000, received_on: "2026-12-10", note: "অগ্রিম জমা", created_at: ts },
    ],
    settlements: [],
    checklists: [
      { id: uid(), user_id: DEVICE_USER_ID, trip_id: tripId, title: "বাসের রিটার্ন টিকিট নিশ্চিত করা", category: "booking", completed: true, created_at: ts },
      { id: uid(), user_id: DEVICE_USER_ID, trip_id: tripId, title: "রিসোর্ট বুকিং স্লিপ ও এনআইডি", category: "prep", completed: true, created_at: ts },
      { id: uid(), user_id: DEVICE_USER_ID, trip_id: tripId, title: "সানস্ক্রিন ও পাওয়ার ব্যাংক নেওয়া", category: "packing", completed: false, created_at: ts },
    ],
  };
}

function loadDb(): DeviceDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return normalizeDb(JSON.parse(raw) as Partial<DeviceDatabase>);
    }

    const legacyRaw = localStorage.getItem(LEGACY_DEMO_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Partial<DeviceDatabase>;
      if (Array.isArray(legacy.trips) && legacy.trips.length > 0) {
        const migrated = normalizeDb(legacy);
        saveDb(migrated);
        return migrated;
      }
    }

    const empty = createEmptyDb();
    saveDb(empty);
    return empty;
  } catch {
    return createEmptyDb();
  }
}

function saveDb(db: DeviceDatabase): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  void idbPutDbSnapshot(db);
}

export const deviceStore = {
  async hydrateFromIndexedDb(): Promise<boolean> {
    const current = loadDb();
    const hasCurrentData =
      current.trips.length > 0 ||
      current.personal_transactions.length > 0 ||
      current.personal_breakdowns.length > 0 ||
      current.personal_debts.length > 0 ||
      current.recurring_bills.length > 0 ||
      current.savings_goals.length > 0 ||
      current.wallets.some((w) => Number(w.opening_balance) > 0);
    if (hasCurrentData) {
      void idbPutDbSnapshot(current);
      return false;
    }
    const idbSnap = await idbGetDbSnapshot();
    if (idbSnap && typeof idbSnap === "object") {
      const candidate = normalizeDb(idbSnap as Partial<DeviceDatabase>);
      const hasSnapData =
        candidate.trips.length > 0 ||
        candidate.personal_transactions.length > 0 ||
        candidate.personal_breakdowns.length > 0 ||
        candidate.personal_debts.length > 0 ||
        candidate.wallets.some((w) => Number(w.opening_balance) > 0);
      if (hasSnapData) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(candidate));
        return true;
      }
    }
    return false;
  },

  listTrips(): Trip[] {
    const db = loadDb();
    return [...db.trips].sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  listAllTripExpenses(): TripExpense[] {
    return loadDb().expenses;
  },

  getTripBundle(tripId: string): TripBundle | null {
    const db = loadDb();
    const trip = db.trips.find((t) => t.id === tripId);
    if (!trip) return null;
    const friends = db.friends
      .filter((f) => f.trip_id === tripId)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
    const expenses = db.expenses
      .filter((e) => e.trip_id === tripId)
      .sort((a, b) => b.spent_on.localeCompare(a.spent_on) || b.created_at.localeCompare(a.created_at));
    const expenseIds = new Set(expenses.map((e) => e.id));
    const shares = db.shares.filter((s) => expenseIds.has(s.expense_id));
    const contributions = db.contributions
      .filter((c) => c.trip_id === tripId)
      .sort((a, b) => b.received_on.localeCompare(a.received_on) || b.created_at.localeCompare(a.created_at));
    const settlements = db.settlements
      .filter((st) => st.trip_id === tripId)
      .sort((a, b) => b.settled_on.localeCompare(a.settled_on) || b.created_at.localeCompare(a.created_at));
    const checklist = db.checklists
      .filter((item) => item.trip_id === tripId)
      .sort((a, b) => Number(a.completed) - Number(b.completed) || a.created_at.localeCompare(b.created_at));
    return { trip, friends, expenses, shares, contributions, settlements, checklist };
  },

  listUserFriendNames(): string[] {
    const db = loadDb();
    const seen = new Set<string>();
    const names: string[] = [];
    for (const f of db.friends) {
      const key = f.name.trim().toLowerCase();
      if (key && !seen.has(key)) {
        seen.add(key);
        names.push(f.name.trim());
      }
    }
    return names;
  },

  createTripWithFriends(input: {
    title: string;
    destination: string | null;
    start_date: string | null;
    end_date: string | null;
    budget?: number | null;
    friendNames: string[];
  }): Trip {
    const db = loadDb();
    const ts = nowIso();
    const trip: Trip = {
      id: uid(),
      user_id: DEVICE_USER_ID,
      title: input.title.trim(),
      destination: input.destination?.trim() || null,
      start_date: input.start_date || null,
      end_date: input.end_date || null,
      currency: "BDT",
      budget: input.budget ?? null,
      share_token: null,
      is_public: false,
      created_at: ts,
    };
    db.trips.push(trip);

    const seen = new Set<string>();
    for (const raw of input.friendNames) {
      const name = raw.trim();
      if (!name || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      db.friends.push({
        id: uid(),
        user_id: DEVICE_USER_ID,
        trip_id: trip.id,
        name,
        phone: null,
        created_at: ts,
      });
    }
    saveDb(db);
    return trip;
  },

  updateTrip(
    tripId: string,
    patch: Partial<Pick<Trip, "title" | "destination" | "start_date" | "end_date" | "budget">>
  ): Trip {
    const db = loadDb();
    const idx = db.trips.findIndex((t) => t.id === tripId);
    if (idx === -1) throw new Error("এই ভ্রমণটি পাওয়া যায়নি।");
    db.trips[idx] = { ...db.trips[idx], ...patch };
    saveDb(db);
    return db.trips[idx];
  },

  deleteTrip(tripId: string): void {
    const db = loadDb();
    const tripExpenses = db.expenses.filter((e) => e.trip_id === tripId);
    for (const exp of tripExpenses) {
      if (exp.receipt_id) void deleteReceiptImage(exp.receipt_id);
    }
    const expenseIds = new Set(tripExpenses.map((e) => e.id));
    db.trips = db.trips.filter((t) => t.id !== tripId);
    db.friends = db.friends.filter((f) => f.trip_id !== tripId);
    db.expenses = db.expenses.filter((e) => e.trip_id !== tripId);
    db.shares = db.shares.filter((s) => !expenseIds.has(s.expense_id));
    db.contributions = db.contributions.filter((c) => c.trip_id !== tripId);
    db.settlements = db.settlements.filter((st) => st.trip_id !== tripId);
    db.checklists = db.checklists.filter((item) => item.trip_id !== tripId);
    saveDb(db);
  },

  addFriend(tripId: string, name: string, phone: string | null): TripFriend {
    const db = loadDb();
    const trimmed = name.trim();
    if (db.friends.some((f) => f.trip_id === tripId && f.name.toLowerCase() === trimmed.toLowerCase())) {
      throw new Error("এই নামে একজন বন্ধু ইতিমধ্যে যোগ করা আছে।");
    }
    const friend: TripFriend = {
      id: uid(),
      user_id: DEVICE_USER_ID,
      trip_id: tripId,
      name: trimmed,
      phone: phone?.trim() || null,
      created_at: nowIso(),
    };
    db.friends.push(friend);
    saveDb(db);
    return friend;
  },

  updateFriend(friendId: string, name: string, phone: string | null): TripFriend {
    const db = loadDb();
    const idx = db.friends.findIndex((f) => f.id === friendId);
    if (idx === -1) throw new Error("বন্ধুকে পাওয়া যায়নি।");
    const friend = db.friends[idx];
    const trimmed = name.trim();
    if (
      db.friends.some(
        (f) => f.trip_id === friend.trip_id && f.id !== friendId && f.name.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      throw new Error("এই নামে একজন বন্ধু ইতিমধ্যে যোগ করা আছে।");
    }
    db.friends[idx] = { ...friend, name: trimmed, phone: phone?.trim() || null };
    saveDb(db);
    return db.friends[idx];
  },

  deleteFriendSafely(friendId: string): void {
    const db = loadDb();
    const target = db.friends.find((f) => f.id === friendId);
    if (!target) return;

    db.expenses = db.expenses.map((e) =>
      e.trip_id === target.trip_id && e.paid_by === friendId ? { ...e, paid_by: "fund" } : e
    );

    const affectedExpenseIds = new Set(
      db.shares.filter((s) => s.friend_id === friendId).map((s) => s.expense_id)
    );
    db.shares = db.shares.filter((s) => s.friend_id !== friendId);

    for (const expId of affectedExpenseIds) {
      const exp = db.expenses.find((e) => e.id === expId);
      if (!exp) continue;
      const remShares = db.shares.filter((s) => s.expense_id === expId);
      if (remShares.length === 0) {
        if (exp.receipt_id) void deleteReceiptImage(exp.receipt_id);
        db.expenses = db.expenses.filter((e) => e.id !== expId);
      } else {
        const base = Math.floor(exp.amount / remShares.length);
        const rem = Math.round(exp.amount) - base * remShares.length;
        remShares.forEach((rs, idx) => {
          rs.share_amount = base + (idx === 0 ? rem : 0);
        });
      }
    }

    db.contributions = db.contributions.filter((c) => c.friend_id !== friendId);
    db.settlements = db.settlements.filter(
      (st) => st.from_friend_id !== friendId && st.to_friend_id !== friendId
    );
    db.friends = db.friends.filter((f) => f.id !== friendId);
    saveDb(db);
  },

  saveExpenseWithShares(input: {
    expenseId?: string;
    tripId: string;
    title: string;
    place: string | null;
    category: ExpenseCategory;
    amount: number;
    paid_by: string;
    split_type: SplitType;
    spent_on: string;
    note: string | null;
    receipt_id?: string | null;
    foreign_amount?: number | null;
    foreign_currency?: string | null;
    exchange_rate?: number | null;
    wallet_id?: string | null;
    shares: Array<{ friend_id: string; share_amount: number }>;
  }): TripExpense {
    const db = loadDb();
    const ts = nowIso();
    const trip = db.trips.find((t) => t.id === input.tripId);
    let expense: TripExpense;

    if (input.expenseId) {
      const idx = db.expenses.findIndex((e) => e.id === input.expenseId);
      if (idx === -1) throw new Error("খরচটি পাওয়া যায়নি।");
      const prev = db.expenses[idx];
      if (prev.receipt_id && input.receipt_id !== prev.receipt_id) {
        void deleteReceiptImage(prev.receipt_id);
      }
      const nextWalletId =
        input.wallet_id !== undefined ? input.wallet_id : (prev.wallet_id ?? null);
      let linkedTxId = prev.linked_personal_tx_id ?? null;

      if (nextWalletId) {
        const txIdx = linkedTxId
          ? db.personal_transactions.findIndex((t) => t.id === linkedTxId)
          : -1;
        const txData: PersonalTransaction = {
          id: txIdx !== -1 ? db.personal_transactions[txIdx].id : uid(),
          kind: "expense",
          title: `[ট্যুর] ${input.title.trim()}`,
          purpose: trip?.title ?? "ভ্রমণ খরচ",
          category: "entertainment",
          amount: input.amount,
          fee_amount: 0,
          wallet_id: nextWalletId,
          to_wallet_id: null,
          breakdown_id: null,
          occurred_on: input.spent_on,
          note: input.note?.trim() || null,
          linked_trip_ref: { kind: "expense", id: prev.id, tripId: input.tripId },
          created_at: txIdx !== -1 ? db.personal_transactions[txIdx].created_at : ts,
        };
        if (txIdx !== -1) {
          db.personal_transactions[txIdx] = txData;
        } else {
          db.personal_transactions.push(txData);
        }
        linkedTxId = txData.id;
      } else if (linkedTxId) {
        db.personal_transactions = db.personal_transactions.filter((t) => t.id !== linkedTxId);
        linkedTxId = null;
      }

      expense = {
        ...prev,
        title: input.title.trim(),
        place: input.place?.trim() || null,
        category: input.category,
        amount: input.amount,
        paid_by: input.paid_by,
        split_type: input.split_type,
        spent_on: input.spent_on,
        note: input.note?.trim() || null,
        receipt_id: input.receipt_id !== undefined ? input.receipt_id : prev.receipt_id ?? null,
        foreign_amount: input.foreign_amount ?? null,
        foreign_currency: input.foreign_currency ?? null,
        exchange_rate: input.exchange_rate ?? null,
        wallet_id: nextWalletId,
        linked_personal_tx_id: linkedTxId,
      };
      db.expenses[idx] = expense;
      db.shares = db.shares.filter((s) => s.expense_id !== expense.id);
    } else {
      const expenseId = uid();
      let linkedTxId: string | null = null;
      if (input.wallet_id) {
        linkedTxId = uid();
        db.personal_transactions.push({
          id: linkedTxId,
          kind: "expense",
          title: `[ট্যুর] ${input.title.trim()}`,
          purpose: trip?.title ?? "ভ্রমণ খরচ",
          category: "entertainment",
          amount: input.amount,
          fee_amount: 0,
          wallet_id: input.wallet_id,
          to_wallet_id: null,
          breakdown_id: null,
          occurred_on: input.spent_on,
          note: input.note?.trim() || null,
          linked_trip_ref: { kind: "expense", id: expenseId, tripId: input.tripId },
          created_at: ts,
        });
      }

      expense = {
        id: expenseId,
        user_id: DEVICE_USER_ID,
        trip_id: input.tripId,
        title: input.title.trim(),
        place: input.place?.trim() || null,
        category: input.category,
        amount: input.amount,
        paid_by: input.paid_by,
        split_type: input.split_type,
        spent_on: input.spent_on,
        note: input.note?.trim() || null,
        receipt_id: input.receipt_id ?? null,
        foreign_amount: input.foreign_amount ?? null,
        foreign_currency: input.foreign_currency ?? null,
        exchange_rate: input.exchange_rate ?? null,
        wallet_id: input.wallet_id ?? null,
        linked_personal_tx_id: linkedTxId,
        created_at: ts,
      };
      db.expenses.push(expense);
    }

    for (const s of input.shares) {
      db.shares.push({
        id: uid(),
        user_id: DEVICE_USER_ID,
        expense_id: expense.id,
        friend_id: s.friend_id,
        share_amount: s.share_amount,
        created_at: ts,
      });
    }

    saveDb(db);
    return expense;
  },

  deleteExpense(expenseId: string): { expense: TripExpense; shares: TripExpenseShare[]; linkedTx: PersonalTransaction | null } | null {
    const db = loadDb();
    const target = db.expenses.find((e) => e.id === expenseId);
    if (!target) return null;
    const prevShares = db.shares.filter((s) => s.expense_id === expenseId);
    const linkedTx = target.linked_personal_tx_id
      ? (db.personal_transactions.find((t) => t.id === target.linked_personal_tx_id) ?? null)
      : null;
    if (target.receipt_id) {
      void deleteReceiptImage(target.receipt_id);
    }
    db.expenses = db.expenses.filter((e) => e.id !== expenseId);
    db.shares = db.shares.filter((s) => s.expense_id !== expenseId);
    if (linkedTx) {
      db.personal_transactions = db.personal_transactions.filter((t) => t.id !== linkedTx.id);
    }
    saveDb(db);
    return { expense: target, shares: prevShares, linkedTx };
  },

  restoreExpense(snap: { expense: TripExpense; shares: TripExpenseShare[]; linkedTx: PersonalTransaction | null }): void {
    const db = loadDb();
    if (!db.expenses.some((e) => e.id === snap.expense.id)) {
      db.expenses.push(snap.expense);
      db.shares.push(...snap.shares);
      if (snap.linkedTx && !db.personal_transactions.some((t) => t.id === snap.linkedTx!.id)) {
        db.personal_transactions.push(snap.linkedTx);
      }
      saveDb(db);
    }
  },

  saveContribution(input: {
    contributionId?: string;
    tripId: string;
    friend_id: string;
    amount: number;
    received_on: string;
    note: string | null;
    wallet_id?: string | null;
  }): TripContribution {
    const db = loadDb();
    const ts = nowIso();
    const trip = db.trips.find((t) => t.id === input.tripId);
    const friend = db.friends.find((f) => f.id === input.friend_id);

    if (input.contributionId) {
      const idx = db.contributions.findIndex((c) => c.id === input.contributionId);
      if (idx === -1) throw new Error("জমার তথ্য পাওয়া যায়নি।");
      const prev = db.contributions[idx];
      const nextWalletId =
        input.wallet_id !== undefined ? input.wallet_id : (prev.wallet_id ?? null);
      let linkedTxId = prev.linked_personal_tx_id ?? null;

      if (nextWalletId) {
        const txIdx = linkedTxId
          ? db.personal_transactions.findIndex((t) => t.id === linkedTxId)
          : -1;
        const txData: PersonalTransaction = {
          id: txIdx !== -1 ? db.personal_transactions[txIdx].id : uid(),
          kind: "expense",
          title: `[ট্যুর জমা] ${friend?.name ?? "ফান্ড"}`,
          purpose: trip?.title ?? "ভ্রমণ জমা",
          category: "entertainment",
          amount: input.amount,
          fee_amount: 0,
          wallet_id: nextWalletId,
          to_wallet_id: null,
          breakdown_id: null,
          occurred_on: input.received_on,
          note: input.note?.trim() || null,
          linked_trip_ref: { kind: "contribution", id: prev.id, tripId: input.tripId },
          created_at: txIdx !== -1 ? db.personal_transactions[txIdx].created_at : ts,
        };
        if (txIdx !== -1) db.personal_transactions[txIdx] = txData;
        else db.personal_transactions.push(txData);
        linkedTxId = txData.id;
      } else if (linkedTxId) {
        db.personal_transactions = db.personal_transactions.filter((t) => t.id !== linkedTxId);
        linkedTxId = null;
      }

      db.contributions[idx] = {
        ...prev,
        friend_id: input.friend_id,
        amount: input.amount,
        received_on: input.received_on,
        note: input.note?.trim() || null,
        wallet_id: nextWalletId,
        linked_personal_tx_id: linkedTxId,
      };
      saveDb(db);
      return db.contributions[idx];
    }

    const cid = uid();
    let linkedTxId: string | null = null;
    if (input.wallet_id) {
      linkedTxId = uid();
      db.personal_transactions.push({
        id: linkedTxId,
        kind: "expense",
        title: `[ট্যুর জমা] ${friend?.name ?? "ফান্ড"}`,
        purpose: trip?.title ?? "ভ্রমণ জমা",
        category: "entertainment",
        amount: input.amount,
        fee_amount: 0,
        wallet_id: input.wallet_id,
        to_wallet_id: null,
        breakdown_id: null,
        occurred_on: input.received_on,
        note: input.note?.trim() || null,
        linked_trip_ref: { kind: "contribution", id: cid, tripId: input.tripId },
        created_at: ts,
      });
    }

    const row: TripContribution = {
      id: cid,
      user_id: DEVICE_USER_ID,
      trip_id: input.tripId,
      friend_id: input.friend_id,
      amount: input.amount,
      received_on: input.received_on,
      note: input.note?.trim() || null,
      wallet_id: input.wallet_id ?? null,
      linked_personal_tx_id: linkedTxId,
      created_at: ts,
    };
    db.contributions.push(row);
    saveDb(db);
    return row;
  },

  deleteContribution(contributionId: string): { contribution: TripContribution; linkedTx: PersonalTransaction | null } | null {
    const db = loadDb();
    const target = db.contributions.find((c) => c.id === contributionId);
    if (!target) return null;
    const linkedTx = target.linked_personal_tx_id
      ? (db.personal_transactions.find((t) => t.id === target.linked_personal_tx_id) ?? null)
      : null;
    db.contributions = db.contributions.filter((c) => c.id !== contributionId);
    if (linkedTx) {
      db.personal_transactions = db.personal_transactions.filter((t) => t.id !== linkedTx.id);
    }
    saveDb(db);
    return { contribution: target, linkedTx };
  },

  restoreContribution(snap: { contribution: TripContribution; linkedTx: PersonalTransaction | null }): void {
    const db = loadDb();
    if (!db.contributions.some((c) => c.id === snap.contribution.id)) {
      db.contributions.push(snap.contribution);
      if (snap.linkedTx && !db.personal_transactions.some((t) => t.id === snap.linkedTx!.id)) {
        db.personal_transactions.push(snap.linkedTx);
      }
      saveDb(db);
    }
  },

  createSettlement(input: {
    tripId: string;
    from_friend_id: string | null;
    to_friend_id: string | null;
    amount: number;
    settled_on: string;
  }): TripSettlement {
    const db = loadDb();
    const row: TripSettlement = {
      id: uid(),
      user_id: DEVICE_USER_ID,
      trip_id: input.tripId,
      from_friend_id: input.from_friend_id,
      to_friend_id: input.to_friend_id,
      amount: input.amount,
      settled_on: input.settled_on,
      created_at: nowIso(),
    };
    db.settlements.push(row);
    saveDb(db);
    return row;
  },

  deleteSettlement(settlementId: string): void {
    const db = loadDb();
    db.settlements = db.settlements.filter((st) => st.id !== settlementId);
    saveDb(db);
  },

  addChecklistItem(
    tripId: string,
    title: string,
    category: ChecklistCategory = "prep"
  ): TripChecklistItem {
    const trimmed = title.trim();
    if (!trimmed) throw new Error("চেকলিস্টের আইটেমের নাম লিখুন।");
    if (trimmed.length > 120) throw new Error("নাম সর্বোচ্চ ১২০ অক্ষরের মধ্যে হতে হবে।");
    const db = loadDb();
    const row: TripChecklistItem = {
      id: uid(),
      user_id: DEVICE_USER_ID,
      trip_id: tripId,
      title: trimmed,
      category,
      completed: false,
      created_at: nowIso(),
    };
    db.checklists.push(row);
    saveDb(db);
    return row;
  },

  toggleChecklistItem(itemId: string): TripChecklistItem {
    const db = loadDb();
    const idx = db.checklists.findIndex((c) => c.id === itemId);
    if (idx === -1) throw new Error("আইটেমটি পাওয়া যায়নি।");
    db.checklists[idx] = {
      ...db.checklists[idx],
      completed: !db.checklists[idx].completed,
    };
    saveDb(db);
    return db.checklists[idx];
  },

  deleteChecklistItem(itemId: string): void {
    const db = loadDb();
    db.checklists = db.checklists.filter((c) => c.id !== itemId);
    saveDb(db);
  },

  applyChecklistPreset(tripId: string, presetKey: ChecklistPresetKey): number {
    const preset = CHECKLIST_PRESETS[presetKey];
    if (!preset) return 0;
    const db = loadDb();
    const existingTitles = new Set(
      db.checklists
        .filter((c) => c.trip_id === tripId)
        .map((c) => c.title.trim().toLowerCase())
    );
    const ts = nowIso();
    let added = 0;
    for (const item of preset.items) {
      if (existingTitles.has(item.title.toLowerCase())) continue;
      db.checklists.push({
        id: uid(),
        user_id: DEVICE_USER_ID,
        trip_id: tripId,
        title: item.title,
        category: item.category,
        completed: false,
        created_at: ts,
      });
      added++;
    }
    if (added > 0) saveDb(db);
    return added;
  },

  loadSampleTrip(): Trip {
    const db = loadDb();
    const sample = buildSampleTripData();
    db.trips.push(...sample.trips);
    db.friends.push(...sample.friends);
    db.expenses.push(...sample.expenses);
    db.shares.push(...sample.shares);
    db.contributions.push(...sample.contributions);
    db.settlements.push(...sample.settlements);
    db.checklists.push(...sample.checklists);
    saveDb(db);
    return sample.trips[0];
  },

  importPublicSummaryAsNewTrip(summary: PublicTripSummary): Trip {
    const db = loadDb();
    const ts = nowIso();
    const newTripId = uid();
    const friendIdMap = new Map<string, string>();
    const expenseIdMap = new Map<string, string>();

    const trip: Trip = {
      id: newTripId,
      user_id: DEVICE_USER_ID,
      title: summary.trip.title,
      destination: summary.trip.destination ?? null,
      start_date: summary.trip.start_date ?? null,
      end_date: summary.trip.end_date ?? null,
      currency: summary.trip.currency || "BDT",
      budget: summary.trip.budget ?? null,
      share_token: null,
      is_public: false,
      created_at: ts,
    };
    db.trips.push(trip);

    for (const fr of summary.friends) {
      const nextId = uid();
      friendIdMap.set(fr.id, nextId);
      db.friends.push({
        id: nextId,
        user_id: DEVICE_USER_ID,
        trip_id: newTripId,
        name: fr.name,
        phone: null,
        created_at: ts,
      });
    }

    for (const ex of summary.expenses) {
      const nextExpId = uid();
      expenseIdMap.set(ex.id, nextExpId);
      db.expenses.push({
        id: nextExpId,
        user_id: DEVICE_USER_ID,
        trip_id: newTripId,
        title: ex.title,
        place: ex.place ?? null,
        category: ex.category,
        amount: Number(ex.amount),
        paid_by: ex.paid_by === "fund" ? "fund" : (friendIdMap.get(ex.paid_by) ?? "fund"),
        split_type: ex.split_type,
        spent_on: ex.spent_on,
        note: null,
        created_at: ts,
      });
    }

    for (const sh of summary.shares) {
      const mappedExp = expenseIdMap.get(sh.expense_id);
      const mappedFriend = friendIdMap.get(sh.friend_id);
      if (!mappedExp || !mappedFriend) continue;
      db.shares.push({
        id: uid(),
        user_id: DEVICE_USER_ID,
        expense_id: mappedExp,
        friend_id: mappedFriend,
        share_amount: Number(sh.share_amount),
        created_at: ts,
      });
    }

    for (const c of summary.contributions) {
      const mappedFriend = friendIdMap.get(c.friend_id);
      if (!mappedFriend) continue;
      db.contributions.push({
        id: uid(),
        user_id: DEVICE_USER_ID,
        trip_id: newTripId,
        friend_id: mappedFriend,
        amount: Number(c.amount),
        received_on: c.received_on,
        note: null,
        created_at: ts,
      });
    }

    for (const st of summary.settlements) {
      db.settlements.push({
        id: uid(),
        user_id: DEVICE_USER_ID,
        trip_id: newTripId,
        from_friend_id: st.from_friend_id ? (friendIdMap.get(st.from_friend_id) ?? null) : null,
        to_friend_id: st.to_friend_id ? (friendIdMap.get(st.to_friend_id) ?? null) : null,
        amount: Number(st.amount),
        settled_on: st.settled_on,
        created_at: ts,
      });
    }

    saveDb(db);
    return trip;
  },

  // ============================================================
  // Zubro Cost — Personal Wallet, Breakdown & Finance Storage
  // ============================================================

  getPersonalBundle(): PersonalBundle {
    const db = loadDb();
    return {
      wallets: [...db.wallets].sort((a, b) => a.created_at.localeCompare(b.created_at)),
      transactions: [...db.personal_transactions].sort(
        (a, b) =>
          b.occurred_on.localeCompare(a.occurred_on) || b.created_at.localeCompare(a.created_at)
      ),
      breakdowns: [...db.personal_breakdowns].sort(
        (a, b) =>
          (a.status === b.status ? 0 : a.status === "active" ? -1 : 1) ||
          b.created_on.localeCompare(a.created_on) ||
          b.created_at.localeCompare(a.created_at)
      ),
      budgets: [...db.personal_budgets].sort((a, b) =>
        a.category === "all" ? -1 : b.category === "all" ? 1 : a.created_at.localeCompare(b.created_at)
      ),
      debts: [...db.personal_debts].sort(
        (a, b) =>
          Number(a.amount - a.paid_amount <= 0) - Number(b.amount - b.paid_amount <= 0) ||
          b.occurred_on.localeCompare(a.occurred_on)
      ),
      bills: [...db.recurring_bills].sort((a, b) => a.next_due_on.localeCompare(b.next_due_on)),
      savingsGoals: [...db.savings_goals].sort((a, b) => a.created_at.localeCompare(b.created_at)),
      customCategories: [...db.custom_categories].sort((a, b) => a.created_at.localeCompare(b.created_at)),
    };
  },

  saveWallet(input: {
    walletId?: string;
    name: string;
    type: PersonalWalletType;
    opening_balance: number;
  }): PersonalWallet {
    const db = loadDb();
    const ts = nowIso();
    const trimmed = input.name.trim();
    if (!trimmed) throw new Error("ওয়ালেটের নাম লিখুন।");

    if (input.walletId) {
      const idx = db.wallets.findIndex((w) => w.id === input.walletId);
      if (idx === -1) throw new Error("ওয়ালেটটি পাওয়া যায়নি।");
      db.wallets[idx] = {
        ...db.wallets[idx],
        name: trimmed,
        type: input.type,
        opening_balance: Number(input.opening_balance) || 0,
      };
      saveDb(db);
      return db.wallets[idx];
    }

    const row: PersonalWallet = {
      id: uid(),
      name: trimmed,
      type: input.type,
      opening_balance: Number(input.opening_balance) || 0,
      created_at: ts,
    };
    db.wallets.push(row);
    saveDb(db);
    return row;
  },

  deleteWallet(walletId: string): void {
    const db = loadDb();
    if (db.wallets.length <= 1) {
      throw new Error("অন্তত একটি ওয়ালেট রাখতে হবে।");
    }
    const usedInTx = db.personal_transactions.some(
      (tx) => tx.wallet_id === walletId || tx.to_wallet_id === walletId
    );
    const usedInBatch = db.personal_breakdowns.some(
      (b) => b.source_wallet_id === walletId || b.target_wallet_id === walletId
    );
    const usedInBills = db.recurring_bills.some((b) => b.wallet_id === walletId);
    if (usedInTx || usedInBatch || usedInBills) {
      throw new Error("এই ওয়ালেটে লেনদেন বা বিল যুক্ত আছে; আগে সেগুলো অন্য ওয়ালেটে সরান বা মুছুন।");
    }
    db.wallets = db.wallets.filter((w) => w.id !== walletId);
    saveDb(db);
  },

  reconcileWalletWithCount(walletId: string, countedTotal: number, currentBalance: number, occurredOn: string): PersonalTransaction | null {
    const diff = Math.round((countedTotal - currentBalance) * 100) / 100;
    if (Math.abs(diff) < 0.01) return null;
    const db = loadDb();
    const row: PersonalTransaction = {
      id: uid(),
      kind: diff > 0 ? "income" : "expense",
      title: "নগদ গণনা সমন্বয়",
      purpose: `হাতে গোনা নোটের সাথে ব্যালেন্স মেলানো (মোট ৳${countedTotal})`,
      category: "other",
      amount: Math.abs(diff),
      fee_amount: 0,
      wallet_id: walletId,
      to_wallet_id: null,
      breakdown_id: null,
      occurred_on: occurredOn,
      note: "নোট ক্যালকুলেটর থেকে অটো সমন্বয়",
      created_at: nowIso(),
    };
    db.personal_transactions.push(row);
    saveDb(db);
    return row;
  },

  savePersonalTransaction(input: {
    txId?: string;
    kind: PersonalTransactionKind;
    title: string;
    purpose?: string | null;
    category: PersonalCategory;
    amount: number;
    fee_amount?: number;
    wallet_id: string;
    to_wallet_id?: string | null;
    breakdown_id?: string | null;
    occurred_on: string;
    note?: string | null;
    receipt_id?: string | null;
    foreign_amount?: number | null;
    foreign_currency?: string | null;
    exchange_rate?: number | null;
  }): PersonalTransaction {
    const db = loadDb();
    const ts = nowIso();
    const fee = Number(input.fee_amount ?? 0) || 0;

    if (input.txId) {
      const idx = db.personal_transactions.findIndex((t) => t.id === input.txId);
      if (idx === -1) throw new Error("লেনদেনটি পাওয়া যায়নি।");
      const prev = db.personal_transactions[idx];
      if (prev.receipt_id && input.receipt_id !== prev.receipt_id) {
        void deleteReceiptImage(prev.receipt_id);
      }
      db.personal_transactions[idx] = {
        ...prev,
        kind: input.kind,
        title: input.title.trim(),
        purpose: input.purpose?.trim() || null,
        category: input.category,
        amount: input.amount,
        fee_amount: fee,
        wallet_id: input.wallet_id,
        to_wallet_id: input.kind === "transfer" ? (input.to_wallet_id ?? null) : null,
        breakdown_id: input.kind === "expense" ? (input.breakdown_id ?? null) : null,
        occurred_on: input.occurred_on,
        note: input.note?.trim() || null,
        receipt_id: input.receipt_id !== undefined ? input.receipt_id : (prev.receipt_id ?? null),
        foreign_amount: input.foreign_amount ?? null,
        foreign_currency: input.foreign_currency ?? null,
        exchange_rate: input.exchange_rate ?? null,
      };
      saveDb(db);
      return db.personal_transactions[idx];
    }

    const row: PersonalTransaction = {
      id: uid(),
      kind: input.kind,
      title: input.title.trim(),
      purpose: input.purpose?.trim() || null,
      category: input.category,
      amount: input.amount,
      fee_amount: fee,
      wallet_id: input.wallet_id,
      to_wallet_id: input.kind === "transfer" ? (input.to_wallet_id ?? null) : null,
      breakdown_id: input.kind === "expense" ? (input.breakdown_id ?? null) : null,
      occurred_on: input.occurred_on,
      note: input.note?.trim() || null,
      receipt_id: input.receipt_id ?? null,
      foreign_amount: input.foreign_amount ?? null,
      foreign_currency: input.foreign_currency ?? null,
      exchange_rate: input.exchange_rate ?? null,
      created_at: ts,
    };
    db.personal_transactions.push(row);
    saveDb(db);
    return row;
  },

  deletePersonalTransaction(txId: string): { tx: PersonalTransaction; linkedBatchId: string | null } | null {
    const db = loadDb();
    const target = db.personal_transactions.find((t) => t.id === txId);
    if (!target) return null;
    if (target.receipt_id) {
      void deleteReceiptImage(target.receipt_id);
    }
    const batch = db.personal_breakdowns.find((b) => b.transfer_tx_id === txId);
    db.personal_transactions = db.personal_transactions.filter((t) => t.id !== txId);
    db.personal_breakdowns = db.personal_breakdowns.map((b) =>
      b.transfer_tx_id === txId ? { ...b, transfer_tx_id: null } : b
    );
    saveDb(db);
    return { tx: target, linkedBatchId: batch?.id ?? null };
  },

  restorePersonalTransaction(snap: { tx: PersonalTransaction; linkedBatchId: string | null }): void {
    const db = loadDb();
    if (!db.personal_transactions.some((t) => t.id === snap.tx.id)) {
      db.personal_transactions.push(snap.tx);
      if (snap.linkedBatchId) {
        db.personal_breakdowns = db.personal_breakdowns.map((b) =>
          b.id === snap.linkedBatchId ? { ...b, transfer_tx_id: snap.tx.id } : b
        );
      }
      saveDb(db);
    }
  },

  bulkAddPersonalTransactions(rows: Array<Omit<PersonalTransaction, "id" | "created_at">>): number {
    const db = loadDb();
    const ts = nowIso();
    for (const r of rows) {
      db.personal_transactions.push({
        ...r,
        id: uid(),
        created_at: ts,
      });
    }
    saveDb(db);
    return rows.length;
  },

  saveCustomCategory(input: { label: string; kind: "expense" | "income"; color: string }): CustomCategory {
    const db = loadDb();
    const label = input.label.trim();
    if (!label) throw new Error("ক্যাটাগরির নাম লিখুন।");
    const row: CustomCategory = {
      id: `custom_${uid()}`,
      label,
      kind: input.kind,
      color: input.color || "#2F6F4E",
      created_at: nowIso(),
    };
    db.custom_categories.push(row);
    saveDb(db);
    return row;
  },

  deleteCustomCategory(categoryId: string): void {
    const db = loadDb();
    db.custom_categories = db.custom_categories.filter((c) => c.id !== categoryId);
    saveDb(db);
  },

  createBreakdownBatch(input: {
    title: string;
    source_wallet_id?: string | null;
    target_wallet_id: string;
    initial_amount: number;
    fee_amount?: number;
    created_on: string;
    note?: string | null;
  }): MoneyBreakdownBatch {
    const db = loadDb();
    const ts = nowIso();
    const fee = Number(input.fee_amount ?? 0) || 0;
    const batchId = uid();
    let transferTxId: string | null = null;

    if (input.source_wallet_id) {
      const sourceW = db.wallets.find((w) => w.id === input.source_wallet_id);
      const targetW = db.wallets.find((w) => w.id === input.target_wallet_id);
      const tx: PersonalTransaction = {
        id: uid(),
        kind: "transfer",
        title: `${sourceW?.name ?? "ওয়ালেট"} → ${targetW?.name ?? "ক্যাশ"} (${input.title.trim()})`,
        purpose: input.note?.trim() || "টাকা / নোট ভাঙানো ট্রান্সফার",
        category: "cashout",
        amount: input.initial_amount,
        fee_amount: fee,
        wallet_id: input.source_wallet_id,
        to_wallet_id: input.target_wallet_id,
        breakdown_id: batchId,
        occurred_on: input.created_on,
        note: input.note?.trim() || null,
        created_at: ts,
      };
      db.personal_transactions.push(tx);
      transferTxId = tx.id;
    }

    const batch: MoneyBreakdownBatch = {
      id: batchId,
      title: input.title.trim(),
      source_wallet_id: input.source_wallet_id ?? null,
      target_wallet_id: input.target_wallet_id,
      initial_amount: input.initial_amount,
      fee_amount: fee,
      created_on: input.created_on,
      status: "active",
      note: input.note?.trim() || null,
      transfer_tx_id: transferTxId,
      created_at: ts,
    };
    db.personal_breakdowns.push(batch);
    saveDb(db);
    return batch;
  },

  updateBreakdownBatch(
    batchId: string,
    input: {
      title: string;
      source_wallet_id?: string | null;
      target_wallet_id: string;
      initial_amount: number;
      fee_amount?: number;
      created_on: string;
      note?: string | null;
    }
  ): MoneyBreakdownBatch {
    const db = loadDb();
    const idx = db.personal_breakdowns.findIndex((b) => b.id === batchId);
    if (idx === -1) throw new Error("টাকা ভাঙানোর ফান্ডটি পাওয়া যায়নি।");
    const prev = db.personal_breakdowns[idx];
    const fee = Number(input.fee_amount ?? 0) || 0;
    const sourceId = input.source_wallet_id ?? null;
    let transferTxId = prev.transfer_tx_id ?? null;

    if (sourceId) {
      const sourceW = db.wallets.find((w) => w.id === sourceId);
      const targetW = db.wallets.find((w) => w.id === input.target_wallet_id);
      const txIdx = transferTxId
        ? db.personal_transactions.findIndex((t) => t.id === transferTxId)
        : -1;
      const txPayload: PersonalTransaction = {
        id: txIdx !== -1 ? db.personal_transactions[txIdx].id : uid(),
        kind: "transfer",
        title: `${sourceW?.name ?? "ওয়ালেট"} → ${targetW?.name ?? "ক্যাশ"} (${input.title.trim()})`,
        purpose: input.note?.trim() || "টাকা / নোট ভাঙানো ট্রান্সফার",
        category: "cashout",
        amount: input.initial_amount,
        fee_amount: fee,
        wallet_id: sourceId,
        to_wallet_id: input.target_wallet_id,
        breakdown_id: batchId,
        occurred_on: input.created_on,
        note: input.note?.trim() || null,
        created_at: txIdx !== -1 ? db.personal_transactions[txIdx].created_at : nowIso(),
      };
      if (txIdx !== -1) db.personal_transactions[txIdx] = txPayload;
      else db.personal_transactions.push(txPayload);
      transferTxId = txPayload.id;
    } else if (transferTxId) {
      db.personal_transactions = db.personal_transactions.filter((t) => t.id !== transferTxId);
      transferTxId = null;
    }

    db.personal_breakdowns[idx] = {
      ...prev,
      title: input.title.trim(),
      source_wallet_id: sourceId,
      target_wallet_id: input.target_wallet_id,
      initial_amount: input.initial_amount,
      fee_amount: fee,
      created_on: input.created_on,
      note: input.note?.trim() || null,
      transfer_tx_id: transferTxId,
    };
    saveDb(db);
    return db.personal_breakdowns[idx];
  },

  toggleBreakdownBatchStatus(batchId: string): MoneyBreakdownBatch {
    const db = loadDb();
    const idx = db.personal_breakdowns.findIndex((b) => b.id === batchId);
    if (idx === -1) throw new Error("টাকা ভাঙানোর ফান্ডটি পাওয়া যায়নি।");
    db.personal_breakdowns[idx] = {
      ...db.personal_breakdowns[idx],
      status: db.personal_breakdowns[idx].status === "active" ? "closed" : "active",
    };
    saveDb(db);
    return db.personal_breakdowns[idx];
  },

  deleteBreakdownBatch(batchId: string, deleteLinkedTransfer = false): void {
    const db = loadDb();
    const batch = db.personal_breakdowns.find((b) => b.id === batchId);
    db.personal_breakdowns = db.personal_breakdowns.filter((b) => b.id !== batchId);
    db.personal_transactions = db.personal_transactions
      .filter((tx) => !(deleteLinkedTransfer && batch?.transfer_tx_id === tx.id))
      .map((tx) => (tx.breakdown_id === batchId ? { ...tx, breakdown_id: null } : tx));
    saveDb(db);
  },

  savePersonalBudget(category: "all" | PersonalCategory, monthlyLimit: number): PersonalBudget {
    const db = loadDb();
    const idx = db.personal_budgets.findIndex((b) => b.category === category);
    if (idx !== -1) {
      db.personal_budgets[idx] = {
        ...db.personal_budgets[idx],
        monthly_limit: monthlyLimit,
      };
      saveDb(db);
      return db.personal_budgets[idx];
    }
    const row: PersonalBudget = {
      id: uid(),
      category,
      monthly_limit: monthlyLimit,
      created_at: nowIso(),
    };
    db.personal_budgets.push(row);
    saveDb(db);
    return row;
  },

  deletePersonalBudget(budgetId: string): void {
    const db = loadDb();
    db.personal_budgets = db.personal_budgets.filter((b) => b.id !== budgetId);
    saveDb(db);
  },

  savePersonalDebt(input: {
    debtId?: string;
    direction: "lent" | "borrowed";
    person_name: string;
    person_phone?: string | null;
    amount: number;
    wallet_id?: string | null;
    due_date?: string | null;
    occurred_on: string;
    note?: string | null;
    syncWallet?: boolean;
  }): PersonalDebt {
    const db = loadDb();
    const ts = nowIso();
    if (input.debtId) {
      const idx = db.personal_debts.findIndex((d) => d.id === input.debtId);
      if (idx === -1) throw new Error("ধার-দেনার তথ্য পাওয়া যায়নি।");
      db.personal_debts[idx] = {
        ...db.personal_debts[idx],
        direction: input.direction,
        person_name: input.person_name.trim(),
        person_phone: input.person_phone?.trim() || null,
        amount: input.amount,
        wallet_id: input.wallet_id ?? null,
        due_date: input.due_date || null,
        occurred_on: input.occurred_on,
        note: input.note?.trim() || null,
      };
      saveDb(db);
      return db.personal_debts[idx];
    }

    const row: PersonalDebt = {
      id: uid(),
      direction: input.direction,
      person_name: input.person_name.trim(),
      person_phone: input.person_phone?.trim() || null,
      amount: input.amount,
      paid_amount: 0,
      wallet_id: input.wallet_id ?? null,
      due_date: input.due_date || null,
      occurred_on: input.occurred_on,
      note: input.note?.trim() || null,
      payments: [],
      created_at: ts,
    };
    db.personal_debts.push(row);

    if (input.syncWallet && input.wallet_id) {
      db.personal_transactions.push({
        id: uid(),
        kind: input.direction === "lent" ? "expense" : "income",
        title:
          input.direction === "lent"
            ? `ধার দেওয়া: ${row.person_name}`
            : `ধার নেওয়া: ${row.person_name}`,
        purpose: input.note?.trim() || "ধার-দেনা লেনদেন",
        category: "other",
        amount: input.amount,
        fee_amount: 0,
        wallet_id: input.wallet_id,
        to_wallet_id: null,
        breakdown_id: null,
        occurred_on: input.occurred_on,
        note: input.note?.trim() || null,
        created_at: ts,
      });
    }

    saveDb(db);
    return row;
  },

  addDebtPayment(
    debtId: string,
    input: { amount: number; paid_on: string; note?: string | null; syncWalletId?: string | null }
  ): PersonalDebt {
    const db = loadDb();
    const idx = db.personal_debts.findIndex((d) => d.id === debtId);
    if (idx === -1) throw new Error("ধার-দেনার তথ্য পাওয়া যায়নি।");
    const target = db.personal_debts[idx];
    const remaining = Math.max(0, target.amount - target.paid_amount);
    const applied = Math.min(remaining, Number(input.amount) || 0);
    if (applied <= 0) throw new Error("সঠিক পরিশোধের পরিমাণ লিখুন।");

    const nextPayments = [
      ...(target.payments ?? []),
      {
        id: uid(),
        amount: applied,
        paid_on: input.paid_on,
        note: input.note?.trim() || null,
      },
    ];

    db.personal_debts[idx] = {
      ...target,
      paid_amount: Math.round((target.paid_amount + applied) * 100) / 100,
      payments: nextPayments,
    };

    if (input.syncWalletId) {
      db.personal_transactions.push({
        id: uid(),
        kind: target.direction === "lent" ? "income" : "expense",
        title:
          target.direction === "lent"
            ? `ধার ফেরত পেলেন: ${target.person_name}`
            : `ধার পরিশোধ: ${target.person_name}`,
        purpose: input.note?.trim() || "আংশিক/পূর্ণ ধার মীমাংসা",
        category: "other",
        amount: applied,
        fee_amount: 0,
        wallet_id: input.syncWalletId,
        to_wallet_id: null,
        breakdown_id: null,
        occurred_on: input.paid_on,
        note: input.note?.trim() || null,
        created_at: nowIso(),
      });
    }

    saveDb(db);
    return db.personal_debts[idx];
  },

  deletePersonalDebt(debtId: string): void {
    const db = loadDb();
    db.personal_debts = db.personal_debts.filter((d) => d.id !== debtId);
    saveDb(db);
  },

  saveRecurringBill(input: {
    billId?: string;
    title: string;
    category: PersonalCategory;
    amount: number;
    wallet_id: string;
    frequency: "monthly" | "weekly";
    next_due_on: string;
    active?: boolean;
    bill_type?: "bill" | "emi" | "card";
    total_installments?: number | null;
    paid_installments?: number;
    card_limit?: number | null;
  }): RecurringBill {
    const db = loadDb();
    if (input.billId) {
      const idx = db.recurring_bills.findIndex((b) => b.id === input.billId);
      if (idx === -1) throw new Error("বিলটি পাওয়া যায়নি।");
      db.recurring_bills[idx] = {
        ...db.recurring_bills[idx],
        title: input.title.trim(),
        category: input.category,
        amount: input.amount,
        wallet_id: input.wallet_id,
        frequency: input.frequency,
        next_due_on: input.next_due_on,
        active: input.active ?? db.recurring_bills[idx].active,
        bill_type: input.bill_type ?? db.recurring_bills[idx].bill_type ?? "bill",
        total_installments: input.total_installments ?? db.recurring_bills[idx].total_installments ?? null,
        paid_installments: input.paid_installments ?? db.recurring_bills[idx].paid_installments ?? 0,
        card_limit: input.card_limit ?? db.recurring_bills[idx].card_limit ?? null,
      };
      saveDb(db);
      return db.recurring_bills[idx];
    }

    const row: RecurringBill = {
      id: uid(),
      title: input.title.trim(),
      category: input.category,
      amount: input.amount,
      wallet_id: input.wallet_id,
      frequency: input.frequency,
      next_due_on: input.next_due_on,
      last_paid_on: null,
      active: input.active ?? true,
      bill_type: input.bill_type ?? "bill",
      total_installments: input.total_installments ?? null,
      paid_installments: input.paid_installments ?? 0,
      card_limit: input.card_limit ?? null,
      created_at: nowIso(),
    };
    db.recurring_bills.push(row);
    saveDb(db);
    return row;
  },

  markRecurringBillPaid(billId: string, paidOn: string): { bill: RecurringBill; tx: PersonalTransaction } {
    const db = loadDb();
    const idx = db.recurring_bills.findIndex((b) => b.id === billId);
    if (idx === -1) throw new Error("বিলটি পাওয়া যায়নি।");
    const bill = db.recurring_bills[idx];
    const ts = nowIso();
    const isEmi = bill.bill_type === "emi" && bill.total_installments && bill.total_installments > 0;
    const nextPaidCount = isEmi ? (bill.paid_installments ?? 0) + 1 : bill.paid_installments ?? 0;

    const tx: PersonalTransaction = {
      id: uid(),
      kind: "expense",
      title: isEmi ? `${bill.title} (কিস্তি ${nextPaidCount}/${bill.total_installments})` : bill.title,
      purpose:
        bill.bill_type === "emi"
          ? "EMI / কিস্তি পরিশোধ"
          : bill.bill_type === "card"
            ? "ক্রেডিট কার্ড বিল"
            : "নিয়মিত বিল পরিশোধ",
      category: bill.category,
      amount: bill.amount,
      fee_amount: 0,
      wallet_id: bill.wallet_id,
      to_wallet_id: null,
      breakdown_id: null,
      occurred_on: paidOn,
      note: bill.frequency === "monthly" ? "মাসিক নিয়মিত বিল" : "সাপ্তাহিক নিয়মিত বিল",
      created_at: ts,
    };
    db.personal_transactions.push(tx);

    const updatedBill: RecurringBill = {
      ...bill,
      last_paid_on: paidOn,
      paid_installments: nextPaidCount,
      active: isEmi && nextPaidCount >= (bill.total_installments ?? 0) ? false : bill.active,
      next_due_on: advanceScheduleDate(bill.next_due_on, bill.frequency),
    };
    db.recurring_bills[idx] = updatedBill;
    saveDb(db);
    return { bill: updatedBill, tx };
  },

  deleteRecurringBill(billId: string): void {
    const db = loadDb();
    db.recurring_bills = db.recurring_bills.filter((b) => b.id !== billId);
    saveDb(db);
  },

  saveSavingsGoal(input: {
    goalId?: string;
    title: string;
    target_amount: number;
    saved_amount?: number;
    target_date?: string | null;
    wallet_id?: string | null;
    note?: string | null;
  }): SavingsGoal {
    const db = loadDb();
    if (input.goalId) {
      const idx = db.savings_goals.findIndex((g) => g.id === input.goalId);
      if (idx === -1) throw new Error("সেভিংস লক্ষ্যটি পাওয়া যায়নি।");
      db.savings_goals[idx] = {
        ...db.savings_goals[idx],
        title: input.title.trim(),
        target_amount: input.target_amount,
        saved_amount: input.saved_amount ?? db.savings_goals[idx].saved_amount,
        target_date: input.target_date || null,
        wallet_id: input.wallet_id ?? null,
        note: input.note?.trim() || null,
      };
      saveDb(db);
      return db.savings_goals[idx];
    }

    const row: SavingsGoal = {
      id: uid(),
      title: input.title.trim(),
      target_amount: input.target_amount,
      saved_amount: Number(input.saved_amount ?? 0) || 0,
      target_date: input.target_date || null,
      wallet_id: input.wallet_id ?? null,
      note: input.note?.trim() || null,
      created_at: nowIso(),
    };
    db.savings_goals.push(row);
    saveDb(db);
    return row;
  },

  contributeSavingsGoal(
    goalId: string,
    amountDelta: number,
    syncWalletId?: string | null,
    occurredOn?: string
  ): SavingsGoal {
    const db = loadDb();
    const idx = db.savings_goals.findIndex((g) => g.id === goalId);
    if (idx === -1) throw new Error("সেভিংস লক্ষ্যটি পাওয়া যায়নি।");
    const goal = db.savings_goals[idx];
    const nextSaved = Math.max(0, Math.round((goal.saved_amount + amountDelta) * 100) / 100);
    db.savings_goals[idx] = { ...goal, saved_amount: nextSaved };

    if (syncWalletId && amountDelta !== 0) {
      const today = occurredOn || nowIso().slice(0, 10);
      db.personal_transactions.push({
        id: uid(),
        kind: amountDelta > 0 ? "expense" : "income",
        title:
          amountDelta > 0
            ? `জমানো: ${goal.title}`
            : `সেভিংস ভাঙা: ${goal.title}`,
        purpose: amountDelta > 0 ? "সেভিংস লক্ষ্যে জমা" : "সেভিংস লক্ষ্য থেকে টাকা তোলা",
        category: "other",
        amount: Math.abs(amountDelta),
        fee_amount: 0,
        wallet_id: syncWalletId,
        to_wallet_id: null,
        breakdown_id: null,
        occurred_on: today,
        note: null,
        created_at: nowIso(),
      });
    }

    saveDb(db);
    return db.savings_goals[idx];
  },

  deleteSavingsGoal(goalId: string): void {
    const db = loadDb();
    db.savings_goals = db.savings_goals.filter((g) => g.id !== goalId);
    saveDb(db);
  },

  loadSamplePersonalData(): void {
    const db = loadDb();
    const ts = nowIso();
    const today = nowIso().slice(0, 10);
    const monthPrefix = today.slice(0, 7);

    const cashWallet = db.wallets.find((w) => w.type === "cash") ?? db.wallets[0];
    const bkashWallet = db.wallets.find((w) => w.type === "bkash") ?? db.wallets[1] ?? cashWallet;
    const bankWallet = db.wallets.find((w) => w.type === "bank") ?? cashWallet;

    if (cashWallet && cashWallet.opening_balance === 0) cashWallet.opening_balance = 1200;
    if (bkashWallet && bkashWallet.id !== cashWallet.id && bkashWallet.opening_balance === 0) {
      bkashWallet.opening_balance = 14500;
    }
    if (bankWallet && bankWallet.id !== cashWallet.id && bankWallet.opening_balance === 0) {
      bankWallet.opening_balance = 28000;
    }

    const batchId = uid();
    const trTxId = uid();

    db.personal_breakdowns.push({
      id: batchId,
      title: "বিকাশ থেকে ৫,০০০ টাকা ভাঙলাম",
      source_wallet_id: bkashWallet.id === cashWallet.id ? null : bkashWallet.id,
      target_wallet_id: cashWallet.id,
      initial_amount: 5000,
      fee_amount: 93,
      created_on: `${monthPrefix}-05`,
      status: "active",
      note: "সাপ্তাহিক কাঁচাবাজার ও হাতখরচ",
      transfer_tx_id: bkashWallet.id === cashWallet.id ? null : trTxId,
      created_at: ts,
    });

    if (bkashWallet.id !== cashWallet.id) {
      db.personal_transactions.push({
        id: trTxId,
        kind: "transfer",
        title: `${bkashWallet.name} → ${cashWallet.name} ক্যাশ-আউট`,
        purpose: "সাপ্তাহিক হাতখরচের জন্য ৫,০০০ টাকা ভাঙানো",
        category: "cashout",
        amount: 5000,
        fee_amount: 93,
        wallet_id: bkashWallet.id,
        to_wallet_id: cashWallet.id,
        breakdown_id: batchId,
        occurred_on: `${monthPrefix}-05`,
        note: "১.৮৫% ক্যাশ-আউট চার্জ সহ",
        created_at: ts,
      });
    }

    db.personal_transactions.push(
      {
        id: uid(),
        kind: "income",
        title: "মাসিক বেতন / প্রজেক্ট পেমেন্ট",
        purpose: "নিয়মিত মাসিক আয়",
        category: "salary",
        amount: 22000,
        fee_amount: 0,
        wallet_id: bankWallet.id,
        to_wallet_id: null,
        breakdown_id: null,
        occurred_on: `${monthPrefix}-01`,
        note: null,
        created_at: ts,
      },
      {
        id: uid(),
        kind: "expense",
        title: "মাছ, চাল ও কাঁচাবাজার",
        purpose: "৫,০০০ ভাঙা টাকা থেকে বাজার",
        category: "groceries",
        amount: 1650,
        fee_amount: 0,
        wallet_id: cashWallet.id,
        to_wallet_id: null,
        breakdown_id: batchId,
        occurred_on: `${monthPrefix}-06`,
        note: null,
        created_at: ts,
      },
      {
        id: uid(),
        kind: "expense",
        title: "রিকশা ও মেট্রোরেল ভাড়া",
        purpose: "অফিস ও ক্যাম্পাস যাতায়াত",
        category: "transport",
        amount: 320,
        fee_amount: 0,
        wallet_id: cashWallet.id,
        to_wallet_id: null,
        breakdown_id: batchId,
        occurred_on: today,
        note: null,
        created_at: ts,
      },
      {
        id: uid(),
        kind: "expense",
        title: "বাসার ওয়াইফাই ও বিদ্যুৎ বিল",
        purpose: "মাসিক ইউটিলিটি বিল",
        category: "bills",
        amount: 1200,
        fee_amount: 0,
        wallet_id: bkashWallet.id,
        to_wallet_id: null,
        breakdown_id: null,
        occurred_on: `${monthPrefix}-04`,
        note: null,
        created_at: ts,
      }
    );

    if (!db.personal_budgets.some((b) => b.category === "all")) {
      db.personal_budgets.push({
        id: uid(),
        category: "all",
        monthly_limit: 18000,
        created_at: ts,
      });
    }

    db.personal_debts.push({
      id: uid(),
      direction: "lent",
      person_name: "রাফি",
      person_phone: "01711-000111",
      amount: 1500,
      paid_amount: 500,
      wallet_id: cashWallet.id,
      due_date: `${monthPrefix}-28`,
      occurred_on: `${monthPrefix}-03`,
      note: "জরুরি কাজের জন্য ধার",
      payments: [{ id: uid(), amount: 500, paid_on: `${monthPrefix}-07`, note: "আংশিক ফেরত" }],
      created_at: ts,
    });

    db.recurring_bills.push({
      id: uid(),
      title: "ওয়াইফাই ও মোবাইল প্যাকেজ",
      category: "bills",
      amount: 1000,
      wallet_id: bkashWallet.id,
      frequency: "monthly",
      next_due_on: `${monthPrefix}-25`,
      last_paid_on: null,
      active: true,
      created_at: ts,
    });

    db.savings_goals.push({
      id: uid(),
      title: "জরুরি ও পরবর্তী ট্যুর ফান্ড",
      target_amount: 20000,
      saved_amount: 6500,
      target_date: null,
      wallet_id: bankWallet.id,
      note: "প্রতি মাসে ২,০০০ টাকা করে জমানো",
      created_at: ts,
    });

    saveDb(db);
  },

  exportBackupJson(): string {
    const db = loadDb();
    return JSON.stringify(
      {
        app: "Zubro Cost (দৈনিক ও ভ্রমণ হিসাব)",
        exportedAt: nowIso(),
        ...db,
      },
      null,
      2
    );
  },

  async exportFullBackupJson(): Promise<string> {
    const db = loadDb();
    const receiptIds = [
      ...db.expenses.map((e) => e.receipt_id),
      ...db.personal_transactions.map((t) => t.receipt_id),
    ].filter((id): id is string => Boolean(id));
    const receipts = await getReceiptsMap(receiptIds);
    return JSON.stringify(
      {
        app: "Zubro Cost (দৈনিক ও ভ্রমণ হিসাব)",
        exportedAt: nowIso(),
        ...db,
        receipts,
      },
      null,
      2
    );
  },

  exportSingleTripJson(tripId: string): string {
    const bundle = this.getTripBundle(tripId);
    if (!bundle) throw new Error("এই ভ্রমণটি পাওয়া যায়নি।");
    return JSON.stringify(
      {
        app: "Zubro Cost (দৈনিক ও ভ্রমণ হিসাব)",
        exportedAt: nowIso(),
        version: 3,
        trips: [bundle.trip],
        friends: bundle.friends,
        expenses: bundle.expenses,
        shares: bundle.shares,
        contributions: bundle.contributions,
        settlements: bundle.settlements,
        checklists: bundle.checklist,
      },
      null,
      2
    );
  },

  importBackupJson(jsonText: string, mode: "merge" | "replace" = "replace"): number {
    let parsed: Partial<DeviceDatabase> & { receipts?: Record<string, string> };
    try {
      parsed = JSON.parse(jsonText) as Partial<DeviceDatabase> & { receipts?: Record<string, string> };
    } catch {
      throw new Error("ফাইলটি সঠিক JSON ব্যাকআপ নয়।");
    }

    const hasAnyDataset =
      Array.isArray(parsed.trips) ||
      Array.isArray(parsed.personal_transactions) ||
      Array.isArray(parsed.wallets);
    if (!hasAnyDataset) {
      throw new Error("ব্যাকআপ ফাইলে ভ্রমণ বা ব্যক্তিগত হিসাবের তথ্য পাওয়া যায়নি।");
    }

    const incoming = normalizeDb(parsed);

    if (parsed.receipts && typeof parsed.receipts === "object") {
      for (const [rid, dataUrl] of Object.entries(parsed.receipts)) {
        if (typeof dataUrl === "string" && dataUrl.startsWith("data:image/")) {
          void saveReceiptImage(rid, dataUrl);
        }
      }
    }

    if (mode === "replace") {
      saveDb(incoming);
      return incoming.trips.length;
    }

    const current = loadDb();
    const tripIds = new Set(current.trips.map((t) => t.id));
    const friendIds = new Set(current.friends.map((f) => f.id));
    const expenseIds = new Set(current.expenses.map((e) => e.id));
    const shareIds = new Set(current.shares.map((s) => s.id));
    const contribIds = new Set(current.contributions.map((c) => c.id));
    const settleIds = new Set(current.settlements.map((s) => s.id));
    const checkIds = new Set(current.checklists.map((c) => c.id));

    const walletIds = new Set(current.wallets.map((w) => w.id));
    const pTxIds = new Set(current.personal_transactions.map((t) => t.id));
    const pBatchIds = new Set(current.personal_breakdowns.map((b) => b.id));
    const pBudgetCats = new Set(current.personal_budgets.map((b) => b.category));
    const pDebtIds = new Set(current.personal_debts.map((d) => d.id));
    const billIds = new Set(current.recurring_bills.map((b) => b.id));
    const goalIds = new Set(current.savings_goals.map((g) => g.id));

    for (const t of incoming.trips) if (!tripIds.has(t.id)) current.trips.push(t);
    for (const f of incoming.friends) if (!friendIds.has(f.id)) current.friends.push(f);
    for (const e of incoming.expenses) if (!expenseIds.has(e.id)) current.expenses.push(e);
    for (const s of incoming.shares) if (!shareIds.has(s.id)) current.shares.push(s);
    for (const c of incoming.contributions) if (!contribIds.has(c.id)) current.contributions.push(c);
    for (const st of incoming.settlements) if (!settleIds.has(st.id)) current.settlements.push(st);
    for (const ch of incoming.checklists) if (!checkIds.has(ch.id)) current.checklists.push(ch);

    for (const w of incoming.wallets) if (!walletIds.has(w.id)) current.wallets.push(w);
    for (const ptx of incoming.personal_transactions)
      if (!pTxIds.has(ptx.id)) current.personal_transactions.push(ptx);
    for (const pb of incoming.personal_breakdowns)
      if (!pBatchIds.has(pb.id)) current.personal_breakdowns.push(pb);
    for (const pbg of incoming.personal_budgets)
      if (!pBudgetCats.has(pbg.category)) current.personal_budgets.push(pbg);
    for (const pd of incoming.personal_debts)
      if (!pDebtIds.has(pd.id)) current.personal_debts.push(pd);
    for (const bl of incoming.recurring_bills)
      if (!billIds.has(bl.id)) current.recurring_bills.push(bl);
    for (const gl of incoming.savings_goals)
      if (!goalIds.has(gl.id)) current.savings_goals.push(gl);

    saveDb(current);
    return incoming.trips.length;
  },

  clearAllData(): void {
    saveDb(createEmptyDb());
    void clearAllIdb();
  },
};
