// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  calculateEqualShares,
  calculateWeightedShares,
  computeTripLedger,
  FUND_DISPLAY_NAME,
} from "./balances";
import { formatBanglaDate, formatTaka, parsePositiveAmount } from "./format";

describe("format helpers", () => {
  it("formats Taka with Bangla numerals", () => {
    expect(formatTaka(1250)).toBe("৳১,২৫০");
    expect(formatTaka(0)).toBe("৳০");
    expect(formatTaka(-500)).toBe("-৳৫০০");
  });

  it("parses both Bangla and English digits", () => {
    expect(parsePositiveAmount("১,২৫০")).toBe(1250);
    expect(parsePositiveAmount("500.5")).toBe(500.5);
    expect(parsePositiveAmount("০")).toBeNull();
    expect(parsePositiveAmount("-10")).toBeNull();
  });

  it("formats local ISO dates in Bangla without timezone shift", () => {
    const out = formatBanglaDate("2026-12-13");
    expect(out).toContain("১৩");
    expect(out).toContain("২০২৬");
  });
});

describe("calculateEqualShares", () => {
  it("keeps whole-taka remainder exact", () => {
    const shares = calculateEqualShares(1000, ["a", "b", "c"]);
    expect(shares).toEqual([
      { friend_id: "a", share_amount: 334 },
      { friend_id: "b", share_amount: 333 },
      { friend_id: "c", share_amount: 333 },
    ]);
    expect(shares.reduce((s, x) => s + x.share_amount, 0)).toBe(1000);
  });

  it("keeps decimal amounts exact to paisa", () => {
    const shares = calculateEqualShares(100, ["a", "b", "c"]);
    expect(shares.reduce((s, x) => s + x.share_amount, 0)).toBe(100);
  });
});

describe("calculateWeightedShares (percentage & ratio)", () => {
  it("splits percentages and assigns remainder to largest percentage", () => {
    const shares = calculateWeightedShares(1001, [
      { friend_id: "a", weight: 50 },
      { friend_id: "b", weight: 30 },
      { friend_id: "c", weight: 20 },
    ]);
    expect(shares.reduce((s, x) => s + x.share_amount, 0)).toBe(1001);
    expect(shares[0].share_amount).toBeGreaterThanOrEqual(500);
  });

  it("splits ratios (2x / 1x / 1x) while filtering out zero-weight friends", () => {
    const shares = calculateWeightedShares(2000, [
      { friend_id: "a", weight: 2 },
      { friend_id: "b", weight: 1 },
      { friend_id: "c", weight: 1 },
      { friend_id: "d", weight: 0 },
    ]);
    expect(shares).toEqual([
      { friend_id: "a", share_amount: 1000 },
      { friend_id: "b", share_amount: 500 },
      { friend_id: "c", share_amount: 500 },
    ]);
  });
});

describe("computeTripLedger & settle-up", () => {
  const friends = [
    { id: "f1", name: "রাহিম" },
    { id: "f2", name: "করিম" },
    { id: "f3", name: "সাকিব" },
    { id: "f4", name: "নাফিস" },
  ];

  it("balances contributions, fund expenses, pocket expenses, and all 3 split types with zero-sum", () => {
    const expenses = [
      { id: "e1", amount: 4000, paid_by: "fund" }, // equal: 1000 each
      { id: "e2", amount: 1500, paid_by: "f1" }, // selected: f1, f2 (750 each)
      { id: "e3", amount: 900, paid_by: "f2" }, // custom: f3=500, f4=400
      { id: "e4", amount: 1000, paid_by: "fund" }, // equal among all 4: 250 each
      { id: "e5", amount: 600, paid_by: "f3" }, // selected: f1, f3, f4 (200 each)
    ];

    const shares = [
      // e1
      { expense_id: "e1", friend_id: "f1", share_amount: 1000 },
      { expense_id: "e1", friend_id: "f2", share_amount: 1000 },
      { expense_id: "e1", friend_id: "f3", share_amount: 1000 },
      { expense_id: "e1", friend_id: "f4", share_amount: 1000 },
      // e2
      { expense_id: "e2", friend_id: "f1", share_amount: 750 },
      { expense_id: "e2", friend_id: "f2", share_amount: 750 },
      // e3
      { expense_id: "e3", friend_id: "f3", share_amount: 500 },
      { expense_id: "e3", friend_id: "f4", share_amount: 400 },
      // e4
      { expense_id: "e4", friend_id: "f1", share_amount: 250 },
      { expense_id: "e4", friend_id: "f2", share_amount: 250 },
      { expense_id: "e4", friend_id: "f3", share_amount: 250 },
      { expense_id: "e4", friend_id: "f4", share_amount: 250 },
      // e5
      { expense_id: "e5", friend_id: "f1", share_amount: 200 },
      { expense_id: "e5", friend_id: "f3", share_amount: 200 },
      { expense_id: "e5", friend_id: "f4", share_amount: 200 },
    ];

    const contributions = [
      { friend_id: "f1", amount: 2000 },
      { friend_id: "f2", amount: 2000 },
      { friend_id: "f3", amount: 1500 },
      { friend_id: "f4", amount: 1000 },
    ];

    const ledger = computeTripLedger({
      friends,
      expenses,
      shares,
      contributions,
      settlements: [],
    });

    expect(ledger.totalExpenses).toBe(8000);
    expect(ledger.totalContributions).toBe(6500);
    expect(ledger.fundExpenses).toBe(5000);
    expect(ledger.cashInHand).toBe(1500); // 6500 - 5000
    expect(ledger.totalBalanceSumCheck).toBe(0);

    // Individual check:
    // f1: gave 2000+1500=3500, share 1000+750+250+200=2200 -> +1300
    // f2: gave 2000+900=2900, share 1000+750+250=2000 -> +900
    // f3: gave 1500+600=2100, share 1000+500+250+200=1950 -> +150
    // f4: gave 1000, share 1000+400+250+200=1850 -> -850
    // Sum of friend balances = 1300 + 900 + 150 - 850 = +1500 = cashInHand!
    // Fund ledger balance = -1500 -> total sum = 0!
    const byId = Object.fromEntries(ledger.friendBalances.map((fb) => [fb.friend.id, fb]));
    expect(byId.f1.balance).toBe(1300);
    expect(byId.f2.balance).toBe(900);
    expect(byId.f3.balance).toBe(150);
    expect(byId.f4.balance).toBe(-850);

    // Apply all suggested settlements and ensure every balance becomes 0
    const appliedSettlements = ledger.suggestions.map((s) => ({
      from_friend_id: s.fromFriendId,
      to_friend_id: s.toFriendId,
      amount: s.amount,
    }));

    const after = computeTripLedger({
      friends,
      expenses,
      shares,
      contributions,
      settlements: appliedSettlements,
    });

    expect(after.cashInHand).toBe(0);
    expect(after.suggestions).toHaveLength(0);
    expect(after.totalBalanceSumCheck).toBe(0);
    for (const fb of after.friendBalances) {
      expect(fb.balance).toBe(0);
    }
  });

  it("handles fund deficit (negative cash in hand) and settles back to fund", () => {
    const ledger = computeTripLedger({
      friends: friends.slice(0, 2),
      expenses: [{ id: "e1", amount: 1000, paid_by: "fund" }],
      shares: [
        { expense_id: "e1", friend_id: "f1", share_amount: 500 },
        { expense_id: "e1", friend_id: "f2", share_amount: 500 },
      ],
      contributions: [{ friend_id: "f1", amount: 500 }],
      settlements: [],
    });

    expect(ledger.cashInHand).toBe(-500);
    expect(ledger.totalBalanceSumCheck).toBe(0);
    expect(ledger.suggestions).toEqual([
      {
        key: "f2->fund",
        fromFriendId: "f2",
        toFriendId: null,
        fromName: "করিম",
        toName: FUND_DISPLAY_NAME,
        amount: 500,
      },
    ]);
  });

  it("handles fractional rounding remainders without breaking zero-sum", () => {
    const ledger = computeTripLedger({
      friends: friends.slice(0, 3),
      expenses: [{ id: "e1", amount: 100, paid_by: "f1" }],
      shares: [
        { expense_id: "e1", friend_id: "f1", share_amount: 33.34 },
        { expense_id: "e1", friend_id: "f2", share_amount: 33.33 },
        { expense_id: "e1", friend_id: "f3", share_amount: 33.33 },
      ],
      contributions: [],
      settlements: [],
    });

    expect(ledger.totalBalanceSumCheck).toBe(0);
    const totalOut = ledger.suggestions.reduce((sum, s) => sum + s.amount, 0);
    expect(totalOut).toBe(66);
    expect(ledger.friendBalances.map((f) => f.balance)).toEqual([66, -33, -33]);
  });
});
