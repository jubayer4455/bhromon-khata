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
  ExpenseCategory,
  PublicTripSummary,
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

function createEmptyDb(): DeviceDatabase {
  return {
    version: 2,
    trips: [],
    friends: [],
    expenses: [],
    shares: [],
    contributions: [],
    settlements: [],
    checklists: [],
  };
}

function normalizeDb(parsed: Partial<DeviceDatabase>): DeviceDatabase {
  return {
    version: 2,
    trips: Array.isArray(parsed.trips) ? parsed.trips : [],
    friends: Array.isArray(parsed.friends) ? parsed.friends : [],
    expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
    shares: Array.isArray(parsed.shares) ? parsed.shares : [],
    contributions: Array.isArray(parsed.contributions) ? parsed.contributions : [],
    settlements: Array.isArray(parsed.settlements) ? parsed.settlements : [],
    checklists: Array.isArray(parsed.checklists) ? parsed.checklists : [],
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
    version: 2,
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
    if (current.trips.length > 0) {
      void idbPutDbSnapshot(current);
      return false;
    }
    const idbSnap = await idbGetDbSnapshot();
    if (idbSnap && typeof idbSnap === "object") {
      const candidate = normalizeDb(idbSnap as Partial<DeviceDatabase>);
      if (candidate.trips.length > 0) {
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
    shares: Array<{ friend_id: string; share_amount: number }>;
  }): TripExpense {
    const db = loadDb();
    const ts = nowIso();
    let expense: TripExpense;

    if (input.expenseId) {
      const idx = db.expenses.findIndex((e) => e.id === input.expenseId);
      if (idx === -1) throw new Error("খরচটি পাওয়া যায়নি।");
      const prev = db.expenses[idx];
      if (prev.receipt_id && input.receipt_id !== prev.receipt_id) {
        void deleteReceiptImage(prev.receipt_id);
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
      };
      db.expenses[idx] = expense;
      db.shares = db.shares.filter((s) => s.expense_id !== expense.id);
    } else {
      expense = {
        id: uid(),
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

  deleteExpense(expenseId: string): void {
    const db = loadDb();
    const target = db.expenses.find((e) => e.id === expenseId);
    if (target?.receipt_id) {
      void deleteReceiptImage(target.receipt_id);
    }
    db.expenses = db.expenses.filter((e) => e.id !== expenseId);
    db.shares = db.shares.filter((s) => s.expense_id !== expenseId);
    saveDb(db);
  },

  saveContribution(input: {
    contributionId?: string;
    tripId: string;
    friend_id: string;
    amount: number;
    received_on: string;
    note: string | null;
  }): TripContribution {
    const db = loadDb();
    const ts = nowIso();
    if (input.contributionId) {
      const idx = db.contributions.findIndex((c) => c.id === input.contributionId);
      if (idx === -1) throw new Error("জমার তথ্য পাওয়া যায়নি।");
      db.contributions[idx] = {
        ...db.contributions[idx],
        friend_id: input.friend_id,
        amount: input.amount,
        received_on: input.received_on,
        note: input.note?.trim() || null,
      };
      saveDb(db);
      return db.contributions[idx];
    }

    const row: TripContribution = {
      id: uid(),
      user_id: DEVICE_USER_ID,
      trip_id: input.tripId,
      friend_id: input.friend_id,
      amount: input.amount,
      received_on: input.received_on,
      note: input.note?.trim() || null,
      created_at: ts,
    };
    db.contributions.push(row);
    saveDb(db);
    return row;
  },

  deleteContribution(contributionId: string): void {
    const db = loadDb();
    db.contributions = db.contributions.filter((c) => c.id !== contributionId);
    saveDb(db);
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

  exportBackupJson(): string {
    const db = loadDb();
    return JSON.stringify(
      {
        app: "ভ্রমণ খাতা (TripMate)",
        exportedAt: nowIso(),
        ...db,
      },
      null,
      2
    );
  },

  async exportFullBackupJson(): Promise<string> {
    const db = loadDb();
    const receiptIds = db.expenses
      .map((e) => e.receipt_id)
      .filter((id): id is string => Boolean(id));
    const receipts = await getReceiptsMap(receiptIds);
    return JSON.stringify(
      {
        app: "ভ্রমণ খাতা (TripMate)",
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
        app: "ভ্রমণ খাতা (TripMate)",
        exportedAt: nowIso(),
        version: 2,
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

    if (!Array.isArray(parsed.trips)) {
      throw new Error("ব্যাকআপ ফাইলে ভ্রমণের তথ্য পাওয়া যায়নি।");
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

    for (const t of incoming.trips) if (!tripIds.has(t.id)) current.trips.push(t);
    for (const f of incoming.friends) if (!friendIds.has(f.id)) current.friends.push(f);
    for (const e of incoming.expenses) if (!expenseIds.has(e.id)) current.expenses.push(e);
    for (const s of incoming.shares) if (!shareIds.has(s.id)) current.shares.push(s);
    for (const c of incoming.contributions) if (!contribIds.has(c.id)) current.contributions.push(c);
    for (const st of incoming.settlements) if (!settleIds.has(st.id)) current.settlements.push(st);
    for (const ch of incoming.checklists) if (!checkIds.has(ch.id)) current.checklists.push(ch);

    saveDb(current);
    return incoming.trips.length;
  },

  clearAllData(): void {
    saveDb(createEmptyDb());
    void clearAllIdb();
  },
};
