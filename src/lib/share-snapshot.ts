import LZString from "lz-string";
import type { PublicTripSummary, TripBundle } from "@/types/database";

interface CompactSnapshotV1 {
  v: 1;
  t: {
    id: string;
    title: string;
    destination: string | null;
    start_date: string | null;
    end_date: string | null;
    budget?: number | null;
    currency: string;
  };
  f: Array<[string, string]>; // [id, name]
  e: Array<[string, string, string | null, string, number, string, string, string]>; // [id, title, place, category, amount, paid_by, split_type, spent_on]
  s: Array<[string, string, number]>; // [expense_id, friend_id, share_amount]
  c: Array<[string, string, number, string]>; // [id, friend_id, amount, received_on]
  st: Array<[string, string | null, string | null, number, string]>; // [id, from, to, amount, settled_on]
}

export function encodeShareSnapshot(bundle: TripBundle): string {
  const payload: CompactSnapshotV1 = {
    v: 1,
    t: {
      id: bundle.trip.id,
      title: bundle.trip.title,
      destination: bundle.trip.destination,
      start_date: bundle.trip.start_date,
      end_date: bundle.trip.end_date,
      budget: bundle.trip.budget ?? null,
      currency: bundle.trip.currency || "BDT",
    },
    f: bundle.friends.map((fr) => [fr.id, fr.name]),
    e: bundle.expenses.map((ex) => [
      ex.id,
      ex.title,
      ex.place,
      ex.category,
      ex.amount,
      ex.paid_by,
      ex.split_type,
      ex.spent_on,
    ]),
    s: bundle.shares.map((sh) => [sh.expense_id, sh.friend_id, sh.share_amount]),
    c: bundle.contributions.map((co) => [co.id, co.friend_id, co.amount, co.received_on]),
    st: bundle.settlements.map((stm) => [
      stm.id,
      stm.from_friend_id,
      stm.to_friend_id,
      stm.amount,
      stm.settled_on,
    ]),
  };
  return LZString.compressToEncodedURIComponent(JSON.stringify(payload));
}

export function decodeShareSnapshot(token: string): PublicTripSummary | null {
  try {
    const raw = LZString.decompressFromEncodedURIComponent(token.trim());
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CompactSnapshotV1;
    if (!parsed || parsed.v !== 1 || !parsed.t || !Array.isArray(parsed.f)) {
      return null;
    }

    return {
      trip: {
        id: parsed.t.id,
        title: parsed.t.title,
        destination: parsed.t.destination ?? null,
        start_date: parsed.t.start_date ?? null,
        end_date: parsed.t.end_date ?? null,
        budget: parsed.t.budget ?? null,
        currency: parsed.t.currency || "BDT",
      },
      friends: parsed.f.map(([id, name]) => ({ id, name })),
      expenses: (parsed.e ?? []).map(
        ([id, title, place, category, amount, paid_by, split_type, spent_on]) => ({
          id,
          title,
          place,
          category: category as PublicTripSummary["expenses"][number]["category"],
          amount: Number(amount),
          paid_by,
          split_type: split_type as PublicTripSummary["expenses"][number]["split_type"],
          spent_on,
        })
      ),
      shares: (parsed.s ?? []).map(([expense_id, friend_id, share_amount], idx) => ({
        id: `sh_${idx}`,
        expense_id,
        friend_id,
        share_amount: Number(share_amount),
      })),
      contributions: (parsed.c ?? []).map(([id, friend_id, amount, received_on]) => ({
        id,
        friend_id,
        amount: Number(amount),
        received_on,
      })),
      settlements: (parsed.st ?? []).map(([id, from_friend_id, to_friend_id, amount, settled_on]) => ({
        id,
        from_friend_id,
        to_friend_id,
        amount: Number(amount),
        settled_on,
      })),
    };
  } catch {
    return null;
  }
}
