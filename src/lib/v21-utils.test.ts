// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseFinancialSms } from "./sms-parse";
import { parsePersonalCsv } from "./csv-import";
import { decryptBackupJson, encryptBackupJson, isEncryptedBackup } from "./crypto-backup";
import { computeMonthForecast, computeSixMonthTrend } from "./personal-ledger";
import type { PersonalTransaction, PersonalWallet } from "@/types/database";

const wallets: PersonalWallet[] = [
  { id: "w_cash", name: "মানিব্যাগ (ক্যাশ)", type: "cash", opening_balance: 0, created_at: "2026-01-01" },
  { id: "w_bkash", name: "বিকাশ", type: "bkash", opening_balance: 0, created_at: "2026-01-01" },
];

describe("parseFinancialSms", () => {
  it("parses bKash Cash Out SMS with fee and TrxID and suggests breakdown", () => {
    const sms =
      "Cash Out Tk 5,000.00 to 01712345678 successful. Fee Tk 92.50. Balance Tk 3,200.00. TrxID BK99AB12CD at 24/12/2026. bKash";
    const parsed = parseFinancialSms(sms);
    expect(parsed).not.toBeNull();
    expect(parsed?.walletType).toBe("bkash");
    expect(parsed?.kind).toBe("transfer");
    expect(parsed?.suggestBreakdown).toBe(true);
    expect(parsed?.amount).toBe(5000);
    expect(parsed?.fee).toBe(92.5);
    expect(parsed?.trxId).toBe("BK99AB12CD");
  });

  it("parses received money SMS as income", () => {
    const sms =
      "You have received Tk 2,500.00 from 01811223344. Fee Tk 0.00. Balance Tk 5,700.00. TrxID NG44XY88ZZ Nagad";
    const parsed = parseFinancialSms(sms);
    expect(parsed?.walletType).toBe("nagad");
    expect(parsed?.kind).toBe("income");
    expect(parsed?.amount).toBe(2500);
  });

  it("parses merchant payment SMS as expense", () => {
    const sms = "Payment Tk 450.00 to Aarong successful. Fee Tk 0.00. TrxID PM11223344 bKash";
    const parsed = parseFinancialSms(sms);
    expect(parsed?.kind).toBe("expense");
    expect(parsed?.amount).toBe(450);
    expect(parsed?.title).toContain("Aarong");
  });
});

describe("parsePersonalCsv", () => {
  it("parses Bangla and English headers cleanly", () => {
    const csv = `Date,Type,Title,Amount,Fee,Wallet,Note
2026-12-20,income,Salary,25000,0,বিকাশ,Monthly
2026-12-21,expense,Lunch,220,0,cash,Office`;
    const rows = parsePersonalCsv(csv, wallets);
    expect(rows).toHaveLength(2);
    expect(rows[0].kind).toBe("income");
    expect(rows[0].wallet_id).toBe("w_bkash");
    expect(rows[0].amount).toBe(25000);
    expect(rows[1].kind).toBe("expense");
    expect(rows[1].wallet_id).toBe("w_cash");
    expect(rows[1].amount).toBe(220);
  });
});

describe("encrypted JSON backup", () => {
  it("round-trips AES-GCM encrypted payload and rejects wrong password", async () => {
    const original = JSON.stringify({ hello: "zubro-cost", total: 1234 });
    const encrypted = await encryptBackupJson(original, "my-secret");
    expect(isEncryptedBackup(encrypted)).toBe(true);
    expect(encrypted).not.toContain("zubro-cost");

    const decrypted = await decryptBackupJson(encrypted, "my-secret");
    expect(decrypted).toBe(original);

    await expect(decryptBackupJson(encrypted, "wrong-pass")).rejects.toThrow();
  });
});

describe("trend & forecast analytics", () => {
  it("computes 6-month trend and current month forecast", () => {
    const txs: PersonalTransaction[] = [
      {
        id: "t1",
        kind: "income",
        title: "Salary",
        purpose: null,
        category: "salary",
        amount: 20000,
        fee_amount: 0,
        wallet_id: "w_cash",
        occurred_on: "2026-12-01",
        note: null,
        created_at: "2026-12-01",
      },
      {
        id: "t2",
        kind: "expense",
        title: "Food",
        purpose: null,
        category: "food",
        amount: 6000,
        fee_amount: 0,
        wallet_id: "w_cash",
        occurred_on: "2026-12-10",
        note: null,
        created_at: "2026-12-10",
      },
      {
        id: "t3",
        kind: "transfer",
        title: "Cashout",
        purpose: null,
        category: "cashout",
        amount: 5000,
        fee_amount: 93,
        wallet_id: "w_bkash",
        to_wallet_id: "w_cash",
        occurred_on: "2026-11-15",
        note: null,
        created_at: "2026-11-15",
      },
    ];

    const trend = computeSixMonthTrend(txs, "2026-12", 6);
    expect(trend).toHaveLength(6);
    expect(trend[5].income).toBe(20000);
    expect(trend[5].expense).toBe(6000);
    expect(trend[4].fees).toBe(93);

    const forecast = computeMonthForecast({ monthIncome: 20000, monthExpense: 6000 }, "2026-12", "2026-12-10");
    expect(forecast.dailyAvgExpense).toBe(600);
    expect(forecast.projectedMonthExpense).toBe(600 * 31);
    expect(forecast.savingsRatePct).toBe(70);
  });
});
