import { useMemo, useState, type FormEvent } from "react";
import {
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  HandCoins,
  MessageCircle,
  PiggyBank,
  Plus,
  Target,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePreferences } from "@/contexts/PreferencesContext";
import { useToast } from "@/contexts/ToastContext";
import { dataService } from "@/lib/data-service";
import {
  formatBanglaDate,
  parsePositiveAmount,
  todayIsoDate,
  toBanglaNumber,
} from "@/lib/format";
import {
  getAllPersonalCategories,
  getPersonalCategoryMeta,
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
  CustomCategory,
  PersonalCategory,
  PersonalDebt,
  PersonalWallet,
  RecurringBill,
  SavingsGoal,
} from "@/types/database";

interface PlannerViewProps {
  wallets: PersonalWallet[];
  customCategories?: CustomCategory[];
  budgetStatuses: BudgetStatus[];
  debts: PersonalDebt[];
  bills: RecurringBill[];
  goals: SavingsGoal[];
  onChanged: () => Promise<void>;
}

export function PlannerView({
  wallets,
  customCategories = [],
  budgetStatuses,
  debts,
  bills,
  goals,
  onChanged,
}: PlannerViewProps) {
  const { showToast } = useToast();
  const { showTaka, t } = usePreferences();

  const [subTab, setSubTab] = useState<"debts" | "budgets" | "bills" | "goals">("debts");

  // Modal Triggers (keeps page clean with zero giant inline forms!)
  const [addDebtOpen, setAddDebtOpen] = useState(false);
  const [addBudgetOpen, setAddBudgetOpen] = useState(false);
  const [addBillOpen, setAddBillOpen] = useState(false);
  const [addGoalOpen, setAddGoalOpen] = useState(false);

  // Budget Form
  const [budgetCat, setBudgetCat] = useState<"all" | PersonalCategory>("all");
  const [budgetLimit, setBudgetLimit] = useState("");
  const [budgetErr, setBudgetErr] = useState<string | null>(null);

  // Debt Form & Partial Pay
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

  // Bill / EMI / Card Form
  const [billType, setBillType] = useState<"bill" | "emi" | "card">("bill");
  const [billTitle, setBillTitle] = useState("");
  const [billAmount, setBillAmount] = useState("");
  const [billCat, setBillCat] = useState<PersonalCategory>("bills");
  const [billWallet, setBillWallet] = useState(wallets[0]?.id ?? "");
  const [billFreq, setBillFreq] = useState<"monthly" | "weekly">("monthly");
  const [billDue, setBillDue] = useState(todayIsoDate());
  const [emiTotal, setEmiTotal] = useState("");
  const [billErr, setBillErr] = useState<string | null>(null);

  // Savings Goal Form & Contribute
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
  const expenseCategories = useMemo(
    () => getAllPersonalCategories("expense", customCategories),
    [customCategories]
  );

  const openCurrentAddModal = () => {
    if (subTab === "debts") setAddDebtOpen(true);
    else if (subTab === "budgets") setAddBudgetOpen(true);
    else if (subTab === "bills") setAddBillOpen(true);
    else setAddGoalOpen(true);
  };

  const handleSaveBudget = async (e: FormEvent) => {
    e.preventDefault();
    setBudgetErr(null);
    const parsed = parsePositiveAmount(budgetLimit);
    if (!parsed) {
      setBudgetErr("সঠিক বাজেট পরিমাণ লিখুন।");
      return;
    }
    await dataService.savePersonalBudget(budgetCat, parsed);
    setBudgetLimit("");
    setAddBudgetOpen(false);
    await onChanged();
    showToast("মাসিক বাজেট সেভ হয়েছে ✓");
  };

  const handleSaveDebt = async (e: FormEvent) => {
    e.preventDefault();
    setDebtErr(null);
    const err = validateDebtInput({
      person_name: debtName,
      amount: debtAmount,
      occurred_on: todayIsoDate(),
    });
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
      occurred_on: todayIsoDate(),
      note: debtNote || null,
      syncWallet: debtSyncWallet,
    });
    setDebtName("");
    setDebtPhone("");
    setDebtAmount("");
    setDebtDueDate("");
    setDebtNote("");
    setAddDebtOpen(false);
    await onChanged();
    showToast("ধার-দেনার হিসাব যোগ হয়েছে ✓");
  };

  const handleConfirmDebtPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!payingDebt) return;
    const amt = parsePositiveAmount(payDebtAmt);
    if (!amt) return;
    await dataService.addDebtPayment(payingDebt.id, {
      amount: amt,
      paid_on: todayIsoDate(),
      syncWalletId: payDebtSync ? payDebtWallet || null : null,
    });
    setPayingDebt(null);
    setPayDebtAmt("");
    await onChanged();
    showToast("পরিশোধ রেকর্ড হয়েছে ✓");
  };

  const handleSaveBill = async (e: FormEvent) => {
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
    const parsedEmi =
      billType === "emi" && emiTotal.trim() ? Math.max(1, Math.floor(Number(emiTotal) || 0)) : null;
    await dataService.saveRecurringBill({
      title: billTitle,
      category: billCat,
      amount: parsePositiveAmount(billAmount)!,
      wallet_id: billWallet,
      frequency: billFreq,
      next_due_on: billDue,
      bill_type: billType,
      total_installments: parsedEmi,
      paid_installments: 0,
    });
    setBillTitle("");
    setBillAmount("");
    setEmiTotal("");
    setAddBillOpen(false);
    await onChanged();
    showToast(billType === "emi" ? "EMI কিস্তি যোগ হয়েছে ✓" : "বিল রিমাইন্ডার যোগ হয়েছে ✓");
  };

  const handleSaveGoal = async (e: FormEvent) => {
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
      saved_amount: goalSaved ? parsePositiveAmount(goalSaved) ?? 0 : 0,
      target_date: goalDate || null,
      wallet_id: wallets[0]?.id ?? null,
    });
    setGoalTitle("");
    setGoalTarget("");
    setGoalSaved("");
    setGoalDate("");
    setAddGoalOpen(false);
    await onChanged();
    showToast("সঞ্চয় লক্ষ্যমাত্রা তৈরি হয়েছে ✓");
  };

  const handleGoalContribute = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeGoal) return;
    const amt = parsePositiveAmount(goalDeltaInput);
    if (!amt) return;
    await dataService.contributeSavingsGoal(
      activeGoal.id,
      amt * goalDeltaMode,
      goalSyncWallet ? goalWalletId || null : null,
      todayIsoDate()
    );
    setActiveGoal(null);
    setGoalDeltaInput("");
    await onChanged();
    showToast(goalDeltaMode === 1 ? "সঞ্চয়ে যোগ হয়েছে ✓" : "সঞ্চয় থেকে তোলা হয়েছে ✓");
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {t("বাজেট ও দেনা", "Budget & Debts")}
          </h1>
          <p className="text-xs text-[var(--muted-foreground)]">
            {t("ধার-দেনা, মাসিক বাজেট, বিল/EMI ও সঞ্চয় লক্ষ্য", "IOUs, budgets, bills/EMI & savings")}
          </p>
        </div>
        <Button type="button" size="sm" onClick={openCurrentAddModal}>
          <Plus className="h-4 w-4" />
          {t("যোগ করুন", "Add New")}
        </Button>
      </div>

      <Tabs
        value={subTab}
        onValueChange={(v) => setSubTab(v as typeof subTab)}
        className="space-y-4"
      >
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="debts" className="text-xs">
            <HandCoins className="h-3.5 w-3.5 hidden sm:inline" />
            {t("দেনা", "IOUs")} ({toBanglaNumber(debts.length)})
          </TabsTrigger>
          <TabsTrigger value="budgets" className="text-xs">
            <Target className="h-3.5 w-3.5 hidden sm:inline" />
            {t("বাজেট", "Budget")} ({toBanglaNumber(budgetStatuses.length)})
          </TabsTrigger>
          <TabsTrigger value="bills" className="text-xs">
            <CalendarClock className="h-3.5 w-3.5 hidden sm:inline" />
            {t("বিল/EMI", "Bills")} ({toBanglaNumber(bills.length)})
          </TabsTrigger>
          <TabsTrigger value="goals" className="text-xs">
            <PiggyBank className="h-3.5 w-3.5 hidden sm:inline" />
            {t("সঞ্চয়", "Goals")} ({toBanglaNumber(goals.length)})
          </TabsTrigger>
        </TabsList>

        {/* DEBTS */}
        <TabsContent value="debts" className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Card>
              <CardContent className="p-3.5">
                <span className="text-[11px] text-[var(--muted-foreground)]">মোট পাওনা</span>
                <p className="text-lg font-bold text-[var(--positive)] tabular-nums-bn">
                  {showTaka(debtSummary.totalReceivable)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3.5">
                <span className="text-[11px] text-[var(--muted-foreground)]">মোট দেনা</span>
                <p className="text-lg font-bold text-[var(--negative)] tabular-nums-bn">
                  {showTaka(debtSummary.totalPayable)}
                </p>
              </CardContent>
            </Card>
          </div>

          {debts.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center space-y-2">
                <p className="text-sm text-[var(--muted-foreground)]">কোনো ধার-দেনা নেই।</p>
                <Button type="button" size="sm" variant="outline" onClick={() => setAddDebtOpen(true)}>
                  প্রথম ধার-দেনা যোগ করুন
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2.5">
              {debts.map((debt) => {
                const rem = getDebtRemaining(debt);
                const settled = rem <= 0;
                return (
                  <Card key={debt.id}>
                    <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm truncate">{debt.person_name}</span>
                          <Badge variant={settled ? "outline" : debt.direction === "lent" ? "positive" : "negative"}>
                            {settled
                              ? "পরিশোধিত ✓"
                              : debt.direction === "lent"
                                ? `পাবো ${showTaka(rem)}`
                                : `দেব ${showTaka(rem)}`}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5 tabular-nums-bn">
                          মূল: {showTaka(debt.amount)} · পরিশোধ: {showTaka(debt.paid_amount)}
                          {debt.due_date ? ` · শেষ তারিখ: ${formatBanglaDate(debt.due_date, "short")}` : ""}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {!settled && (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => {
                                setPayingDebt(debt);
                                setPayDebtAmt(String(rem));
                              }}
                              className="h-8 text-xs"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              পরিশোধ
                            </Button>
                            <Button asChild type="button" size="sm" variant="outline" className="h-8 text-xs">
                              <a href={buildDebtWhatsAppUrl(debt)} target="_blank" rel="noreferrer">
                                <MessageCircle className="h-3.5 w-3.5" />
                                WA
                              </a>
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-8 px-2"
                              onClick={async () => {
                                await navigator.clipboard?.writeText(buildDebtReminderMessage(debt));
                                setCopiedId(debt.id);
                                setTimeout(() => setCopiedId(null), 2000);
                              }}
                            >
                              {copiedId === debt.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                            </Button>
                          </>
                        )}
                        <button
                          type="button"
                          aria-label="মুছুন"
                          onClick={async () => {
                            await dataService.deletePersonalDebt(debt.id);
                            await onChanged();
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--negative-bg)] hover:text-[var(--negative)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* BUDGETS */}
        <TabsContent value="budgets" className="space-y-3">
          {budgetStatuses.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center space-y-2">
                <p className="text-sm text-[var(--muted-foreground)]">এখনো কোনো মাসিক বাজেট সেট করা হয়নি।</p>
                <Button type="button" size="sm" variant="outline" onClick={() => setAddBudgetOpen(true)}>
                  বাজেট সেট করুন
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2.5">
              {budgetStatuses.map((b) => (
                <Card key={b.budget.id}>
                  <CardContent className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold">{b.label}</p>
                        <p className="text-[11px] text-[var(--muted-foreground)] tabular-nums-bn">
                          খরচ {showTaka(b.spent)} / {showTaka(b.budget.monthly_limit)} ({toBanglaNumber(b.pct)}%)
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={b.remaining < 0 ? "negative" : "positive"}>
                          {b.remaining < 0
                            ? `অতিরিক্ত ${showTaka(Math.abs(b.remaining))}`
                            : `বাকি ${showTaka(b.remaining)}`}
                        </Badge>
                        <button
                          type="button"
                          onClick={async () => {
                            await dataService.deletePersonalBudget(b.budget.id);
                            await onChanged();
                          }}
                          className="text-[var(--muted-foreground)] hover:text-[var(--negative)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--secondary)]">
                      <div
                        className={`h-full rounded-full ${
                          b.alertLevel === "exceeded"
                            ? "bg-[var(--negative)]"
                            : b.alertLevel === "warning"
                              ? "bg-amber-500"
                              : "bg-[var(--primary)]"
                        }`}
                        style={{ width: `${Math.min(100, b.pct)}%` }}
                      />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* BILLS & EMI */}
        <TabsContent value="bills" className="space-y-3">
          {bills.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center space-y-2">
                <p className="text-sm text-[var(--muted-foreground)]">
                  কোনো নিয়মিত বিল, কার্ড বিল বা EMI কিস্তি নেই।
                </p>
                <Button type="button" size="sm" variant="outline" onClick={() => setAddBillOpen(true)}>
                  বিল বা EMI যোগ করুন
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2.5">
              {bills.map((bill) => {
                const isEmi = bill.bill_type === "emi" && bill.total_installments;
                const done = !bill.active;
                return (
                  <Card key={bill.id}>
                    <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          {bill.bill_type === "card" && <CreditCard className="h-3.5 w-3.5 text-[var(--primary)]" />}
                          <span className="text-sm font-bold">{bill.title}</span>
                          <Badge variant={done ? "outline" : "secondary"}>
                            {done
                              ? "সম্পন্ন ✓"
                              : isEmi
                                ? `কিস্তি ${toBanglaNumber(bill.paid_installments ?? 0)}/${toBanglaNumber(bill.total_installments!)}`
                                : bill.bill_type === "card"
                                  ? "কার্ড বিল"
                                  : "নিয়মিত বিল"}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5 tabular-nums-bn">
                          {showTaka(bill.amount)} · {walletMap.get(bill.wallet_id) ?? "ওয়ালেট"} ·{" "}
                          {formatBanglaDate(bill.next_due_on, "short")}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {!done && (
                          <Button
                            type="button"
                            size="sm"
                            className="h-8 text-xs"
                            onClick={async () => {
                              await dataService.markRecurringBillPaid(bill.id, todayIsoDate());
                              await onChanged();
                              showToast("বিল পরিশোধ রেকর্ড হয়েছে ✓");
                            }}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            পরিশোধ
                          </Button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            await dataService.deleteRecurringBill(bill.id);
                            await onChanged();
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--negative-bg)] hover:text-[var(--negative)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* SAVINGS GOALS */}
        <TabsContent value="goals" className="space-y-3">
          {goals.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center space-y-2">
                <p className="text-sm text-[var(--muted-foreground)]">কোনো সঞ্চয় লক্ষ্য নেই।</p>
                <Button type="button" size="sm" variant="outline" onClick={() => setAddGoalOpen(true)}>
                  লক্ষ্যমাত্রা সেট করুন
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2.5">
              {goals.map((g) => {
                const pct =
                  g.target_amount > 0 ? Math.min(100, Math.round((g.saved_amount / g.target_amount) * 100)) : 0;
                return (
                  <Card key={g.id}>
                    <CardContent className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold">{g.title}</p>
                          <p className="text-[11px] text-[var(--muted-foreground)] tabular-nums-bn">
                            {showTaka(g.saved_amount)} / {showTaka(g.target_amount)} ({toBanglaNumber(pct)}%)
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            className="h-8 text-xs"
                            onClick={() => {
                              setActiveGoal(g);
                              setGoalDeltaMode(1);
                              setGoalDeltaInput("");
                            }}
                          >
                            জমা / তোলা
                          </Button>
                          <button
                            type="button"
                            onClick={async () => {
                              await dataService.deleteSavingsGoal(g.id);
                              await onChanged();
                            }}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--negative-bg)] hover:text-[var(--negative)] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--secondary)]">
                        <div
                          className="h-full rounded-full bg-[var(--primary)]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* ADD DEBT MODAL */}
      <ResponsiveSheet open={addDebtOpen} onOpenChange={setAddDebtOpen} title="নতুন ধার-দেনা যোগ">
        <form onSubmit={handleSaveDebt} className="space-y-3.5">
          {debtErr && <p className="text-xs text-[var(--negative)]">{debtErr}</p>}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--secondary)]/65 p-1">
            {(["lent", "borrowed"] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => setDebtDirection(dir)}
                className={`rounded-lg py-1.5 text-xs font-bold cursor-pointer ${
                  debtDirection === dir ? "bg-[var(--card)] shadow-sm" : "text-[var(--muted-foreground)]"
                }`}
              >
                {dir === "lent" ? "ধার দিলাম (পাবো)" : "ধার নিলাম (দেব)"}
              </button>
            ))}
          </div>
          <Input placeholder="ব্যক্তির নাম *" value={debtName} onChange={(e) => setDebtName(e.target.value)} required />
          <div className="grid grid-cols-2 gap-2">
            <Input placeholder="টাকার পরিমাণ *" inputMode="decimal" value={debtAmount} onChange={(e) => setDebtAmount(e.target.value)} required />
            <Input placeholder="ফোন (ঐচ্ছিক)" value={debtPhone} onChange={(e) => setDebtPhone(e.target.value)} />
          </div>
          <Input type="date" value={debtDueDate} onChange={(e) => setDebtDueDate(e.target.value)} />
          <Select value={debtWalletId} onValueChange={setDebtWalletId}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {wallets.map((w) => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <label className="flex items-center gap-2 text-xs">
            <Checkbox checked={debtSyncWallet} onCheckedChange={(v) => setDebtSyncWallet(Boolean(v))} />
            ওয়ালেট ব্যালেন্সেও আপডেট করুন
          </label>
          <Button type="submit" className="w-full">সেভ করুন</Button>
        </form>
      </ResponsiveSheet>

      {/* PAY DEBT MODAL */}
      <ResponsiveSheet open={Boolean(payingDebt)} onOpenChange={(o) => !o && setPayingDebt(null)} title="ধার পরিশোধ রেকর্ড">
        <form onSubmit={handleConfirmDebtPayment} className="space-y-3">
          <Input placeholder="পরিশোধের পরিমাণ" inputMode="decimal" value={payDebtAmt} onChange={(e) => setPayDebtAmt(e.target.value)} required />
          <Select value={payDebtWallet} onValueChange={setPayDebtWallet}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {wallets.map((w) => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <label className="flex items-center gap-2 text-xs">
            <Checkbox checked={payDebtSync} onCheckedChange={(v) => setPayDebtSync(Boolean(v))} />
            ওয়ালেটে যোগ/বাদ দিন
          </label>
          <Button type="submit" className="w-full">পরিশোধ নিশ্চিত করুন</Button>
        </form>
      </ResponsiveSheet>

      {/* ADD BUDGET MODAL */}
      <ResponsiveSheet open={addBudgetOpen} onOpenChange={setAddBudgetOpen} title="মাসিক বাজেট সেট করুন">
        <form onSubmit={handleSaveBudget} className="space-y-3">
          {budgetErr && <p className="text-xs text-[var(--negative)]">{budgetErr}</p>}
          <Select value={budgetCat} onValueChange={(v) => setBudgetCat(v as "all" | PersonalCategory)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">মোট মাসিক বাজেট</SelectItem>
              {expenseCategories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {getPersonalCategoryMeta(c.id, customCategories).label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input placeholder="মাসিক সীমা (৳) *" inputMode="decimal" value={budgetLimit} onChange={(e) => setBudgetLimit(e.target.value)} required />
          <Button type="submit" className="w-full">বাজেট সেভ করুন</Button>
        </form>
      </ResponsiveSheet>

      {/* ADD BILL / EMI / CARD MODAL */}
      <ResponsiveSheet open={addBillOpen} onOpenChange={setAddBillOpen} title="বিল, ক্রেডিট কার্ড বা EMI যোগ">
        <form onSubmit={handleSaveBill} className="space-y-3">
          {billErr && <p className="text-xs text-[var(--negative)]">{billErr}</p>}
          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--secondary)]/65 p-1 text-xs">
            {(
              [
                { id: "bill", label: "বিল" },
                { id: "emi", label: "কিস্তি / EMI" },
                { id: "card", label: "কার্ড বিল" },
              ] as const
            ).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setBillType(b.id)}
                className={`rounded-lg py-1.5 font-bold cursor-pointer ${
                  billType === b.id ? "bg-[var(--card)] shadow-sm" : "text-[var(--muted-foreground)]"
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
          <Input placeholder="নাম (যেমন: বাসা ভাড়া / ফোনের EMI) *" value={billTitle} onChange={(e) => setBillTitle(e.target.value)} required />
          <div className="grid grid-cols-2 gap-2">
            <Input placeholder="টাকার পরিমাণ *" inputMode="decimal" value={billAmount} onChange={(e) => setBillAmount(e.target.value)} required />
            <Input type="date" value={billDue} onChange={(e) => setBillDue(e.target.value)} required />
          </div>
          {billType === "emi" && (
            <Input placeholder="মোট কতটি কিস্তি (যেমন: 12)" inputMode="numeric" value={emiTotal} onChange={(e) => setEmiTotal(e.target.value)} />
          )}
          <div className="grid grid-cols-2 gap-2">
            <Select value={billCat} onValueChange={setBillCat}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {expenseCategories.map((c) => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={billFreq} onValueChange={(v) => setBillFreq(v as "monthly" | "weekly")}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="monthly">মাসিক</SelectItem>
                <SelectItem value="weekly">সাপ্তাহিক</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Select value={billWallet} onValueChange={setBillWallet}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {wallets.map((w) => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button type="submit" className="w-full">সেভ করুন</Button>
        </form>
      </ResponsiveSheet>

      {/* ADD GOAL MODAL */}
      <ResponsiveSheet open={addGoalOpen} onOpenChange={setAddGoalOpen} title="নতুন সঞ্চয় লক্ষ্য">
        <form onSubmit={handleSaveGoal} className="space-y-3">
          {goalErr && <p className="text-xs text-[var(--negative)]">{goalErr}</p>}
          <Input placeholder="লক্ষ্যের নাম (যেমন: নতুন ফোন / ট্যুর) *" value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} required />
          <div className="grid grid-cols-2 gap-2">
            <Input placeholder="মোট লক্ষ্য (৳) *" inputMode="decimal" value={goalTarget} onChange={(e) => setGoalTarget(e.target.value)} required />
            <Input placeholder="বর্তমান জমা (৳)" inputMode="decimal" value={goalSaved} onChange={(e) => setGoalSaved(e.target.value)} />
          </div>
          <Input type="date" value={goalDate} onChange={(e) => setGoalDate(e.target.value)} />
          <Button type="submit" className="w-full">লক্ষ্য তৈরি করুন</Button>
        </form>
      </ResponsiveSheet>

      {/* GOAL CONTRIBUTE MODAL */}
      <ResponsiveSheet open={Boolean(activeGoal)} onOpenChange={(o) => !o && setActiveGoal(null)} title={activeGoal?.title ?? "সঞ্চয় আপডেট"}>
        <form onSubmit={handleGoalContribute} className="space-y-3">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--secondary)]/65 p-1">
            <button type="button" onClick={() => setGoalDeltaMode(1)} className={`rounded-lg py-1.5 text-xs font-bold cursor-pointer ${goalDeltaMode === 1 ? "bg-[var(--card)] shadow-sm" : ""}`}>জমা (+)</button>
            <button type="button" onClick={() => setGoalDeltaMode(-1)} className={`rounded-lg py-1.5 text-xs font-bold cursor-pointer ${goalDeltaMode === -1 ? "bg-[var(--card)] shadow-sm" : ""}`}>তোলা (−)</button>
          </div>
          <Input placeholder="পরিমাণ (৳)" inputMode="decimal" value={goalDeltaInput} onChange={(e) => setGoalDeltaInput(e.target.value)} required />
          <Select value={goalWalletId} onValueChange={setGoalWalletId}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {wallets.map((w) => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <label className="flex items-center gap-2 text-xs">
            <Checkbox checked={goalSyncWallet} onCheckedChange={(v) => setGoalSyncWallet(Boolean(v))} />
            ওয়ালেট ব্যালেন্সেও আপডেট করুন
          </label>
          <Button type="submit" className="w-full">আপডেট করুন</Button>
        </form>
      </ResponsiveSheet>
    </div>
  );
}
