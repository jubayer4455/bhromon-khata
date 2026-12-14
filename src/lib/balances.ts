import type {
  TripContribution,
  TripExpense,
  TripExpenseShare,
  TripFriend,
  TripSettlement,
} from "@/types/database";

export interface FriendBalance {
  friend: Pick<TripFriend, "id" | "name">;
  contributions: number;
  pocketPaid: number;
  gave: number;
  share: number;
  settledPaid: number;
  settledReceived: number;
  settled: number;
  rawBalance: number;
  balance: number; // whole taka rounded, guaranteed zero-sum with fundLedgerBalance
}

export interface SettleUpSuggestion {
  key: string;
  fromFriendId: string | null; // null = ট্রিপ ফান্ড (আয়োজক)
  toFriendId: string | null; // null = ট্রিপ ফান্ড (আয়োজক)
  fromName: string;
  toName: string;
  amount: number; // whole taka
}

export interface TripLedgerSummary {
  totalExpenses: number;
  expenseCount: number;
  totalContributions: number;
  contributingFriendCount: number;
  fundExpenses: number;
  fundSettlementsIn: number;
  fundSettlementsOut: number;
  cashInHand: number; // contributions - fundExpenses + fundSettlementsIn - fundSettlementsOut (whole taka)
  rawCashInHand: number;
  fundLedgerBalance: number; // -cashInHand (account perspective in zero-sum ledger)
  perPersonAverage: number;
  friendBalances: FriendBalance[];
  suggestions: SettleUpSuggestion[];
  totalBalanceSumCheck: number; // sum of friendBalances + fundLedgerBalance (always 0)
}

export const FUND_DISPLAY_NAME = "ট্রিপ ফান্ড";

/**
 * Splits an expense amount across selected friend IDs.
 * Whole-taka inputs stay in whole taka, putting any remainder on the first share
 * (or 1 taka each to the first R friends so shares stay balanced and exact).
 * Decimal amounts are split to 2 decimals with any 0.01 remainder on the first share.
 */
export function calculateEqualShares(
  totalAmount: number,
  friendIds: string[]
): Array<{ friend_id: string; share_amount: number }> {
  if (friendIds.length === 0) return [];
  const count = friendIds.length;
  const roundedTotal = Math.round(totalAmount * 100) / 100;
  const isWholeTaka = Math.abs(roundedTotal - Math.round(roundedTotal)) < 0.001;

  if (isWholeTaka) {
    const intTotal = Math.round(roundedTotal);
    const base = Math.floor(intTotal / count);
    const remainder = intTotal - base * count;
    // Put remainder on the first share (or 1 per friend for fairness? Prompt: "put any rounding remainder on the largest share so totals always match exactly" — for equal split, first share receives 1 taka units or full remainder; distributing +1 to first `remainder` keeps max difference at 1 taka, and total matches exactly!)
    return friendIds.map((friendId, idx) => ({
      friend_id: friendId,
      share_amount: base + (idx < remainder ? 1 : 0),
    }));
  }

  const totalPaisa = Math.round(roundedTotal * 100);
  const basePaisa = Math.floor(totalPaisa / count);
  const remPaisa = totalPaisa - basePaisa * count;
  return friendIds.map((friendId, idx) => ({
    friend_id: friendId,
    share_amount: (basePaisa + (idx === 0 ? remPaisa : 0)) / 100,
  }));
}

/**
 * Splits an expense proportionally according to positive weights (used for both percentage %
 * and ratio/weight multipliers like 2x / 1x). Any rounding remainder is placed on the
 * largest-weight share so totals always match the expense amount exactly.
 */
export function calculateWeightedShares(
  totalAmount: number,
  weights: Array<{ friend_id: string; weight: number }>
): Array<{ friend_id: string; share_amount: number }> {
  const valid = weights.filter((w) => Number.isFinite(w.weight) && w.weight > 0);
  if (valid.length === 0 || !Number.isFinite(totalAmount) || totalAmount <= 0) return [];

  const totalWeight = valid.reduce((sum, w) => sum + w.weight, 0);
  if (totalWeight <= 0) return [];

  const roundedTotal = Math.round(totalAmount * 100) / 100;
  const isWholeTaka = Math.abs(roundedTotal - Math.round(roundedTotal)) < 0.001;
  const scale = isWholeTaka ? 1 : 100;
  const targetUnits = Math.round(roundedTotal * scale);

  const floors = valid.map((item) => Math.floor((targetUnits * item.weight) / totalWeight));
  let remainder = targetUnits - floors.reduce((sum, v) => sum + v, 0);

  if (remainder !== 0) {
    let bestIdx = 0;
    for (let i = 1; i < valid.length; i++) {
      if (valid[i].weight > valid[bestIdx].weight) {
        bestIdx = i;
      }
    }
    floors[bestIdx] += remainder;
  }

  return valid.map((item, idx) => ({
    friend_id: item.friend_id,
    share_amount: floors[idx] / scale,
  }));
}

export function computeTripLedger(params: {
  friends: Array<Pick<TripFriend, "id" | "name">>;
  expenses: Array<Pick<TripExpense, "id" | "amount" | "paid_by">>;
  shares: Array<Pick<TripExpenseShare, "expense_id" | "friend_id" | "share_amount">>;
  contributions: Array<Pick<TripContribution, "friend_id" | "amount">>;
  settlements: Array<Pick<TripSettlement, "from_friend_id" | "to_friend_id" | "amount">>;
}): TripLedgerSummary {
  const { friends, expenses, shares, contributions, settlements } = params;

  const contribByFriend = new Map<string, number>();
  const contributingFriends = new Set<string>();
  let totalContributions = 0;

  for (const c of contributions) {
    const amt = Number(c.amount) || 0;
    totalContributions += amt;
    contribByFriend.set(c.friend_id, (contribByFriend.get(c.friend_id) ?? 0) + amt);
    if (amt > 0) contributingFriends.add(c.friend_id);
  }

  const pocketPaidByFriend = new Map<string, number>();
  let totalExpenses = 0;
  let fundExpenses = 0;

  for (const e of expenses) {
    const amt = Number(e.amount) || 0;
    totalExpenses += amt;
    if (e.paid_by === "fund") {
      fundExpenses += amt;
    } else {
      pocketPaidByFriend.set(e.paid_by, (pocketPaidByFriend.get(e.paid_by) ?? 0) + amt);
    }
  }

  const shareByFriend = new Map<string, number>();
  for (const s of shares) {
    const amt = Number(s.share_amount) || 0;
    shareByFriend.set(s.friend_id, (shareByFriend.get(s.friend_id) ?? 0) + amt);
  }

  const settledPaidByFriend = new Map<string, number>();
  const settledReceivedByFriend = new Map<string, number>();
  let fundSettlementsIn = 0;
  let fundSettlementsOut = 0;

  for (const st of settlements) {
    const amt = Number(st.amount) || 0;
    if (st.from_friend_id === null) {
      fundSettlementsOut += amt;
    } else {
      settledPaidByFriend.set(
        st.from_friend_id,
        (settledPaidByFriend.get(st.from_friend_id) ?? 0) + amt
      );
    }

    if (st.to_friend_id === null) {
      fundSettlementsIn += amt;
    } else {
      settledReceivedByFriend.set(
        st.to_friend_id,
        (settledReceivedByFriend.get(st.to_friend_id) ?? 0) + amt
      );
    }
  }

  const rawCashInHand =
    totalContributions - fundExpenses + fundSettlementsIn - fundSettlementsOut;
  const cashInHand = Math.round(rawCashInHand);
  const fundLedgerBalance = -cashInHand;

  const friendBalances: FriendBalance[] = friends.map((friend) => {
    const contrib = contribByFriend.get(friend.id) ?? 0;
    const pocketPaid = pocketPaidByFriend.get(friend.id) ?? 0;
    const gave = contrib + pocketPaid;
    const share = shareByFriend.get(friend.id) ?? 0;
    const settledPaid = settledPaidByFriend.get(friend.id) ?? 0;
    const settledReceived = settledReceivedByFriend.get(friend.id) ?? 0;
    const settled = settledPaid - settledReceived;
    const rawBalance = gave - share + settled;

    return {
      friend,
      contributions: Math.round(contrib),
      pocketPaid: Math.round(pocketPaid),
      gave: Math.round(gave),
      share: Math.round(share),
      settledPaid: Math.round(settledPaid),
      settledReceived: Math.round(settledReceived),
      settled: Math.round(settled),
      rawBalance,
      balance: Math.round(rawBalance),
    };
  });

  // Ensure zero-sum across all rounded friend balances + fund ledger balance
  // by placing any fractional rounding remainder on the friend with the largest share.
  if (friendBalances.length > 0) {
    const currentSum =
      friendBalances.reduce((acc, fb) => acc + fb.balance, 0) + fundLedgerBalance;
    if (currentSum !== 0) {
      const target = [...friendBalances].sort(
        (a, b) =>
          b.share - a.share || Math.abs(b.rawBalance) - Math.abs(a.rawBalance)
      )[0];
      if (target) {
        target.balance -= currentSum;
      }
    }
  }

  // Build greedy minimum-transactions settle-up suggestions
  type AccountNode = {
    friendId: string | null;
    name: string;
    amount: number; // positive amount owed or to receive
  };

  const creditors: AccountNode[] = [];
  const debtors: AccountNode[] = [];

  for (const fb of friendBalances) {
    if (fb.balance > 0) {
      creditors.push({ friendId: fb.friend.id, name: fb.friend.name, amount: fb.balance });
    } else if (fb.balance < 0) {
      debtors.push({ friendId: fb.friend.id, name: fb.friend.name, amount: -fb.balance });
    }
  }

  // Treat the trip fund as its own account:
  // cashInHand > 0 => fundLedgerBalance < 0 => fund pays back leftover cash to creditors
  // cashInHand < 0 => fundLedgerBalance > 0 => debtors pay back deficit to fund
  if (fundLedgerBalance > 0) {
    creditors.push({ friendId: null, name: FUND_DISPLAY_NAME, amount: fundLedgerBalance });
  } else if (fundLedgerBalance < 0) {
    debtors.push({ friendId: null, name: FUND_DISPLAY_NAME, amount: -fundLedgerBalance });
  }

  const suggestions: SettleUpSuggestion[] = [];

  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, "bn"));
    debtors.sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, "bn"));

    const creditor = creditors[0];
    const debtor = debtors[0];
    const payAmount = Math.min(creditor.amount, debtor.amount);

    if (payAmount > 0) {
      suggestions.push({
        key: `${debtor.friendId ?? "fund"}->${creditor.friendId ?? "fund"}`,
        fromFriendId: debtor.friendId,
        toFriendId: creditor.friendId,
        fromName: debtor.name,
        toName: creditor.name,
        amount: payAmount,
      });
    }

    creditor.amount -= payAmount;
    debtor.amount -= payAmount;

    if (creditor.amount <= 0) creditors.shift();
    if (debtor.amount <= 0) debtors.shift();
  }

  const perPersonAverage =
    friends.length > 0 ? Math.round(totalExpenses / friends.length) : 0;

  const totalBalanceSumCheck =
    friendBalances.reduce((acc, fb) => acc + fb.balance, 0) + fundLedgerBalance;

  return {
    totalExpenses: Math.round(totalExpenses),
    expenseCount: expenses.length,
    totalContributions: Math.round(totalContributions),
    contributingFriendCount: contributingFriends.size,
    fundExpenses: Math.round(fundExpenses),
    fundSettlementsIn: Math.round(fundSettlementsIn),
    fundSettlementsOut: Math.round(fundSettlementsOut),
    cashInHand,
    rawCashInHand,
    fundLedgerBalance,
    perPersonAverage,
    friendBalances,
    suggestions,
    totalBalanceSumCheck,
  };
}
