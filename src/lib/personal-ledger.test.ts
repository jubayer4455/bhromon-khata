// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  buildDebtReminderMessage,
  calculateBdCashTotal,
  calculateCashoutFee,
  computeBreakdownSummaries,
  computeBudgetStatuses,
  computeDebtSummary,
  computeMonthlyCalendar,
  computePersonalSummary,
} from "./personal-ledger";
import type {
  MoneyBreakdownBatch,
  PersonalBudget,
  PersonalDebt,
  PersonalTransaction,
  PersonalWallet,
} from "@/types/database";

const ts = "2026-12-10T10:00:00.000Z";

describe("Zubro Cost personal ledger math", () => {
  const wallets: PersonalWallet[] = [
    { id: "w-cash", name: "মানিব্যাগ (ক্যাশ)", type: "cash", opening_balance: 1000, created_at: ts },
    { id: "w-bkash", name: "বিকাশ", type: "bkash", opening_balance: 12000, created_at: ts },
    { id: "w-bank", name: "ব্যাংক", type: "bank", opening_balance: 25000, created_at: ts },
  ];

  const batches: MoneyBreakdownBatch[] = [
    {
      id: "b-1",
      title: "বিকাশ থেকে ৫,০০০ টাকা ক্যাশ-আউট",
      source_wallet_id: "w-bkash",
      target_wallet_id: "w-cash",
      initial_amount: 5000,
      fee_amount: 93,
      created_on: "2026-12-10",
      status: "active",
      note: "সংসারের ও হাতখরচের জন্য",
      transfer_tx_id: "tx-tr-1",
      created_at: ts,
    },
  ];

  const txs: PersonalTransaction[] = [
    {
      id: "tx-tr-1",
      kind: "transfer",
      title: "বিকাশ → মানিব্যাগ ক্যাশ-আউট",
      purpose: "মাসের হাতখরচের নোট ভাঙানো",
      category: "cashout",
      amount: 5000,
      fee_amount: 93,
      wallet_id: "w-bkash",
      to_wallet_id: "w-cash",
      breakdown_id: "b-1",
      occurred_on: "2026-12-10",
      note: null,
      created_at: ts,
    },
    {
      id: "tx-inc-1",
      kind: "income",
      title: "ডিসেম্বর বেতন",
      purpose: "মাসিক আয়",
      category: "salary",
      amount: 15000,
      fee_amount: 0,
      wallet_id: "w-bank",
      to_wallet_id: null,
      breakdown_id: null,
      occurred_on: "2026-12-05",
      note: null,
      created_at: ts,
    },
    {
      id: "tx-exp-1",
      kind: "expense",
      title: "কাঁচাবাজার ও মাছ",
      purpose: "বাসার রান্নার বাজার",
      category: "groceries",
      amount: 1450,
      fee_amount: 0,
      wallet_id: "w-cash",
      to_wallet_id: null,
      breakdown_id: "b-1",
      occurred_on: "2026-12-11",
      note: null,
      created_at: ts,
    },
    {
      id: "tx-exp-2",
      kind: "expense",
      title: "বাস ও রিকশা ভাড়া",
      purpose: "অফিস যাতায়াত",
      category: "transport",
      amount: 350,
      fee_amount: 0,
      wallet_id: "w-cash",
      to_wallet_id: null,
      breakdown_id: "b-1",
      occurred_on: "2026-12-12",
      note: null,
      created_at: ts,
    },
    {
      id: "tx-exp-3",
      kind: "expense",
      title: "ওয়াইফাই বিল",
      purpose: "মাসিক ইন্টারনেট",
      category: "bills",
      amount: 1000,
      fee_amount: 0,
      wallet_id: "w-bkash",
      to_wallet_id: null,
      breakdown_id: null,
      occurred_on: "2026-12-12",
      note: null,
      created_at: ts,
    },
  ];

  it("computes exact wallet balances, net cash, fees, and monthly cashflow", () => {
    const summary = computePersonalSummary(wallets, txs, "2026-12");

    // Cash: 1000 + 5000 (transfer in) - 1450 - 350 = 4200
    expect(summary.walletBalanceMap.get("w-cash")).toBe(4200);
    // bKash: 12000 - 5000 - 93 (fee) - 1000 = 5907
    expect(summary.walletBalanceMap.get("w-bkash")).toBe(5907);
    // Bank: 25000 + 15000 = 40000
    expect(summary.walletBalanceMap.get("w-bank")).toBe(40000);
    // Total: 4200 + 5907 + 40000 = 50107
    expect(summary.totalBalance).toBe(50107);
    // Month income: 15000; Month expense includes fee (1450 + 350 + 1000 + 93 = 2893)
    expect(summary.monthIncome).toBe(15000);
    expect(summary.monthExpense).toBe(2893);
    expect(summary.monthNet).toBe(12107);
  });

  it("tracks broken note / cash-out batch remaining balance and itemized purposes", () => {
    const summaries = computeBreakdownSummaries(batches, txs, wallets);
    expect(summaries).toHaveLength(1);
    const batch = summaries[0];
    expect(batch.spentTotal).toBe(1800);
    expect(batch.remaining).toBe(3200);
    expect(batch.usedPercent).toBe(36);
    expect(batch.linkedExpenses).toHaveLength(2);
    expect(batch.targetWalletName).toBe("মানিব্যাগ (ক্যাশ)");
    expect(batch.sourceWalletName).toBe("বিকাশ");
  });

  it("calculates Bangladeshi note denomination total and 1.85% cashout fee cleanly", () => {
    const total = calculateBdCashTotal({
      1000: 2,
      500: 3,
      200: 1,
      100: 4,
      50: 2,
      20: 5,
      10: 5,
    });
    expect(total).toBe(2000 + 1500 + 200 + 400 + 100 + 100 + 50);
    expect(calculateCashoutFee(10000)).toBe(185);
    expect(calculateCashoutFee(5000)).toBe(93);
  });

  it("evaluates budgets, debts (lent vs borrowed + reminders), and daily calendar", () => {
    const budgets: PersonalBudget[] = [
      { id: "bg-all", category: "all", monthly_limit: 5000, created_at: ts },
      { id: "bg-groc", category: "groceries", monthly_limit: 1500, created_at: ts },
    ];
    const budgetStatuses = computeBudgetStatuses(budgets, txs, "2026-12", 15);
    expect(budgetStatuses[0].spent).toBe(2893);
    expect(budgetStatuses[0].pct).toBe(58);
    expect(budgetStatuses[1].spent).toBe(1450);
    expect(budgetStatuses[1].alertLevel).toBe("warning");

    const debts: PersonalDebt[] = [
      {
        id: "d-1",
        direction: "lent",
        person_name: "তানভীর",
        person_phone: "01712345678",
        amount: 2000,
        paid_amount: 500,
        wallet_id: "w-cash",
        due_date: "2026-12-28",
        occurred_on: "2026-12-08",
        note: "বই কেনার জন্য",
        payments: [{ id: "p-1", amount: 500, paid_on: "2026-12-10", note: null }],
        created_at: ts,
      },
      {
        id: "d-2",
        direction: "borrowed",
        person_name: "মেহেদী",
        person_phone: null,
        amount: 1200,
        paid_amount: 200,
        wallet_id: "w-cash",
        due_date: null,
        occurred_on: "2026-12-09",
        note: null,
        payments: [{ id: "p-2", amount: 200, paid_on: "2026-12-11", note: null }],
        created_at: ts,
      },
    ];
    const debtSummary = computeDebtSummary(debts);
    expect(debtSummary.totalReceivable).toBe(1500);
    expect(debtSummary.totalPayable).toBe(1000);
    expect(debtSummary.netPosition).toBe(500);
    expect(buildDebtReminderMessage(debts[0])).toContain("তানভীর");
    expect(buildDebtReminderMessage(debts[0])).toContain("৳১,৫০০");
    expect(buildDebtReminderMessage(debts[0])).toContain("Zubro Cost");

    const cal = computeMonthlyCalendar(txs, "2026-12");
    const day12 = cal.get("2026-12-12");
    expect(day12?.expense).toBe(1350);
    expect(day12?.txs).toHaveLength(2);
  });
});
