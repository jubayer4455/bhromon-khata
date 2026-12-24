import { getPersonalCategoryMeta } from "@/lib/personal-categories";
import { formatBanglaDate, formatTaka, todayIsoDate } from "@/lib/format";
import type {
  CustomCategory,
  MoneyBreakdownBatch,
  PersonalBudget,
  PersonalCategory,
  PersonalDebt,
  PersonalTransaction,
  PersonalWallet,
  Trip,
  TripExpense,
} from "@/types/database";

export const BD_DENOMINATIONS = [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1] as const;

export function calculateBdCashTotal(counts: Partial<Record<number, number>>): number {
  let total = 0;
  for (const denom of BD_DENOMINATIONS) {
    const qty = Number(counts[denom] ?? 0);
    if (Number.isFinite(qty) && qty > 0) {
      total += denom * Math.floor(qty);
    }
  }
  return total;
}

export function calculateCashoutFee(amount: number, ratePercent = 1.85): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.round((amount * ratePercent) / 100);
}

export interface WalletWithBalance {
  wallet: PersonalWallet;
  balance: number;
  monthInflow: number;
  monthOutflow: number;
}

export interface PersonalSummary {
  wallets: WalletWithBalance[];
  walletBalanceMap: Map<string, number>;
  totalBalance: number;
  monthIncome: number;
  monthExpense: number;
  monthFees: number;
  monthNet: number;
  todayExpense: number;
  todayIncome: number;
  categoryTotals: Array<{
    category: PersonalCategory;
    label: string;
    color: string;
    amount: number;
  }>;
}

export function getCurrentMonthPrefix(dateStr: string = todayIsoDate()): string {
  return dateStr.slice(0, 7);
}

export function computePersonalSummary(
  wallets: PersonalWallet[],
  transactions: PersonalTransaction[],
  monthPrefix: string = getCurrentMonthPrefix(),
  today: string = todayIsoDate(),
  customCategories: CustomCategory[] = []
): PersonalSummary {
  const balanceMap = new Map<string, number>();
  const monthInflowMap = new Map<string, number>();
  const monthOutflowMap = new Map<string, number>();

  for (const w of wallets) {
    balanceMap.set(w.id, Number(w.opening_balance) || 0);
    monthInflowMap.set(w.id, 0);
    monthOutflowMap.set(w.id, 0);
  }

  let monthIncome = 0;
  let monthExpense = 0;
  let monthFees = 0;
  let todayExpense = 0;
  let todayIncome = 0;
  const catMap = new Map<PersonalCategory, number>();

  for (const tx of transactions) {
    const amt = Number(tx.amount) || 0;
    const fee = Number(tx.fee_amount) || 0;
    const inMonth = tx.occurred_on.startsWith(monthPrefix);
    const isToday = tx.occurred_on === today;

    if (tx.kind === "income") {
      balanceMap.set(tx.wallet_id, (balanceMap.get(tx.wallet_id) ?? 0) + amt);
      if (inMonth) {
        monthIncome += amt;
        monthInflowMap.set(tx.wallet_id, (monthInflowMap.get(tx.wallet_id) ?? 0) + amt);
      }
      if (isToday) todayIncome += amt;
    } else if (tx.kind === "expense") {
      const totalOut = amt + fee;
      balanceMap.set(tx.wallet_id, (balanceMap.get(tx.wallet_id) ?? 0) - totalOut);
      if (inMonth) {
        monthExpense += totalOut;
        monthFees += fee;
        monthOutflowMap.set(tx.wallet_id, (monthOutflowMap.get(tx.wallet_id) ?? 0) + totalOut);
        catMap.set(tx.category, (catMap.get(tx.category) ?? 0) + totalOut);
      }
      if (isToday) todayExpense += totalOut;
    } else if (tx.kind === "transfer") {
      const outTotal = amt + fee;
      balanceMap.set(tx.wallet_id, (balanceMap.get(tx.wallet_id) ?? 0) - outTotal);
      if (tx.to_wallet_id) {
        balanceMap.set(tx.to_wallet_id, (balanceMap.get(tx.to_wallet_id) ?? 0) + amt);
      }
      if (inMonth) {
        if (fee > 0) {
          monthExpense += fee;
          monthFees += fee;
          catMap.set("cashout", (catMap.get("cashout") ?? 0) + fee);
        }
        monthOutflowMap.set(tx.wallet_id, (monthOutflowMap.get(tx.wallet_id) ?? 0) + outTotal);
        if (tx.to_wallet_id) {
          monthInflowMap.set(tx.to_wallet_id, (monthInflowMap.get(tx.to_wallet_id) ?? 0) + amt);
        }
      }
      if (isToday && fee > 0) todayExpense += fee;
    }
  }

  const enrichedWallets: WalletWithBalance[] = wallets.map((wallet) => ({
    wallet,
    balance: Math.round((balanceMap.get(wallet.id) ?? 0) * 100) / 100,
    monthInflow: Math.round((monthInflowMap.get(wallet.id) ?? 0) * 100) / 100,
    monthOutflow: Math.round((monthOutflowMap.get(wallet.id) ?? 0) * 100) / 100,
  }));

  const totalBalance =
    Math.round(enrichedWallets.reduce((sum, item) => sum + item.balance, 0) * 100) / 100;

  const categoryTotals = Array.from(catMap.entries())
    .map(([category, amount]) => {
      const meta = getPersonalCategoryMeta(category, customCategories);
      return {
        category,
        label: meta.label,
        color: meta.chartColor,
        amount: Math.round(amount * 100) / 100,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  return {
    wallets: enrichedWallets,
    walletBalanceMap: balanceMap,
    totalBalance,
    monthIncome: Math.round(monthIncome * 100) / 100,
    monthExpense: Math.round(monthExpense * 100) / 100,
    monthFees: Math.round(monthFees * 100) / 100,
    monthNet: Math.round((monthIncome - monthExpense) * 100) / 100,
    todayExpense: Math.round(todayExpense * 100) / 100,
    todayIncome: Math.round(todayIncome * 100) / 100,
    categoryTotals,
  };
}

export interface BreakdownBatchSummary {
  batch: MoneyBreakdownBatch;
  sourceWalletName: string | null;
  targetWalletName: string;
  spentTotal: number;
  remaining: number;
  usedPercent: number;
  linkedExpenses: PersonalTransaction[];
}

export function computeBreakdownSummaries(
  batches: MoneyBreakdownBatch[],
  transactions: PersonalTransaction[],
  wallets: PersonalWallet[]
): BreakdownBatchSummary[] {
  const walletNameMap = new Map(wallets.map((w) => [w.id, w.name]));

  return batches.map((batch) => {
    const linkedExpenses = transactions
      .filter((tx) => tx.kind === "expense" && tx.breakdown_id === batch.id)
      .sort(
        (a, b) =>
          b.occurred_on.localeCompare(a.occurred_on) || b.created_at.localeCompare(a.created_at)
      );

    const spentTotal =
      Math.round(
        linkedExpenses.reduce(
          (sum, tx) => sum + (Number(tx.amount) || 0) + (Number(tx.fee_amount) || 0),
          0
        ) * 100
      ) / 100;

    const remaining = Math.round((batch.initial_amount - spentTotal) * 100) / 100;
    const usedPercent =
      batch.initial_amount > 0
        ? Math.min(100, Math.round((spentTotal / batch.initial_amount) * 100))
        : 0;

    return {
      batch,
      sourceWalletName: batch.source_wallet_id
        ? (walletNameMap.get(batch.source_wallet_id) ?? "অজানা ওয়ালেট")
        : null,
      targetWalletName: walletNameMap.get(batch.target_wallet_id) ?? "মানিব্যাগ",
      spentTotal,
      remaining,
      usedPercent,
      linkedExpenses,
    };
  });
}

export interface BudgetStatus {
  budget: PersonalBudget;
  label: string;
  spent: number;
  remaining: number;
  pct: number;
  dailyAverage: number;
  daysLeftAtCurrentPace: number | null;
  alertLevel: "ok" | "warning" | "exceeded";
}

export function computeBudgetStatuses(
  budgets: PersonalBudget[],
  transactions: PersonalTransaction[],
  monthPrefix: string = getCurrentMonthPrefix(),
  daysElapsedInMonth?: number,
  customCategories: CustomCategory[] = []
): BudgetStatus[] {
  const now = new Date();
  const [yrStr, moStr] = monthPrefix.split("-");
  const yr = Number(yrStr) || now.getFullYear();
  const mo = Number(moStr) || now.getMonth() + 1;
  const elapsed =
    daysElapsedInMonth && daysElapsedInMonth > 0
      ? daysElapsedInMonth
      : monthPrefix === getCurrentMonthPrefix()
        ? Math.max(1, now.getDate())
        : new Date(yr, mo, 0).getDate();

  return budgets.map((budget) => {
    const spent = transactions
      .filter((tx) => {
        if (!tx.occurred_on.startsWith(monthPrefix)) return false;
        if (tx.kind === "expense") {
          return budget.category === "all" || tx.category === budget.category;
        }
        if (tx.kind === "transfer" && tx.fee_amount > 0) {
          return budget.category === "all" || budget.category === "cashout";
        }
        return false;
      })
      .reduce((sum, tx) => {
        if (tx.kind === "transfer") return sum + (Number(tx.fee_amount) || 0);
        return sum + (Number(tx.amount) || 0) + (Number(tx.fee_amount) || 0);
      }, 0);

    const roundedSpent = Math.round(spent * 100) / 100;
    const remaining = Math.round((budget.monthly_limit - roundedSpent) * 100) / 100;
    const pct =
      budget.monthly_limit > 0
        ? Math.min(999, Math.round((roundedSpent / budget.monthly_limit) * 100))
        : 0;
    const dailyAverage = elapsed > 0 ? Math.round(roundedSpent / elapsed) : 0;
    const daysLeftAtCurrentPace =
      remaining > 0 && dailyAverage > 0 ? Math.max(0, Math.floor(remaining / dailyAverage)) : null;

    let alertLevel: "ok" | "warning" | "exceeded" = "ok";
    if (remaining < 0 || pct >= 100) {
      alertLevel = "exceeded";
    } else if (pct >= 80) {
      alertLevel = "warning";
    }

    const label =
      budget.category === "all"
        ? "মোট মাসিক বাজেট"
        : getPersonalCategoryMeta(budget.category, customCategories).label;

    return {
      budget,
      label,
      spent: roundedSpent,
      remaining,
      pct,
      dailyAverage,
      daysLeftAtCurrentPace,
      alertLevel,
    };
  });
}

export interface DebtSummary {
  totalReceivable: number;
  totalPayable: number;
  netPosition: number;
  openLentCount: number;
  openBorrowedCount: number;
}

export function getDebtRemaining(debt: PersonalDebt): number {
  return Math.max(0, Math.round((debt.amount - debt.paid_amount) * 100) / 100);
}

export function computeDebtSummary(debts: PersonalDebt[]): DebtSummary {
  let totalReceivable = 0;
  let totalPayable = 0;
  let openLentCount = 0;
  let openBorrowedCount = 0;

  for (const d of debts) {
    const rem = getDebtRemaining(d);
    if (rem <= 0) continue;
    if (d.direction === "lent") {
      totalReceivable += rem;
      openLentCount += 1;
    } else {
      totalPayable += rem;
      openBorrowedCount += 1;
    }
  }

  return {
    totalReceivable: Math.round(totalReceivable * 100) / 100,
    totalPayable: Math.round(totalPayable * 100) / 100,
    netPosition: Math.round((totalReceivable - totalPayable) * 100) / 100,
    openLentCount,
    openBorrowedCount,
  };
}

export function buildDebtReminderMessage(debt: PersonalDebt): string {
  const remaining = getDebtRemaining(debt);
  const dueText = debt.due_date ? ` (পরিশোধের তারিখ: ${formatBanglaDate(debt.due_date, "short")})` : "";
  if (debt.direction === "lent") {
    return `ভাই ${debt.person_name}, আমাদের ব্যক্তিগত হিসাবে তোমার কাছে আমার ${formatTaka(remaining)} পাওনা বাকি আছে${dueText}। সুবিধামতো দিয়ে দিও। — Zubro Cost`;
  }
  return `ভাই ${debt.person_name}, তোমার কাছ থেকে নেওয়া ধারের ${formatTaka(remaining)} এখনো বাকি আছে${dueText}, দ্রুত পরিশোধ করে দেব। — Zubro Cost`;
}

export function buildDebtWhatsAppUrl(debt: PersonalDebt): string {
  const text = encodeURIComponent(buildDebtReminderMessage(debt));
  const digits = (debt.person_phone ?? "").replace(/\D/g, "");
  if (digits.length >= 10) {
    const bdPhone = digits.startsWith("0") ? `88${digits}` : digits;
    return `https://wa.me/${bdPhone}?text=${text}`;
  }
  return `https://wa.me/?text=${text}`;
}

export interface CalendarDayBucket {
  date: string;
  income: number;
  expense: number;
  txs: PersonalTransaction[];
}

export function computeMonthlyCalendar(
  transactions: PersonalTransaction[],
  monthPrefix: string = getCurrentMonthPrefix()
): Map<string, CalendarDayBucket> {
  const map = new Map<string, CalendarDayBucket>();
  for (const tx of transactions) {
    if (!tx.occurred_on.startsWith(monthPrefix)) continue;
    const key = tx.occurred_on;
    const existing = map.get(key) ?? { date: key, income: 0, expense: 0, txs: [] };
    if (tx.kind === "income") {
      existing.income += Number(tx.amount) || 0;
    } else if (tx.kind === "expense") {
      existing.expense += (Number(tx.amount) || 0) + (Number(tx.fee_amount) || 0);
    } else if (tx.kind === "transfer" && tx.fee_amount > 0) {
      existing.expense += Number(tx.fee_amount) || 0;
    }
    existing.txs.push(tx);
    map.set(key, existing);
  }
  return map;
}

export interface AllTimeAnalytics {
  totalPersonalIncome: number;
  totalPersonalExpense: number;
  totalPersonalFees: number;
  totalTripsCount: number;
  totalTripExpenses: number;
  combinedExpense: number;
}

export function computeAllTimeAnalytics(
  personalTxs: PersonalTransaction[],
  trips: Trip[],
  tripExpenses: TripExpense[]
): AllTimeAnalytics {
  let totalPersonalIncome = 0;
  let totalPersonalExpense = 0;
  let totalPersonalFees = 0;

  for (const tx of personalTxs) {
    const fee = Number(tx.fee_amount) || 0;
    if (tx.kind === "income") {
      totalPersonalIncome += Number(tx.amount) || 0;
    } else if (tx.kind === "expense") {
      totalPersonalExpense += (Number(tx.amount) || 0) + fee;
      totalPersonalFees += fee;
    } else if (tx.kind === "transfer" && fee > 0) {
      totalPersonalExpense += fee;
      totalPersonalFees += fee;
    }
  }

  const totalTripExpenses = tripExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  return {
    totalPersonalIncome: Math.round(totalPersonalIncome),
    totalPersonalExpense: Math.round(totalPersonalExpense),
    totalPersonalFees: Math.round(totalPersonalFees),
    totalTripsCount: trips.length,
    totalTripExpenses: Math.round(totalTripExpenses),
    combinedExpense: Math.round(totalPersonalExpense + totalTripExpenses),
  };
}

export interface MonthlyTrendPoint {
  monthPrefix: string;
  label: string;
  income: number;
  expense: number;
  fees: number;
  savings: number;
}

export function computeSixMonthTrend(
  transactions: PersonalTransaction[],
  endMonthPrefix: string = getCurrentMonthPrefix(),
  monthsCount = 6
): MonthlyTrendPoint[] {
  const [yStr, mStr] = endMonthPrefix.split("-");
  const baseYear = Number(yStr) || new Date().getFullYear();
  const baseMonth = Number(mStr) || new Date().getMonth() + 1;
  const points: MonthlyTrendPoint[] = [];

  for (let i = monthsCount - 1; i >= 0; i--) {
    const dt = new Date(baseYear, baseMonth - 1 - i, 1);
    const prefix = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
    const label = new Intl.DateTimeFormat("bn-BD", { month: "short" }).format(dt);
    let income = 0;
    let expense = 0;
    let fees = 0;
    for (const tx of transactions) {
      if (!tx.occurred_on.startsWith(prefix)) continue;
      const amt = Number(tx.amount) || 0;
      const fee = Number(tx.fee_amount) || 0;
      if (tx.kind === "income") {
        income += amt;
      } else if (tx.kind === "expense") {
        expense += amt + fee;
        fees += fee;
      } else if (tx.kind === "transfer" && fee > 0) {
        expense += fee;
        fees += fee;
      }
    }
    const rIn = Math.round(income);
    const rOut = Math.round(expense);
    points.push({
      monthPrefix: prefix,
      label,
      income: rIn,
      expense: rOut,
      fees: Math.round(fees),
      savings: rIn - rOut,
    });
  }
  return points;
}

export interface MonthForecast {
  daysElapsed: number;
  daysInMonth: number;
  dailyAvgExpense: number;
  projectedMonthExpense: number;
  savingsRatePct: number;
}

export function computeMonthForecast(
  summary: Pick<PersonalSummary, "monthIncome" | "monthExpense">,
  monthPrefix: string = getCurrentMonthPrefix(),
  todayIso: string = todayIsoDate()
): MonthForecast {
  const [yStr, mStr] = monthPrefix.split("-");
  const yr = Number(yStr) || new Date().getFullYear();
  const mo = Number(mStr) || new Date().getMonth() + 1;
  const daysInMonth = new Date(yr, mo, 0).getDate();
  const currentPrefix = todayIso.slice(0, 7);
  const daysElapsed =
    monthPrefix === currentPrefix
      ? Math.max(1, Math.min(daysInMonth, Number(todayIso.slice(8, 10)) || 1))
      : daysInMonth;

  const dailyAvgExpense = Math.round(summary.monthExpense / daysElapsed);
  const projectedMonthExpense = Math.round(dailyAvgExpense * daysInMonth);
  const savingsRatePct =
    summary.monthIncome > 0
      ? Math.round(((summary.monthIncome - summary.monthExpense) / summary.monthIncome) * 100)
      : 0;

  return {
    daysElapsed,
    daysInMonth,
    dailyAvgExpense,
    projectedMonthExpense,
    savingsRatePct,
  };
}
