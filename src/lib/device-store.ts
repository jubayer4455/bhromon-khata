import type {
  ExpenseCategory,
  SplitType,
  Trip,
  TripBundle,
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
}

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
    version: 1,
    trips: [],
    friends: [],
    expenses: [],
    shares: [],
    contributions: [],
    settlements: [],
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
    version: 1,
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
  };
}

function loadDb(): DeviceDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DeviceDatabase>;
      return {
        version: 1,
        trips: Array.isArray(parsed.trips) ? parsed.trips : [],
        friends: Array.isArray(parsed.friends) ? parsed.friends : [],
        expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
        shares: Array.isArray(parsed.shares) ? parsed.shares : [],
        contributions: Array.isArray(parsed.contributions) ? parsed.contributions : [],
        settlements: Array.isArray(parsed.settlements) ? parsed.settlements : [],
      };
    }

    // Migrate any pre-existing legacy local data seamlessly if present
    const legacyRaw = localStorage.getItem(LEGACY_DEMO_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Partial<DeviceDatabase>;
      if (Array.isArray(legacy.trips) && legacy.trips.length > 0) {
        const migrated: DeviceDatabase = {
          version: 1,
          trips: legacy.trips,
          friends: Array.isArray(legacy.friends) ? legacy.friends : [],
          expenses: Array.isArray(legacy.expenses) ? legacy.expenses : [],
          shares: Array.isArray(legacy.shares) ? legacy.shares : [],
          contributions: Array.isArray(legacy.contributions) ? legacy.contributions : [],
          settlements: Array.isArray(legacy.settlements) ? legacy.settlements : [],
        };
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
}

export const deviceStore = {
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
    return { trip, friends, expenses, shares, contributions, settlements };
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
    const expenseIds = new Set(db.expenses.filter((e) => e.trip_id === tripId).map((e) => e.id));
    db.trips = db.trips.filter((t) => t.id !== tripId);
    db.friends = db.friends.filter((f) => f.trip_id !== tripId);
    db.expenses = db.expenses.filter((e) => e.trip_id !== tripId);
    db.shares = db.shares.filter((s) => !expenseIds.has(s.expense_id));
    db.contributions = db.contributions.filter((c) => c.trip_id !== tripId);
    db.settlements = db.settlements.filter((st) => st.trip_id !== tripId);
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
    shares: Array<{ friend_id: string; share_amount: number }>;
  }): TripExpense {
    const db = loadDb();
    const ts = nowIso();
    let expense: TripExpense;

    if (input.expenseId) {
      const idx = db.expenses.findIndex((e) => e.id === input.expenseId);
      if (idx === -1) throw new Error("খরচটি পাওয়া যায়নি।");
      expense = {
        ...db.expenses[idx],
        title: input.title.trim(),
        place: input.place?.trim() || null,
        category: input.category,
        amount: input.amount,
        paid_by: input.paid_by,
        split_type: input.split_type,
        spent_on: input.spent_on,
        note: input.note?.trim() || null,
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

  loadSampleTrip(): Trip {
    const db = loadDb();
    const sample = buildSampleTripData();
    db.trips.push(...sample.trips);
    db.friends.push(...sample.friends);
    db.expenses.push(...sample.expenses);
    db.shares.push(...sample.shares);
    db.contributions.push(...sample.contributions);
    db.settlements.push(...sample.settlements);
    saveDb(db);
    return sample.trips[0];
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

  importBackupJson(jsonText: string, mode: "merge" | "replace" = "replace"): number {
    let parsed: Partial<DeviceDatabase>;
    try {
      parsed = JSON.parse(jsonText) as Partial<DeviceDatabase>;
    } catch {
      throw new Error("ফাইলটি সঠিক JSON ব্যাকআপ নয়।");
    }

    if (!Array.isArray(parsed.trips)) {
      throw new Error("ব্যাকআপ ফাইলে ভ্রমণের তথ্য পাওয়া যায়নি।");
    }

    const incoming: DeviceDatabase = {
      version: 1,
      trips: parsed.trips,
      friends: Array.isArray(parsed.friends) ? parsed.friends : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      shares: Array.isArray(parsed.shares) ? parsed.shares : [],
      contributions: Array.isArray(parsed.contributions) ? parsed.contributions : [],
      settlements: Array.isArray(parsed.settlements) ? parsed.settlements : [],
    };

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

    for (const t of incoming.trips) if (!tripIds.has(t.id)) current.trips.push(t);
    for (const f of incoming.friends) if (!friendIds.has(f.id)) current.friends.push(f);
    for (const e of incoming.expenses) if (!expenseIds.has(e.id)) current.expenses.push(e);
    for (const s of incoming.shares) if (!shareIds.has(s.id)) current.shares.push(s);
    for (const c of incoming.contributions) if (!contribIds.has(c.id)) current.contributions.push(c);
    for (const st of incoming.settlements) if (!settleIds.has(st.id)) current.settlements.push(st);

    saveDb(current);
    return incoming.trips.length;
  },

  clearAllData(): void {
    saveDb(createEmptyDb());
  },
};
