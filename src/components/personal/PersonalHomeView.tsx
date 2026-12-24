import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Calculator,
  Copy,
  Image as ImageIcon,
  Layers,
  Pencil,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { formatBanglaDate, formatTaka, toBanglaNumber } from "@/lib/format";
import { getReceiptImage } from "@/lib/indexed-db";
import { getPersonalCategoryMeta, getWalletTypeMeta } from "@/lib/personal-categories";
import type {
  BreakdownBatchSummary,
  BudgetStatus,
  PersonalSummary,
} from "@/lib/personal-ledger";
import type {
  PersonalTransaction,
  PersonalTransactionKind,
} from "@/types/database";

interface PersonalHomeViewProps {
  summary: PersonalSummary;
  breakdowns: BreakdownBatchSummary[];
  transactions: PersonalTransaction[];
  overallBudgetStatus: BudgetStatus | null;
  upcomingBillsCount: number;
  onAddTx: (kind: PersonalTransactionKind, presetWalletId?: string | null) => void;
  onEditTx: (tx: PersonalTransaction) => void;
  onDuplicateTx: (tx: PersonalTransaction) => void;
  onDeleteTx: (txId: string) => Promise<void>;
  onOpenWallets: () => void;
  onOpenDenomination: () => void;
  onOpenNewBreakdown: () => void;
  onInspectBreakdown: (item: BreakdownBatchSummary) => void;
  onAddExpenseToBreakdown: (batchId: string, walletId: string) => void;
  onLoadSamplePersonal: () => Promise<void>;
  onGoToPlanner: () => void;
}

export function PersonalHomeView({
  summary,
  breakdowns,
  transactions,
  overallBudgetStatus,
  upcomingBillsCount,
  onAddTx,
  onEditTx,
  onDuplicateTx,
  onDeleteTx,
  onOpenWallets,
  onOpenDenomination,
  onOpenNewBreakdown,
  onInspectBreakdown,
  onAddExpenseToBreakdown,
  onLoadSamplePersonal,
  onGoToPlanner,
}: PersonalHomeViewProps) {
  const [selectedWalletFilter, setSelectedWalletFilter] = useState<string>("all");
  const [kindFilter, setKindFilter] = useState<"all" | PersonalTransactionKind>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [deletingTx, setDeletingTx] = useState<PersonalTransaction | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [viewingReceipt, setViewingReceipt] = useState<{ title: string; src: string | null } | null>(
    null
  );

  const walletMap = useMemo(
    () => new Map(summary.wallets.map((w) => [w.wallet.id, w.wallet])),
    [summary.wallets]
  );

  const breakdownMap = useMemo(
    () => new Map(breakdowns.map((b) => [b.batch.id, b.batch])),
    [breakdowns]
  );

  const openReceiptPreview = async (tx: PersonalTransaction) => {
    if (!tx.receipt_id) return;
    setViewingReceipt({ title: tx.title, src: null });
    const img = await getReceiptImage(tx.receipt_id);
    setViewingReceipt({ title: tx.title, src: img });
  };

  const filteredTxs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (
        selectedWalletFilter !== "all" &&
        tx.wallet_id !== selectedWalletFilter &&
        tx.to_wallet_id !== selectedWalletFilter
      ) {
        return false;
      }
      if (kindFilter !== "all" && tx.kind !== kindFilter) {
        return false;
      }
      if (q) {
        const hay = `${tx.title} ${tx.purpose ?? ""} ${tx.note ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, selectedWalletFilter, kindFilter, searchQuery]);

  const groupedTxs = useMemo(() => {
    const groups = new Map<string, { date: string; totalSpent: number; items: PersonalTransaction[] }>();
    for (const tx of filteredTxs) {
      const existing = groups.get(tx.occurred_on) ?? {
        date: tx.occurred_on,
        totalSpent: 0,
        items: [],
      };
      if (tx.kind === "expense") {
        existing.totalSpent += (Number(tx.amount) || 0) + (Number(tx.fee_amount) || 0);
      } else if (tx.kind === "transfer" && tx.fee_amount > 0) {
        existing.totalSpent += Number(tx.fee_amount) || 0;
      }
      existing.items.push(tx);
      groups.set(tx.occurred_on, existing);
    }
    return Array.from(groups.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredTxs]);

  const handleConfirmDelete = async () => {
    if (!deletingTx) return;
    setDeleting(true);
    try {
      await onDeleteTx(deletingTx.id);
      setDeletingTx(null);
    } finally {
      setDeleting(false);
    }
  };

  const hasAnyData =
    transactions.length > 0 ||
    breakdowns.length > 0 ||
    summary.wallets.some((w) => w.wallet.opening_balance > 0);

  const activeBreakdowns = breakdowns.filter((b) => b.batch.status === "active");
  const closedBreakdowns = breakdowns.filter((b) => b.batch.status === "closed");

  return (
    <div className="space-y-6">
      {/* Top Hero Card */}
      <Card className="overflow-hidden border-[var(--primary)]/20 bg-gradient-to-br from-[var(--card)] via-[var(--card)] to-[var(--secondary)]/55">
        <CardContent className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary)]">
                  <Wallet className="h-3.5 w-3.5" />
                  আমার বর্তমান পকেট ও অ্যাকাউন্ট
                </span>
                {upcomingBillsCount > 0 && (
                  <button
                    type="button"
                    onClick={onGoToPlanner}
                    className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 cursor-pointer hover:opacity-90"
                  >
                    <AlertTriangle className="h-3 w-3" />
                    {toBanglaNumber(upcomingBillsCount)}টি আসন্ন বিল
                  </button>
                )}
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl tabular-nums-bn">
                {formatTaka(summary.totalBalance)}
              </h1>
              <p className="text-xs text-[var(--muted-foreground)] tabular-nums-bn">
                সব মিলিয়ে হাতে ও ডিজিটাল ওয়ালেটে মোট ব্যালেন্স ({toBanglaNumber(summary.wallets.length)}টি অ্যাকাউন্ট)
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" onClick={() => onAddTx("expense")}>
                <Plus className="h-4 w-4" />
                খরচ / ভাঙা
              </Button>
              <Button type="button" size="sm" variant="secondary" onClick={() => onAddTx("income")}>
                <ArrowDownLeft className="h-4 w-4" />
                আয় / জমা
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={onOpenNewBreakdown}>
                <Banknote className="h-4 w-4" />
                টাকা ভাঙান
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={onOpenDenomination}>
                <Calculator className="h-4 w-4" />
                নোট গণনা
              </Button>
            </div>
          </div>

          {/* 3 Metric Strips */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)]/75 px-3.5 py-2.5">
              <span className="text-[11px] text-[var(--muted-foreground)]">আজকের খরচ</span>
              <p className="mt-0.5 text-base font-bold text-[var(--negative)] tabular-nums-bn">
                {formatTaka(summary.todayExpense)}
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)]/75 px-3.5 py-2.5">
              <span className="text-[11px] text-[var(--muted-foreground)]">এই মাসে আয়</span>
              <p className="mt-0.5 text-base font-bold text-[var(--positive)] tabular-nums-bn">
                {formatTaka(summary.monthIncome)}
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)]/75 px-3.5 py-2.5">
              <span className="text-[11px] text-[var(--muted-foreground)]">এই মাসে মোট খরচ</span>
              <p className="mt-0.5 text-base font-bold tabular-nums-bn">
                {formatTaka(summary.monthExpense)}
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)]/75 px-3.5 py-2.5">
              <span className="text-[11px] text-[var(--muted-foreground)]">
                {overallBudgetStatus ? "মাসিক বাজেট বাকি" : "এই মাসে নিট"}
              </span>
              <p
                className={`mt-0.5 text-base font-bold tabular-nums-bn ${
                  overallBudgetStatus
                    ? overallBudgetStatus.remaining < 0
                      ? "text-[var(--negative)]"
                      : "text-[var(--positive)]"
                    : summary.monthNet >= 0
                      ? "text-[var(--positive)]"
                      : "text-[var(--negative)]"
                }`}
              >
                {overallBudgetStatus
                  ? formatTaka(overallBudgetStatus.remaining)
                  : formatTaka(summary.monthNet, { showPlus: true })}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* First-time Onboarding Banner */}
      {!hasAnyData && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-between gap-4 p-6 text-center sm:flex-row sm:text-left">
            <div className="space-y-1">
              <h2 className="text-lg font-bold">আপনার দৈনিক পকেট ও টাকা ভাঙানোর হিসাব শুরু করুন</h2>
              <p className="text-xs text-[var(--muted-foreground)] max-w-xl">
                প্রথমে ওয়ালেটগুলোতে হাতে বা বিকাশ/ব্যাংকে কত টাকা আছে তা সেট করুন, অথবা ১ ক্লিকে নমুনা হিসাব লোড করে পুরো অ্যাপটি দেখে নিন।
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 shrink-0">
              <Button type="button" onClick={onOpenWallets}>
                <Settings2 className="h-4 w-4" />
                ওয়ালেট ব্যালেন্স সেট করুন
              </Button>
              <Button type="button" variant="outline" onClick={() => void onLoadSamplePersonal()}>
                <Sparkles className="h-4 w-4" />
                নমুনা হিসাব দেখুন
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Multi-Wallet Strip */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[var(--muted-foreground)]">
            ওয়ালেট অনুযায়ী ব্যালেন্স (ফিল্টার করতে ট্যাপ করুন)
          </h2>
          <div className="flex items-center gap-2">
            {selectedWalletFilter !== "all" && (
              <button
                type="button"
                onClick={() => setSelectedWalletFilter("all")}
                className="text-xs font-bold text-[var(--primary)] hover:underline cursor-pointer"
              >
                সব ওয়ালেট দেখুন
              </button>
            )}
            <Button type="button" size="sm" variant="outline" onClick={onOpenWallets} className="h-8 text-xs">
              <Settings2 className="h-3.5 w-3.5" />
              ওয়ালেট ম্যানেজ
            </Button>
          </div>
        </div>

        <div className="flex gap-3 overflow-x-auto scrollbar-none pb-1">
          {summary.wallets.map(({ wallet, balance }) => {
            const meta = getWalletTypeMeta(wallet.type);
            const Icon = meta.icon;
            const active = selectedWalletFilter === wallet.id;
            return (
              <button
                key={wallet.id}
                type="button"
                onClick={() => setSelectedWalletFilter(active ? "all" : wallet.id)}
                className={`flex min-w-[168px] shrink-0 flex-col gap-2 rounded-3xl border p-3.5 text-left transition-all cursor-pointer ${
                  active
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm"
                    : "border-[var(--border)] bg-[var(--card)] hover:bg-[var(--secondary)]/55"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                      active ? "bg-white/20 text-white" : `${meta.accentBg} ${meta.accentText}`
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span
                    className={`text-[10px] font-semibold uppercase tracking-wide ${
                      active ? "text-white/80" : "text-[var(--muted-foreground)]"
                    }`}
                  >
                    {meta.label.split(" ")[0]}
                  </span>
                </div>
                <div>
                  <p className="text-xs font-semibold truncate">{wallet.name}</p>
                  <p className="text-lg font-bold tabular-nums-bn">{formatTaka(balance)}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active & Recent Money Breakdowns ("কত ভাঙলাম & কোন কাজে গেল") */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <Layers className="h-4 w-4 text-[var(--primary)]" />
              টাকা ও নোট ভাঙানোর হিসাব (কোন কাজে কত ভাঙলাম)
            </h2>
            <p className="text-xs text-[var(--muted-foreground)]">
              বিকাশ ক্যাশ-আউট বা বড় নোট ভেঙে কিসে কিসে খরচ হলো এবং হাতে কত বাকি আছে তা দেখুন।
            </p>
          </div>
          <Button type="button" size="sm" variant="secondary" onClick={onOpenNewBreakdown}>
            <Plus className="h-4 w-4" />
            নতুন ভাঙানো
          </Button>
        </div>

        {breakdowns.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-between gap-3 p-5 text-center sm:flex-row sm:text-left">
              <div className="text-xs text-[var(--muted-foreground)]">
                যেমন: “বিকাশ থেকে ৫,০০০ ক্যাশ-আউট করলাম” বা “১,০০০ টাকার নোট ভাঙলাম” — এগুলো আলাদা ট্র্যাক করলে সহজেই বোঝা যায় কোন খাতে কত গেল।
              </div>
              <Button type="button" size="sm" variant="outline" onClick={onOpenNewBreakdown} className="shrink-0">
                প্রথম ভাঙানো হিসাব খুলুন
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {[...activeBreakdowns, ...closedBreakdowns.slice(0, 2)].map((item) => {
              const { batch, targetWalletName, spentTotal, remaining, usedPercent, linkedExpenses } =
                item;
              return (
                <Card key={batch.id} className={batch.status === "closed" ? "opacity-75" : ""}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onInspectBreakdown(item)}
                        className="text-left min-w-0 cursor-pointer hover:underline"
                      >
                        <p className="font-bold text-sm truncate">{batch.title}</p>
                        <p className="text-[11px] text-[var(--muted-foreground)]">
                          {formatBanglaDate(batch.created_on, "short")} · {targetWalletName} ·{" "}
                          {toBanglaNumber(linkedExpenses.length)}টি খরচ
                        </p>
                      </button>
                      <Badge variant={batch.status === "active" ? "positive" : "outline"}>
                        {batch.status === "active" ? "বাকি ট্র্যাকিং" : "সম্পন্ন"}
                      </Badge>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs tabular-nums-bn">
                        <span>
                          ভাঙা: <strong>{formatTaka(batch.initial_amount)}</strong> · খরচ:{" "}
                          <strong>{formatTaka(spentTotal)}</strong>
                        </span>
                        <span
                          className={`font-bold ${
                            remaining < 0 ? "text-[var(--negative)]" : "text-[var(--positive)]"
                          }`}
                        >
                          বাকি {formatTaka(remaining)}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--secondary)]">
                        <div
                          className={`h-full rounded-full transition-all ${
                            remaining < 0 ? "bg-[var(--negative)]" : "bg-[var(--primary)]"
                          }`}
                          style={{ width: `${Math.min(100, usedPercent)}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs"
                        onClick={() => onInspectBreakdown(item)}
                      >
                        বিস্তারিত দেখুন
                      </Button>
                      {batch.status === "active" && (
                        <Button
                          type="button"
                          size="sm"
                          className="h-8 text-xs"
                          onClick={() => onAddExpenseToBreakdown(batch.id, batch.target_wallet_id)}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          এখান থেকে খরচ লিখুন
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Transactions Ledger + Search & Filter */}
      <section className="space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-bold">
            আয়, খরচ ও ভাঙানোর তালিকা ({toBanglaNumber(filteredTxs.length)})
          </h2>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: "সব" },
                { id: "expense", label: "খরচ" },
                { id: "income", label: "আয়" },
                { id: "transfer", label: "ট্রান্সফার" },
              ] as const
            ).map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => setKindFilter(k.id)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold cursor-pointer ${
                  kindFilter === k.id
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                    : "border-[var(--border)] bg-[var(--card)]"
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
          <Input
            placeholder="কিসের খরচ, কাজের বিবরণ বা নোট খুঁজুন…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 pr-9"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="খোঁজা মুছুন"
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {groupedTxs.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center space-y-3">
              <p className="text-sm font-medium text-[var(--muted-foreground)]">
                কোনো লেনদেন পাওয়া যায়নি।
              </p>
              <Button type="button" size="sm" onClick={() => onAddTx("expense")}>
                <Plus className="h-4 w-4" />
                প্রথম খরচ যোগ করুন
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {groupedTxs.map((group) => (
              <Card key={group.date} className="overflow-hidden">
                <div className="flex items-center justify-between border-b border-[var(--border)]/70 bg-[var(--secondary)]/55 px-4 py-2.5 text-xs">
                  <span className="font-bold">{formatBanglaDate(group.date, "long")}</span>
                  <span className="font-semibold text-[var(--muted-foreground)] tabular-nums-bn">
                    খরচ: {formatTaka(group.totalSpent)}
                  </span>
                </div>
                <div className="divide-y divide-[var(--border)]/60">
                  {group.items.map((tx) => {
                    const cat = getPersonalCategoryMeta(tx.category);
                    const CatIcon = cat.icon;
                    const fromW = walletMap.get(tx.wallet_id)?.name ?? "ওয়ালেট";
                    const toW = tx.to_wallet_id ? (walletMap.get(tx.to_wallet_id)?.name ?? "ওয়ালেট") : null;
                    const batchTitle = tx.breakdown_id ? breakdownMap.get(tx.breakdown_id)?.title : null;

                    return (
                      <div
                        key={tx.id}
                        className="flex flex-col gap-2.5 p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${cat.badgeBg} ${cat.badgeText}`}
                          >
                            {tx.kind === "transfer" ? (
                              <ArrowLeftRight className="h-5 w-5" />
                            ) : (
                              <CatIcon className="h-5 w-5" />
                            )}
                          </span>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-semibold text-sm break-words">{tx.title}</p>
                              <Badge variant="outline" className="text-[10px] px-2 py-0">
                                {cat.label}
                              </Badge>
                              {batchTitle && (
                                <Badge variant="positive" className="text-[10px] px-2 py-0">
                                  {batchTitle}
                                </Badge>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--muted-foreground)]">
                              <span>
                                {tx.kind === "transfer" && toW ? `${fromW} → ${toW}` : fromW}
                              </span>
                              {tx.purpose && <span>· কাজের বিবরণ: {tx.purpose}</span>}
                              {tx.fee_amount > 0 && (
                                <span className="text-[var(--negative)]">
                                  · চার্জ {formatTaka(tx.fee_amount)}
                                </span>
                              )}
                            </div>
                            {tx.note && (
                              <p className="text-xs text-[var(--muted-foreground)]/90 italic">
                                “{tx.note}”
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-1.5">
                              {tx.foreign_amount && tx.foreign_currency && (
                                <Badge variant="outline" className="text-[10px] tabular-nums-bn">
                                  {toBanglaNumber(tx.foreign_amount)} {tx.foreign_currency}
                                </Badge>
                              )}
                              {tx.receipt_id && (
                                <button
                                  type="button"
                                  onClick={() => void openReceiptPreview(tx)}
                                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--secondary)]/75 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--primary)] cursor-pointer"
                                >
                                  <ImageIcon className="h-3 w-3" />
                                  রসিদ দেখুন
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-3 sm:justify-end shrink-0">
                          <span
                            className={`inline-flex items-center gap-1 text-base font-bold tabular-nums-bn ${
                              tx.kind === "income"
                                ? "text-[var(--positive)]"
                                : tx.kind === "transfer"
                                  ? "text-[var(--primary)]"
                                  : "text-[var(--foreground)]"
                            }`}
                          >
                            {tx.kind === "income" ? (
                              <ArrowDownLeft className="h-4 w-4" />
                            ) : tx.kind === "expense" ? (
                              <ArrowUpRight className="h-4 w-4 text-[var(--negative)]" />
                            ) : null}
                            {tx.kind === "income"
                              ? formatTaka(tx.amount, { showPlus: true })
                              : tx.kind === "expense"
                                ? `-${formatTaka(tx.amount)}`
                                : formatTaka(tx.amount)}
                          </span>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              title="একই লেনদেন আবার যোগ"
                              aria-label={`${tx.title} আবার যোগ`}
                              onClick={() => onDuplicateTx(tx)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--secondary)] hover:text-[var(--foreground)] cursor-pointer"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`${tx.title} সম্পাদনা`}
                              onClick={() => onEditTx(tx)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--secondary)] hover:text-[var(--foreground)] cursor-pointer"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`${tx.title} মুছুন`}
                              onClick={() => setDeletingTx(tx)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--negative-bg)] hover:text-[var(--negative)] cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deletingTx)}
        onOpenChange={(val) => !val && setDeletingTx(null)}
        title="লেনদেনটি মুছে ফেলবেন?"
        description={
          deletingTx
            ? `“${deletingTx.title}” (${formatTaka(deletingTx.amount)}) মুছে ফেললে ওয়ালেট ব্যালেন্স অটো আপডেট হয়ে যাবে।`
            : ""
        }
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />

      <ResponsiveSheet
        open={Boolean(viewingReceipt)}
        onOpenChange={(val) => !val && setViewingReceipt(null)}
        title={viewingReceipt ? `রসিদ — ${viewingReceipt.title}` : "রসিদ"}
      >
        {viewingReceipt?.src ? (
          <img
            src={viewingReceipt.src}
            alt={viewingReceipt.title}
            className="mx-auto max-h-[65vh] w-auto rounded-2xl border border-[var(--border)] object-contain"
          />
        ) : (
          <p className="py-8 text-center text-sm text-[var(--muted-foreground)]">
            রসিদের ছবি পাওয়া যায়নি।
          </p>
        )}
      </ResponsiveSheet>
    </div>
  );
}
