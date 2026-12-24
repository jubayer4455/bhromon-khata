import { useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  HandCoins,
  MessageCircle,
  PiggyBank,
  Plus,
  Target,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, Label } from "@/components/ui/input";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/contexts/ToastContext";
import { dataService } from "@/lib/data-service";
import { formatBanglaDate, formatTaka, parsePositiveAmount, todayIsoDate, toBanglaNumber } from "@/lib/format";
import {
  getPersonalCategoryMeta,
  PERSONAL_EXPENSE_CATEGORIES,
} from "@/lib/personal-categories";
import {
  buildDebtReminderMessage,
  buildDebtWhatsAppUrl,
  computeDebtSummary,
  getDebtRemaining,
  type BudgetStatus,
} from "@/lib/personal-ledger";
import {
  validateDebtInput,
  validateRecurringBillInput,
  validateSavingsGoalInput,
} from "@/lib/validation";
import type {
  PersonalCategory,
  PersonalDebt,
  PersonalWallet,
  RecurringBill,
  SavingsGoal,
} from "@/types/database";

interface PlannerViewProps {
  wallets: PersonalWallet[];
  budgetStatuses: BudgetStatus[];
  debts: PersonalDebt[];
  bills: RecurringBill[];
  goals: SavingsGoal[];
  onChanged: () => Promise<void>;
}

export function PlannerView({
  wallets,
  budgetStatuses,
  debts,
  bills,
  goals,
  onChanged,
}: PlannerViewProps) {
  const { showToast } = useToast();
  const [subTab, setSubTab] = useState<"budgets" | "debts" | "bills" | "goals">("debts");

  // Budget Form State
  const [budgetCat, setBudgetCat] = useState<"all" | PersonalCategory>("all");
  const [budgetLimit, setBudgetLimit] = useState("");
  const [budgetErr, setBudgetErr] = useState<string | null>(null);

  // Debt Form & Partial Pay State
  const [debtDirection, setDebtDirection] = useState<"lent" | "borrowed">("lent");
  const [debtName, setDebtName] = useState("");
  const [debtPhone, setDebtPhone] = useState("");
  const [debtAmount, setDebtAmount] = useState("");
  const [debtDueDate, setDebtDueDate] = useState("");
  const [debtWalletId, setDebtWalletId] = useState(wallets[0]?.id ?? "");
  const [debtSyncWallet, setDebtSyncWallet] = useState(true);
  const [debtNote, setDebtNote] = useState("");
  const [debtErr, setDebtErr] = useState<string | null>(null);

  const [payingDebt, setPayingDebt] = useState<PersonalDebt | null>(null);
  const [payDebtAmt, setPayDebtAmt] = useState("");
  const [payDebtWallet, setPayDebtWallet] = useState(wallets[0]?.id ?? "");
  const [payDebtSync, setPayDebtSync] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Recurring Bill Form State
  const [billTitle, setBillTitle] = useState("");
  const [billAmount, setBillAmount] = useState("");
  const [billCat, setBillCat] = useState<PersonalCategory>("bills");
  const [billWallet, setBillWallet] = useState(wallets[0]?.id ?? "");
  const [billFreq, setBillFreq] = useState<"monthly" | "weekly">("monthly");
  const [billDue, setBillDue] = useState(todayIsoDate());
  const [billErr, setBillErr] = useState<string | null>(null);

  // Savings Goal Form & Contribute State
  const [goalTitle, setGoalTitle] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalSaved, setGoalSaved] = useState("");
  const [goalDate, setGoalDate] = useState("");
  const [goalErr, setGoalErr] = useState<string | null>(null);
  const [activeGoal, setActiveGoal] = useState<SavingsGoal | null>(null);
  const [goalDeltaInput, setGoalDeltaInput] = useState("");
  const [goalDeltaMode, setGoalDeltaMode] = useState<1 | -1>(1);
  const [goalWalletId, setGoalWalletId] = useState(wallets[0]?.id ?? "");
  const [goalSyncWallet, setGoalSyncWallet] = useState(true);

  const debtSummary = useMemo(() => computeDebtSummary(debts), [debts]);
  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w.name])), [wallets]);
  const today = todayIsoDate();

  const handleSaveBudget = async (e: FormEvent) => {
    e.preventDefault();
    setBudgetErr(null);
    const parsed = parsePositiveAmount(budgetLimit);
    if (!parsed) {
      setBudgetErr("বাজেটের সঠিক পরিমাণ লিখুন।");
      return;
    }
    await dataService.savePersonalBudget(budgetCat, parsed);
    await onChanged();
    setBudgetLimit("");
    showToast("মাসিক বাজেট সেট হয়েছে ✓");
  };

  const handleAddDebt = async (e: FormEvent) => {
    e.preventDefault();
    setDebtErr(null);
    const err = validateDebtInput({ person_name: debtName, amount: debtAmount, occurred_on: today });
    if (err) {
      setDebtErr(err);
      return;
    }
    await dataService.savePersonalDebt({
      direction: debtDirection,
      person_name: debtName,
      person_phone: debtPhone || null,
      amount: parsePositiveAmount(debtAmount)!,
      wallet_id: debtWalletId || null,
      due_date: debtDueDate || null,
      occurred_on: today,
      note: debtNote || null,
      syncWallet: debtSyncWallet,
    });
    await onChanged();
    setDebtName("");
    setDebtPhone("");
    setDebtAmount("");
    setDebtDueDate("");
    setDebtNote("");
    showToast("ধার-দেনার হিসাব সংরক্ষিত হয়েছে ✓");
  };

  const handlePayDebtSubmit = async () => {
    if (!payingDebt) return;
    const amt = parsePositiveAmount(payDebtAmt);
    if (!amt) return;
    await dataService.addDebtPayment(payingDebt.id, {
      amount: amt,
      paid_on: todayIsoDate(),
      syncWalletId: payDebtSync ? payDebtWallet : null,
    });
    await onChanged();
    setPayingDebt(null);
    setPayDebtAmt("");
    showToast("পরিশোধের হিসাব যুক্ত হয়েছে ✓");
  };

  const handleAddBill = async (e: FormEvent) => {
    e.preventDefault();
    setBillErr(null);
    const err = validateRecurringBillInput({
      title: billTitle,
      amount: billAmount,
      wallet_id: billWallet,
      next_due_on: billDue,
    });
    if (err) {
      setBillErr(err);
      return;
    }
    await dataService.saveRecurringBill({
      title: billTitle,
      category: billCat,
      amount: parsePositiveAmount(billAmount)!,
      wallet_id: billWallet,
      frequency: billFreq,
      next_due_on: billDue,
    });
    await onChanged();
    setBillTitle("");
    setBillAmount("");
    showToast("নিয়মিত বিল যুক্ত হয়েছে ✓");
  };

  const handlePayBillNow = async (bill: RecurringBill) => {
    await dataService.markRecurringBillPaid(bill.id, todayIsoDate());
    await onChanged();
    showToast(`“${bill.title}” পরিশোধ হয়েছে ও পরবর্তী তারিখ আপডেট হয়েছে ✓`);
  };

  const handleAddGoal = async (e: FormEvent) => {
    e.preventDefault();
    setGoalErr(null);
    const err = validateSavingsGoalInput({
      title: goalTitle,
      target_amount: goalTarget,
      saved_amount: goalSaved || "0",
    });
    if (err) {
      setGoalErr(err);
      return;
    }
    await dataService.saveSavingsGoal({
      title: goalTitle,
      target_amount: parsePositiveAmount(goalTarget)!,
      saved_amount: goalSaved ? (parsePositiveAmount(goalSaved) ?? 0) : 0,
      target_date: goalDate || null,
      wallet_id: wallets[0]?.id ?? null,
    });
    await onChanged();
    setGoalTitle("");
    setGoalTarget("");
    setGoalSaved("");
    setGoalDate("");
    showToast("নতুন সেভিংস লক্ষ্য তৈরি হয়েছে ✓");
  };

  const handleContributeGoal = async () => {
    if (!activeGoal) return;
    const amt = parsePositiveAmount(goalDeltaInput);
    if (!amt) return;
    await dataService.contributeSavingsGoal(
      activeGoal.id,
      amt * goalDeltaMode,
      goalSyncWallet ? goalWalletId : null,
      todayIsoDate()
    );
    await onChanged();
    setActiveGoal(null);
    setGoalDeltaInput("");
    showToast(goalDeltaMode > 0 ? "সেভিংসে টাকা জমানো হয়েছে ✓" : "সেভিংস থেকে তোলা হয়েছে ✓");
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">বাজেট, ধার-দেনা ও সঞ্চয় পরিকল্পনা</h1>
        <p className="text-xs text-[var(--muted-foreground)]">
          কে কার কাছে পাবে, মাসিক খরচ লিমিট, নিয়মিত বিল এবং জমানোর লক্ষ্য এক জায়গায়।
        </p>
      </div>

      <Tabs value={subTab} onValueChange={(v) => setSubTab(v as typeof subTab)}>
        <TabsList>
          <TabsTrigger value="debts">ধার-দেনা ({toBanglaNumber(debts.length)})</TabsTrigger>
          <TabsTrigger value="budgets">বাজেট ({toBanglaNumber(budgetStatuses.length)})</TabsTrigger>
          <TabsTrigger value="bills">নিয়মিত বিল ({toBanglaNumber(bills.length)})</TabsTrigger>
          <TabsTrigger value="goals">সঞ্চয় লক্ষ্য ({toBanglaNumber(goals.length)})</TabsTrigger>
        </TabsList>

        {/* 1. DEBTS / LEND-BORROW */}
        <TabsContent value="debts" className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <Card>
              <CardContent className="p-3.5">
                <span className="text-[11px] text-[var(--muted-foreground)]">মোট পাবো (পাওনা)</span>
                <p className="text-lg font-bold text-[var(--positive)] tabular-nums-bn">
                  {formatTaka(debtSummary.totalReceivable)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3.5">
                <span className="text-[11px] text-[var(--muted-foreground)]">মোট দিতে হবে (দেনা)</span>
                <p className="text-lg font-bold text-[var(--negative)] tabular-nums-bn">
                  {formatTaka(debtSummary.totalPayable)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3.5">
                <span className="text-[11px] text-[var(--muted-foreground)]">নিট পাওনা/দেনা</span>
                <p className="text-lg font-bold tabular-nums-bn">
                  {formatTaka(debtSummary.netPosition, { showPlus: true })}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <HandCoins className="h-4 w-4 text-[var(--primary)]" />
                নতুন ধার-দেনা লিখুন
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddDebt} className="space-y-3">
                {debtErr && (
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--negative)]">
                    <AlertCircle className="h-3.5 w-3.5" />
                    {debtErr}
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[var(--border)] bg-[var(--secondary)]/60 p-1">
                  <button
                    type="button"
                    onClick={() => setDebtDirection("lent")}
                    className={`rounded-xl py-1.5 text-xs font-bold cursor-pointer ${
                      debtDirection === "lent"
                        ? "bg-[var(--card)] text-[var(--positive)] shadow-sm"
                        : "text-[var(--muted-foreground)]"
                    }`}
                  >
                    ধার দিলাম (পাবো)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDebtDirection("borrowed")}
                    className={`rounded-xl py-1.5 text-xs font-bold cursor-pointer ${
                      debtDirection === "borrowed"
                        ? "bg-[var(--card)] text-[var(--negative)] shadow-sm"
                        : "text-[var(--muted-foreground)]"
                    }`}
                  >
                    ধার নিলাম (দিতে হবে)
                  </button>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-4">
                  <Input
                    placeholder="ব্যক্তির নাম *"
                    value={debtName}
                    onChange={(e) => setDebtName(e.target.value)}
                    required
                  />
                  <Input
                    inputMode="decimal"
                    placeholder="টাকার পরিমাণ *"
                    value={debtAmount}
                    onChange={(e) => setDebtAmount(e.target.value)}
                    required
                  />
                  <Input
                    placeholder="ফোন (WhatsApp এর জন্য)"
                    value={debtPhone}
                    onChange={(e) => setDebtPhone(e.target.value)}
                  />
                  <Input
                    type="date"
                    title="ফেরত দেওয়ার সম্ভাব্য তারিখ"
                    value={debtDueDate}
                    onChange={(e) => setDebtDueDate(e.target.value)}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                      <Checkbox
                        checked={debtSyncWallet}
                        onCheckedChange={(v) => setDebtSyncWallet(Boolean(v))}
                      />
                      <span>ওয়ালেট ব্যালেন্স থেকে সমন্বয় করুন</span>
                    </label>
                    {debtSyncWallet && (
                      <Select value={debtWalletId} onValueChange={setDebtWalletId}>
                        <SelectTrigger className="h-8 w-[150px] text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {wallets.map((w) => (
                            <SelectItem key={w.id} value={w.id}>
                              {w.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                  <Button type="submit" size="sm">
                    <Plus className="h-4 w-4" />
                    যোগ করুন
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-2.5">
            {debts.map((debt) => {
              const remaining = getDebtRemaining(debt);
              const isSettled = remaining <= 0;
              return (
                <Card key={debt.id} className={isSettled ? "opacity-70" : ""}>
                  <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm">{debt.person_name}</span>
                        <Badge variant={isSettled ? "outline" : debt.direction === "lent" ? "positive" : "negative"}>
                          {isSettled
                            ? "পরিশোধ সম্পন্ন ✓"
                            : debt.direction === "lent"
                              ? `পাবো ${formatTaka(remaining)}`
                              : `দিতে হবে ${formatTaka(remaining)}`}
                        </Badge>
                      </div>
                      <p className="text-xs text-[var(--muted-foreground)] tabular-nums-bn">
                        মূল: {formatTaka(debt.amount)} · পরিশোধ হয়েছে: {formatTaka(debt.paid_amount)}
                        {debt.due_date ? ` · তারিখ: ${formatBanglaDate(debt.due_date, "short")}` : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {!isSettled && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            className="h-8 text-xs"
                            onClick={() => {
                              setPayingDebt(debt);
                              setPayDebtAmt(String(remaining));
                            }}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            পরিশোধ / আংশিক
                          </Button>
                          <Button type="button" size="sm" variant="outline" className="h-8 px-2.5 text-xs" asChild>
                            <a href={buildDebtWhatsAppUrl(debt)} target="_blank" rel="noreferrer">
                              <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                            </a>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 px-2.5 text-xs"
                            onClick={async () => {
                              await navigator.clipboard.writeText(buildDebtReminderMessage(debt));
                              setCopiedId(debt.id);
                              showToast("রিমাইন্ডার মেসেজ কপি হয়েছে ✓");
                              setTimeout(() => setCopiedId(null), 1500);
                            }}
                          >
                            {copiedId === debt.id ? (
                              <Check className="h-3.5 w-3.5 text-[var(--positive)]" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </Button>
                        </>
                      )}
                      <button
                        type="button"
                        aria-label={`${debt.person_name} মুছুন`}
                        onClick={() =>
                          void dataService.deletePersonalDebt(debt.id).then(onChanged)
                        }
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--negative-bg)] hover:text-[var(--negative)] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* 2. BUDGETS */}
        <TabsContent value="budgets" className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Target className="h-4 w-4 text-[var(--primary)]" />
                মাসিক বাজেট ও ক্যাটাগরি লিমিট সেট করুন
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveBudget} className="space-y-3">
                {budgetErr && <p className="text-xs font-semibold text-[var(--negative)]">{budgetErr}</p>}
                <div className="flex flex-wrap gap-2.5">
                  <Select
                    value={budgetCat}
                    onValueChange={(v) => setBudgetCat(v as "all" | PersonalCategory)}
                  >
                    <SelectTrigger className="w-[190px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">মোট মাসিক বাজেট</SelectItem>
                      {PERSONAL_EXPENSE_CATEGORIES.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    inputMode="decimal"
                    placeholder="মাসিক লিমিট (৳)"
                    value={budgetLimit}
                    onChange={(e) => setBudgetLimit(e.target.value)}
                    className="flex-1 min-w-[140px]"
                    required
                  />
                  <Button type="submit">সেট করুন</Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="grid gap-3 md:grid-cols-2">
            {budgetStatuses.map((b) => (
              <Card key={b.budget.id}>
                <CardContent className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm">{b.label}</p>
                      <p className="text-xs text-[var(--muted-foreground)] tabular-nums-bn">
                        খরচ {formatTaka(b.spent)} / {formatTaka(b.budget.monthly_limit)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge
                        variant={
                          b.alertLevel === "exceeded"
                            ? "negative"
                            : b.alertLevel === "warning"
                              ? "outline"
                              : "positive"
                        }
                      >
                        {toBanglaNumber(b.pct)}%
                      </Badge>
                      <button
                        type="button"
                        aria-label={`${b.label} মুছুন`}
                        onClick={() =>
                          void dataService.deletePersonalBudget(b.budget.id).then(onChanged)
                        }
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--muted-foreground)] hover:bg-[var(--negative-bg)] hover:text-[var(--negative)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--secondary)]">
                    <div
                      className={`h-full rounded-full transition-all ${
                        b.alertLevel === "exceeded"
                          ? "bg-[var(--negative)]"
                          : b.alertLevel === "warning"
                            ? "bg-amber-500"
                            : "bg-[var(--primary)]"
                      }`}
                      style={{ width: `${Math.min(100, b.pct)}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--muted-foreground)] tabular-nums-bn">
                    <span>দৈনিক গড়: {formatTaka(b.dailyAverage)}</span>
                    <span>
                      {b.remaining < 0
                        ? `সীমা অতিক্রম ${formatTaka(Math.abs(b.remaining))}`
                        : b.daysLeftAtCurrentPace !== null
                          ? `এই হারে আরও ~${toBanglaNumber(b.daysLeftAtCurrentPace)} দিন চলবে`
                          : `বাকি ${formatTaka(b.remaining)}`}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* 3. RECURRING BILLS */}
        <TabsContent value="bills" className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-[var(--primary)]" />
                নিয়মিত বিল / বাসা ভাড়া / সাবস্ক্রিপশন
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddBill} className="space-y-3">
                {billErr && <p className="text-xs font-semibold text-[var(--negative)]">{billErr}</p>}
                <div className="grid gap-2.5 sm:grid-cols-4">
                  <Input
                    placeholder="বিলের নাম (যেমন: ওয়াইফাই) *"
                    value={billTitle}
                    onChange={(e) => setBillTitle(e.target.value)}
                    required
                  />
                  <Input
                    inputMode="decimal"
                    placeholder="টাকা (৳) *"
                    value={billAmount}
                    onChange={(e) => setBillAmount(e.target.value)}
                    required
                  />
                  <Select value={billWallet} onValueChange={setBillWallet}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {wallets.map((w) => (
                        <SelectItem key={w.id} value={w.id}>
                          {w.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input type="date" value={billDue} onChange={(e) => setBillDue(e.target.value)} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-2">
                    <Select value={billFreq} onValueChange={(v) => setBillFreq(v as "monthly" | "weekly")}>
                      <SelectTrigger className="h-9 w-[140px] text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="monthly">প্রতি মাসে</SelectItem>
                        <SelectItem value="weekly">প্রতি সপ্তাহে</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={billCat} onValueChange={(v) => setBillCat(v as PersonalCategory)}>
                      <SelectTrigger className="h-9 w-[160px] text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PERSONAL_EXPENSE_CATEGORIES.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button type="submit" size="sm">
                    <Plus className="h-4 w-4" />
                    বিল সেভ করুন
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-2.5">
            {bills.map((bill) => {
              const isOverdue = bill.next_due_on <= today;
              const cat = getPersonalCategoryMeta(bill.category);
              return (
                <Card key={bill.id}>
                  <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-sm">{bill.title}</p>
                        <Badge variant={isOverdue ? "negative" : "outline"}>
                          {isOverdue ? "পরিশোধের সময় হয়েছে" : "আসন্ন"}
                        </Badge>
                      </div>
                      <p className="text-xs text-[var(--muted-foreground)] tabular-nums-bn">
                        {formatTaka(bill.amount)} · {cat.label} · ওয়ালেট:{" "}
                        {walletMap.get(bill.wallet_id) ?? "ওয়ালেট"} · পরবর্তী তারিখ:{" "}
                        {formatBanglaDate(bill.next_due_on, "short")}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        className="h-8 text-xs"
                        onClick={() => void handlePayBillNow(bill)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        এখন পরিশোধ করুন
                      </Button>
                      <button
                        type="button"
                        aria-label={`${bill.title} মুছুন`}
                        onClick={() =>
                          void dataService.deleteRecurringBill(bill.id).then(onChanged)
                        }
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--negative-bg)] hover:text-[var(--negative)] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* 4. SAVINGS GOALS */}
        <TabsContent value="goals" className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <PiggyBank className="h-4 w-4 text-[var(--primary)]" />
                নতুন সঞ্চয় লক্ষ্য (Savings Goal)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddGoal} className="space-y-3">
                {goalErr && <p className="text-xs font-semibold text-[var(--negative)]">{goalErr}</p>}
                <div className="grid gap-2.5 sm:grid-cols-4">
                  <Input
                    placeholder="লক্ষ্যের নাম (যেমন: নতুন ফোন) *"
                    value={goalTitle}
                    onChange={(e) => setGoalTitle(e.target.value)}
                    required
                  />
                  <Input
                    inputMode="decimal"
                    placeholder="মোট লক্ষ্য (৳) *"
                    value={goalTarget}
                    onChange={(e) => setGoalTarget(e.target.value)}
                    required
                  />
                  <Input
                    inputMode="decimal"
                    placeholder="আগে থেকে জমানো (ঐচ্ছিক)"
                    value={goalSaved}
                    onChange={(e) => setGoalSaved(e.target.value)}
                  />
                  <Input type="date" value={goalDate} onChange={(e) => setGoalDate(e.target.value)} />
                </div>
                <div className="flex justify-end">
                  <Button type="submit" size="sm">
                    <Plus className="h-4 w-4" />
                    লক্ষ্য তৈরি করুন
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="grid gap-3 md:grid-cols-2">
            {goals.map((g) => {
              const pct =
                g.target_amount > 0
                  ? Math.min(100, Math.round((g.saved_amount / g.target_amount) * 100))
                  : 0;
              return (
                <Card key={g.id}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-sm">{g.title}</p>
                        <p className="text-xs text-[var(--muted-foreground)] tabular-nums-bn">
                          জমানো {formatTaka(g.saved_amount)} / লক্ষ্য {formatTaka(g.target_amount)}
                        </p>
                      </div>
                      <Badge variant={pct >= 100 ? "positive" : "outline"}>
                        {toBanglaNumber(pct)}%
                      </Badge>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--secondary)]">
                      <div
                        className="h-full rounded-full bg-[var(--primary)] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          className="h-8 text-xs"
                          onClick={() => {
                            setActiveGoal(g);
                            setGoalDeltaMode(1);
                            setGoalDeltaInput("");
                          }}
                        >
                          + জমান
                        </Button>
                        {g.saved_amount > 0 && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs"
                            onClick={() => {
                              setActiveGoal(g);
                              setGoalDeltaMode(-1);
                              setGoalDeltaInput("");
                            }}
                          >
                            ভাঙুন / তুলুন
                          </Button>
                        )}
                      </div>
                      <button
                        type="button"
                        aria-label={`${g.title} মুছুন`}
                        onClick={() =>
                          void dataService.deleteSavingsGoal(g.id).then(onChanged)
                        }
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--negative-bg)] hover:text-[var(--negative)] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>

      {/* Partial / Full Debt Payment Modal */}
      <ResponsiveSheet
        open={Boolean(payingDebt)}
        onOpenChange={(val) => !val && setPayingDebt(null)}
        title={
          payingDebt
            ? `${payingDebt.person_name} — ${payingDebt.direction === "lent" ? "ধার ফেরত" : "ধার পরিশোধ"}`
            : "পরিশোধ"
        }
      >
        {payingDebt && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>পরিশোধের পরিমাণ (বাকি {formatTaka(getDebtRemaining(payingDebt))})</Label>
              <Input
                inputMode="decimal"
                value={payDebtAmt}
                onChange={(e) => setPayDebtAmt(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                <Checkbox
                  checked={payDebtSync}
                  onCheckedChange={(v) => setPayDebtSync(Boolean(v))}
                />
                <span>ওয়ালেট ব্যালেন্সে যোগ/বিয়োগ করুন</span>
              </label>
              {payDebtSync && (
                <Select value={payDebtWallet} onValueChange={setPayDebtWallet}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {wallets.map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        {w.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setPayingDebt(null)}>
                বাতিল
              </Button>
              <Button type="button" onClick={() => void handlePayDebtSubmit()}>
                নিশ্চিত করুন
              </Button>
            </div>
          </div>
        )}
      </ResponsiveSheet>

      {/* Goal Deposit / Withdraw Modal */}
      <ResponsiveSheet
        open={Boolean(activeGoal)}
        onOpenChange={(val) => !val && setActiveGoal(null)}
        title={
          activeGoal
            ? `${activeGoal.title} — ${goalDeltaMode > 0 ? "টাকা জমান" : "টাকা ভাঙুন / তুলুন"}`
            : "সঞ্চয় আপডেট"
        }
      >
        {activeGoal && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>টাকার পরিমাণ (৳)</Label>
              <Input
                inputMode="decimal"
                placeholder="যেমন: ১০০০"
                value={goalDeltaInput}
                onChange={(e) => setGoalDeltaInput(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                <Checkbox
                  checked={goalSyncWallet}
                  onCheckedChange={(v) => setGoalSyncWallet(Boolean(v))}
                />
                <span>ওয়ালেট ব্যালেন্স আপডেট করুন</span>
              </label>
              {goalSyncWallet && (
                <Select value={goalWalletId} onValueChange={setGoalWalletId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {wallets.map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        {w.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setActiveGoal(null)}>
                বাতিল
              </Button>
              <Button type="button" onClick={() => void handleContributeGoal()}>
                সংরক্ষণ করুন
              </Button>
            </div>
          </div>
        )}
      </ResponsiveSheet>
    </div>
  );
}
