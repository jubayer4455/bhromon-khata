// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseQuickExpenseText, parseQuickPersonalText } from "./quick-parse";

describe("parseQuickExpenseText", () => {
  const friends = [
    { id: "f1", name: "রাহিম" },
    { id: "f2", name: "করিম" },
  ];

  it("extracts title, Bangla numeral amount, category, and payer friend", () => {
    const res = parseQuickExpenseText("পৌষী দুপুরের খাবার ২৪০০ রাহিম দিয়েছে", friends);
    expect(res.amount).toBe(2400);
    expect(res.category).toBe("food");
    expect(res.paidBy).toBe("f1");
    expect(res.title).toBe("পৌষী দুপুরের খাবার");
  });

  it("extracts transport expense paid from fund with English digits", () => {
    const res = parseQuickExpenseText("গ্রিন লাইন বাস ভাড়া 1600", friends);
    expect(res.amount).toBe(1600);
    expect(res.category).toBe("transport");
    expect(res.paidBy).toBeUndefined();
    expect(res.title).toBe("গ্রিন লাইন বাস ভাড়া");
  });

  it("detects hotel category and fund keyword", () => {
    const res = parseQuickExpenseText("রিসোর্ট বুকিং ৮,০০০ ফান্ড থেকে", friends);
    expect(res.amount).toBe(8000);
    expect(res.category).toBe("hotel");
    expect(res.paidBy).toBe("fund");
    expect(res.title).toBe("রিসোর্ট বুকিং");
  });

  it("parses quick personal expense/income text with wallet & Bangla digits", () => {
    const wallets = [
      { id: "w-cash", name: "মানিব্যাগ (ক্যাশ)", type: "cash" as const },
      { id: "w-bkash", name: "বিকাশ", type: "bkash" as const },
      { id: "w-nagad", name: "নগদ", type: "nagad" as const },
    ];
    const p1 = parseQuickPersonalText("কাঁচাবাজার মাছ ও সবজি ৬৫০ বিকাশ", wallets);
    expect(p1.amount).toBe(650);
    expect(p1.category).toBe("groceries");
    expect(p1.walletId).toBe("w-bkash");
    expect(p1.kind).toBe("expense");

    const p2 = parseQuickPersonalText("মাসিক বেতন ১৫০০০ আয়", wallets);
    expect(p2.amount).toBe(15000);
    expect(p2.kind).toBe("income");
    expect(p2.category).toBe("salary");
  });
});
