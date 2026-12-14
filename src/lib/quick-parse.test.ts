import { describe, expect, it } from "vitest";
import { parseQuickExpenseText } from "./quick-parse";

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
});
