import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  Banknote,
  ChevronDown,
  Copy,
  Image as ImageIcon,
  Layers,
  Pencil,
  Plus,
  Search,
  Settings2,
  SlidersHorizontal,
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
import { usePreferences } from "@/contexts/PreferencesContext";
import { formatBanglaDate, todayIsoDate, toBanglaNumber } from "@/lib/format";
import { getReceiptImage } from "@/lib/indexed-db";
import {
  getAllPersonalCategories,
  getPersonalCategoryMeta,
  getWalletTypeMeta,
} from "@/lib/personal-categories";
import type {
  BreakdownBatchSummary,
  BudgetStatus,
  PersonalSummary,
} from "@/lib/personal-ledger";
import type {
  CustomCategory,
  PersonalTransaction,
  PersonalTransactionKind,
} from "@/types/database";

type DatePreset = "all" | "today" | "week" | "month" | "prev_month" | "custom";

interface PersonalHomeViewProps {
  summary: PersonalSummary;
  breakdowns: BreakdownBatchSummary[];
  transactions: PersonalTransaction[];
  customCategories: CustomCategory[];
  overallBudgetStatus: BudgetStatus | null;
  upcomingBillsCount: number;
  onAddTx: (kind: PersonalTransactionKind, presetWalletId?: string | null) => void;
  onEditTx: (tx: PersonalTransaction) => void;
  onDuplicateTx: (tx: PersonalTransaction) => void;
  onDeleteTx: (txId: string) => Promise<void>;
  onOpenWallets: () => void;
  onOpenQuickBalance: () => void;
  onOpenNewBreakdown: () => void;
  onInspectBreakdown: (item: BreakdownBatchSummary) => void;
  onAddExpenseToBreakdown: (batchId: string, walletId: string) => void;
  onLoadSamplePersonal: () => Promise<void>;
  onGoToPlanner: () => void;
}

function getPrevMonthPrefix(iso: string): string {
  const [y, m] = iso.slice(0, 7).split("-").map(Number);
  const dt = new Date(y || 2026, (m || 1) - 2, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
}

export function PersonalHomeView({
  summary,
  breakdowns,
  transactions,
  customCategories,
  overallBudgetStatus,
  upcomingBillsCount,
  onAddTx,
  onEditTx,
  onDuplicateTx,
  onDeleteTx,
  onOpenWallets,
  onOpenQuickBalance,
  onOpenNewBreakdown,
  onInspectBreakdown,
  onAddExpenseToBreakdown,
  onLoadSamplePersonal,
  onGoToPlanner,
}: PersonalHomeViewProps) {
  const { showTaka, t } = usePreferences();

  const [selectedWalletFilter, setSelectedWalletFilter] = useState<string>("all");
  const [kindFilter, setKindFilter] = useState<"all" | PersonalTransactionKind>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [showAllBreakdowns, setShowAllBreakdowns] = useState(false);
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

  const filterCategories = useMemo(
    () => [
      ...getAllPersonalCategories("expense", customCategories),
      ...getAllPersonalCategories("income", customCategories).filter(
        (inc) => inc.id === "salary" || inc.id === "freelance" || inc.id.startsWith("custom_")
      ),
    ],
    [customCategories]
  );

  const activeFilterCount =
    (selectedWalletFilter !== "all" ? 1 : 0) +
    (kindFilter !== "all" ? 1 : 0) +
    (categoryFilter !== "all" ? 1 : 0) +
    (datePreset !== "all" ? 1 : 0);

  const clearFilters = () => {
    setSelectedWalletFilter("all");
    setKindFilter("all");
    setCategoryFilter("all");
    setDatePreset("all");
    setCustomFrom("");
    setCustomTo("");
    setSearchQuery("");
  };

  const openReceiptPreview = async (tx: PersonalTransaction) => {
    if (!tx.receipt_id) return;
    setViewingReceipt({ title: tx.title, src: null });
    const img = await getReceiptImage(tx.receipt_id);
    setViewingReceipt({ title: tx.title, src: img });
  };

  const filteredTxs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const today = todayIsoDate();
    const thisMonth = today.slice(0, 7);
    const prevMonth = getPrevMonthPrefix(today);
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 6);
    const weekAgoIso = weekAgo.toISOString().slice(0, 10);

    return transactions.filter((tx) => {
      if (
        selectedWalletFilter !== "all" &&
        tx.wallet_id !== selectedWalletFilter &&
        tx.to_wallet_id !== selectedWalletFilter
      ) {
        return false;
      }
      if (kindFilter !== "all" && tx.kind !== kindFilter) return false;
      if (categoryFilter !== "all" && tx.category !== categoryFilter) return false;
      if (datePreset === "today" && tx.occurred_on !== today) return false;
      if (datePreset === "week" && tx.occurred_on < weekAgoIso) return false;
      if (datePreset === "month" && !tx.occurred_on.startsWith(thisMonth)) return false;
      if (datePreset === "prev_month" && !tx.occurred_on.startsWith(prevMonth)) return false;
      if (datePreset === "custom") {
        if (customFrom && tx.occurred_on < customFrom) return false;
        if (customTo && tx.occurred_on > customTo) return false;
      }
      if (q) {
        const hay = `${tx.title} ${tx.purpose ?? ""} ${tx.note ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    transactions,
    selectedWalletFilter,
    kindFilter,
    categoryFilter,
    datePreset,
    customFrom,
    customTo,
    searchQuery,
  ]);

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
  const visibleBreakdowns = showAllBreakdowns ? activeBreakdowns : activeBreakdowns.slice(0, 2);

  return (
    <div className="space-y-6">
      {/* Calm, Uncluttered Balance Hero Card */}
      <Card className="overflow-hidden border-[var(--primary)]/18 bg-gradient-to-br from-[var(--card)] via-[var(--card)] to-[var(--secondary)]/45">
        <CardContent className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--muted-foreground)]">
                  <Wallet className="h-3.5 w-3.5 text-[var(--primary)]" />
                  {t("মোট ব্যালেন্স", "Total Balance")}
                </span>
                {upcomingBillsCount > 0 && (
                  <button
                    type="button"
                    onClick={onGoToPlanner}
                    className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 cursor-pointer"
                  >
                    <AlertTriangle className="h-3 w-3" />
                    {toBanglaNumber(upcomingBillsCount)}টি বিল
                  </button>
                )}
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl tabular-nums-bn">
                {showTaka(summary.totalBalance)}
              </h1>
            </div>

            {/* Only 2 crisp primary actions */}
            <div className="flex items-center gap-2.5">
              <Button type="button" onClick={() => onAddTx("expense")} className="flex-1 sm:flex-initial">
                <Plus className="h-4 w-4" />
                {t("যোগ করুন", "Add Entry")}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={onOpenNewBreakdown}
                className="flex-1 sm:flex-initial"
              >
                <Banknote className="h-4 w-4" />
                {t("টাকা ভাঙান", "Cash Out")}
              </Button>
            </div>
          </div>

          {/* Slim 3-column summary row */}
          <div className="grid grid-cols-3 divide-x divide-[var(--border)]/70 rounded-2xl border border-[var(--border)]/70 bg-[var(--background)]/75 py-2.5 text-center">
            <div className="px-2">
              <span className="block text-[11px] text-[var(--muted-foreground)]">
                {t("আজ খরচ", "Today")}
              </span>
              <span className="text-sm font-bold text-[var(--negative)] tabular-nums-bn">
                {showTaka(summary.todayExpense)}
              </span>
            </div>
            <div className="px-2">
              <span className="block text-[11px] text-[var(--muted-foreground)]">
                {t("মাসে আয়", "Income")}
              </span>
              <span className="text-sm font-bold text-[var(--positive)] tabular-nums-bn">
                {showTaka(summary.monthIncome)}
              </span>
            </div>
            <div className="px-2">
              <span className="block text-[11px] text-[var(--muted-foreground)]">
                {t("মাসে খরচ", "Expense")}
              </span>
              <span className="text-sm font-bold tabular-nums-bn">
                {showTaka(summary.monthExpense)}
              </span>
            </div>
          </div>

          {/* Subtle 1-line budget bar if configured */}
          {overallBudgetStatus && (
            <button
              type="button"
              onClick={onGoToPlanner}
              className="block w-full text-left space-y-1 cursor-pointer"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[var(--muted-foreground)] font-medium">
                  {t("মাসিক বাজেট", "Monthly Budget")} ({toBanglaNumber(overallBudgetStatus.pct)}%)
                </span>
                <span
                  className={`font-bold tabular-nums-bn ${
                    overallBudgetStatus.remaining < 0
                      ? "text-[var(--negative)]"
                      : "text-[var(--positive)]"
                  }`}
                >
                  {t("বাকি", "Left")} {showTaka(overallBudgetStatus.remaining)}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--secondary)]">
                <div
                  className={`h-full rounded-full transition-all ${
                    overallBudgetStatus.remaining < 0 ? "bg-[var(--negative)]" : "bg-[var(--primary)]"
                  }`}
                  style={{ width: `${Math.min(100, overallBudgetStatus.pct)}%` }}
                />
              </div>
            </button>
          )}
        </CardContent>
      </Card>

      {/* Clean Wallets Section */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold">{t("ওয়ালেটসমূহ", "Wallets")}</h2>
          <div className="flex items-center gap-1.5">
            <Button type="button" size="sm" variant="ghost" onClick={onOpenQuickBalance} className="h-8 text-xs">
              <Wallet className="h-3.5 w-3.5" />
              {t("ব্যালেন্স মেলান", "Set Balance")}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={onOpenWallets} className="h-8 text-xs">
              <Settings2 className="h-3.5 w-3.5" />
              {t("ম্যানেজ", "Manage")}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {summary.wallets.map(({ wallet, balance }) => {
            const wMeta = getWalletTypeMeta(wallet.type);
            const WIcon = wMeta.icon;
            const selected = selectedWalletFilter === wallet.id;
            return (
              <button
                key={wallet.id}
                type="button"
                onClick={() => setSelectedWalletFilter((cur) => (cur === wallet.id ? "all" : wallet.id))}
                className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                  selected
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm"
                    : "border-[var(--border)] bg-[var(--card)] hover:bg-[var(--secondary)]/45"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl ${
                      selected ? "bg-white/20 text-white" : `${wMeta.accentBg} ${wMeta.accentText}`
                    }`}
                  >
                    <WIcon className="h-3.5 w-3.5" />
                  </span>
                  <span className="truncate text-xs font-semibold">{wallet.name}</span>
                </div>
                <p className="mt-2 text-base font-bold tabular-nums-bn truncate">
                  {showTaka(balance)}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Breakdowns (Compact) */}
      {activeBreakdowns.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-sm font-bold">
              <Layers className="h-4 w-4 text-[var(--primary)]" />
              {t("চলমান টাকা ভাঙানো", "Active Breakdowns")}
            </h2>
            {activeBreakdowns.length > 2 && (
              <button
                type="button"
                onClick={() => setShowAllBreakdowns((v) => !v)}
                className="text-xs font-semibold text-[var(--primary)] cursor-pointer hover:underline"
              >
                {showAllBreakdowns
                  ? t("কম দেখুন", "Show less")
                  : `${t("সব দেখুন", "Show all")} (${toBanglaNumber(activeBreakdowns.length)})`}
              </button>
            )}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {visibleBreakdowns.map((item) => (
              <Card key={item.batch.id} className="hover:border-[var(--primary)]/40 transition-colors">
                <CardContent className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onInspectBreakdown(item)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <p className="text-sm font-bold truncate">{item.batch.title}</p>
                      <p className="text-[11px] text-[var(--muted-foreground)] tabular-nums-bn">
                        {t("ভাঙা", "Total")}: {showTaka(item.batch.initial_amount)} · {t("খরচ", "Spent")}:{" "}
                        {showTaka(item.spentTotal)}
                      </p>
                    </button>
                    <Badge
                      variant={item.remaining < 0 ? "negative" : "positive"}
                      className="shrink-0 tabular-nums-bn"
                    >
                      {t("বাকি", "Left")} {showTaka(item.remaining)}
                    </Badge>
                  </div>

                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--secondary)]">
                    <div
                      className={`h-full rounded-full ${
                        item.remaining < 0 ? "bg-[var(--negative)]" : "bg-[var(--primary)]"
                      }`}
                      style={{ width: `${Math.min(100, item.usedPercent)}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <button
                      type="button"
                      onClick={() => onInspectBreakdown(item)}
                      className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] font-medium cursor-pointer"
                    >
                      {t("বিস্তারিত / এডিট", "Details / Edit")}
                    </button>
                    <button
                      type="button"
                      onClick={() => onAddExpenseToBreakdown(item.batch.id, item.batch.target_wallet_id)}
                      className="inline-flex items-center gap-1 font-bold text-[var(--primary)] cursor-pointer hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t("খরচ যোগ", "Add Expense")}
                    </button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Clean Search + Collapsible Filter Transactions */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("লেনদেন খুঁজুন…", "Search transactions…")}
              className="h-10 pl-9 text-sm"
            />
          </div>
          <Button
            type="button"
            variant={filtersOpen || activeFilterCount > 0 ? "default" : "outline"}
            onClick={() => setFiltersOpen((v) => !v)}
            className="h-10 shrink-0"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>{t("ফিল্টার", "Filter")}</span>
            {activeFilterCount > 0 && (
              <span className="ml-0.5 rounded-full bg-white/25 px-1.5 text-[11px]">
                {toBanglaNumber(activeFilterCount)}
              </span>
            )}
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${filtersOpen ? "rotate-180" : ""}`} />
          </Button>
        </div>

        {filtersOpen && (
          <Card>
            <CardContent className="p-4 space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <span className="font-semibold text-[var(--muted-foreground)]">
                    {t("ধরন", "Type")}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: "all", label: t("সব", "All") },
                        { id: "expense", label: t("খরচ", "Expense") },
                        { id: "income", label: t("আয়", "Income") },
                        { id: "transfer", label: t("ট্রান্সফার", "Transfer") },
                      ] as const
                    ).map((k) => (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => setKindFilter(k.id)}
                        className={`rounded-full border px-2.5 py-1 font-semibold cursor-pointer ${
                          kindFilter === k.id
                            ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                            : "border-[var(--border)] bg-[var(--background)]"
                        }`}
                      >
                        {k.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="font-semibold text-[var(--muted-foreground)]">
                    {t("ক্যাটাগরি", "Category")}
                  </span>
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="h-9 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-2.5 text-xs font-medium"
                  >
                    <option value="all">{t("সব ক্যাটাগরি", "All categories")}</option>
                    {filterCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <span className="font-semibold text-[var(--muted-foreground)]">
                    {t("সময়কাল", "Date Range")}
                  </span>
                  <select
                    value={datePreset}
                    onChange={(e) => setDatePreset(e.target.value as DatePreset)}
                    className="h-9 w-full rounded-xl border border-[var(--input)] bg-[var(--background)] px-2.5 text-xs font-medium"
                  >
                    <option value="all">{t("সব তারিখ", "All time")}</option>
                    <option value="today">{t("আজ", "Today")}</option>
                    <option value="week">{t("গত ৭ দিন", "Last 7 days")}</option>
                    <option value="month">{t("এই মাস", "This month")}</option>
                    <option value="prev_month">{t("গত মাস", "Last month")}</option>
                    <option value="custom">{t("কাস্টম তারিখ", "Custom range")}</option>
                  </select>
                </div>
              </div>

              {datePreset === "custom" && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Input
                    type="date"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                    className="h-9 text-xs"
                  />
                  <Input
                    type="date"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
              )}

              {activeFilterCount > 0 && (
                <div className="flex justify-end">
                  <Button type="button" size="sm" variant="ghost" onClick={clearFilters} className="h-8 text-xs">
                    <X className="h-3.5 w-3.5" />
                    {t("ফিল্টার রিসেট", "Clear filters")}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Empty State or Clean Grouped Rows */}
        {!hasAnyData ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-14 px-6 text-center space-y-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-3xl bg-[var(--secondary)] text-[var(--primary)]">
                <Wallet className="h-7 w-7" />
              </div>
              <div className="space-y-1 max-w-sm">
                <h2 className="text-lg font-bold">
                  {t("পকেটের হিসাব শুরু করুন", "Start tracking your pocket")}
                </h2>
                <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
                  {t(
                    "হাতে কত টাকা আছে লিখুন অথবা নমুনা হিসাব লোড করে এক নজরে সব ফিচার দেখে নিন।",
                    "Enter your balance or load sample data to explore quickly."
                  )}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2.5">
                <Button type="button" onClick={onOpenQuickBalance}>
                  <Wallet className="h-4 w-4" />
                  {t("বর্তমান টাকা লিখুন", "Set Current Balance")}
                </Button>
                <Button type="button" variant="secondary" onClick={() => void onLoadSamplePersonal()}>
                  <Sparkles className="h-4 w-4" />
                  {t("নমুনা হিসাব দেখুন", "Load Sample")}
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : groupedTxs.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center space-y-2">
              <p className="text-sm font-medium text-[var(--muted-foreground)]">
                {t("কোনো লেনদেন পাওয়া যায়নি।", "No matching transactions.")}
              </p>
              {activeFilterCount > 0 && (
                <Button type="button" size="sm" variant="outline" onClick={clearFilters}>
                  {t("ফিল্টার সরান", "Clear filters")}
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {groupedTxs.map((group) => (
              <div key={group.date} className="space-y-1.5">
                <div className="flex items-center justify-between px-1 text-xs font-semibold text-[var(--muted-foreground)]">
                  <span>{formatBanglaDate(group.date, "long")}</span>
                  {group.totalSpent > 0 && (
                    <span className="tabular-nums-bn text-[var(--negative)]">
                      -{showTaka(group.totalSpent)}
                    </span>
                  )}
                </div>

                <Card className="overflow-hidden">
                  <div className="divide-y divide-[var(--border)]/55">
                    {group.items.map((tx) => {
                      const cat = getPersonalCategoryMeta(tx.category, customCategories);
                      const CatIcon = cat.icon;
                      const walletName = walletMap.get(tx.wallet_id)?.name ?? "ওয়ালেট";
                      const toWalletName = tx.to_wallet_id
                        ? (walletMap.get(tx.to_wallet_id)?.name ?? "")
                        : "";
                      const batchName = tx.breakdown_id
                        ? breakdownMap.get(tx.breakdown_id)?.title
                        : null;

                      return (
                        <div
                          key={tx.id}
                          className="group flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--secondary)]/30 transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <span
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${cat.badgeBg} ${cat.badgeText}`}
                            >
                              {tx.kind === "income" ? (
                                <ArrowDownLeft className="h-4 w-4 text-emerald-700" />
                              ) : tx.kind === "transfer" ? (
                                <ArrowLeftRight className="h-4 w-4 text-sky-700" />
                              ) : (
                                <CatIcon className="h-4 w-4" />
                              )}
                            </span>

                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold truncate">
                                {tx.title}
                              </p>
                              <p className="text-[11px] text-[var(--muted-foreground)] truncate">
                                {tx.kind === "transfer" && toWalletName
                                  ? `${walletName} → ${toWalletName}`
                                  : `${walletName} · ${cat.label}`}
                                {batchName ? ` · ${batchName}` : ""}
                                {tx.fee_amount > 0 ? ` · চার্জ ${showTaka(tx.fee_amount)}` : ""}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <div className="text-right">
                              <p
                                className={`text-sm font-bold tabular-nums-bn ${
                                  tx.kind === "income"
                                    ? "text-[var(--positive)]"
                                    : tx.kind === "transfer"
                                      ? "text-[var(--primary)]"
                                      : "text-[var(--foreground)]"
                                }`}
                              >
                                {tx.kind === "income" ? (
                                  showTaka(tx.amount, { showPlus: true })
                                ) : tx.kind === "expense" ? (
                                  `-${showTaka(tx.amount + tx.fee_amount)}`
                                ) : (
                                  showTaka(tx.amount)
                                )}
                              </p>
                            </div>

                            {tx.receipt_id && (
                              <button
                                type="button"
                                aria-label="রসিদ দেখুন"
                                onClick={() => void openReceiptPreview(tx)}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--primary)] hover:bg-[var(--secondary)] cursor-pointer"
                              >
                                <ImageIcon className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label="কপি করুন"
                              onClick={() => onDuplicateTx(tx)}
                              className="hidden sm:inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--muted-foreground)] hover:bg-[var(--secondary)] cursor-pointer"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="সম্পাদনা"
                              onClick={() => onEditTx(tx)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--muted-foreground)] hover:bg-[var(--secondary)] cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="মুছুন"
                              onClick={() => setDeletingTx(tx)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--muted-foreground)] hover:bg-[var(--negative-bg)] hover:text-[var(--negative)] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              </div>
            ))}
          </div>
        )}
      </section>

      <ResponsiveSheet
        open={Boolean(viewingReceipt)}
        onOpenChange={(o) => !o && setViewingReceipt(null)}
        title={viewingReceipt?.title ?? "রসিদ"}
        maxWidthClass="sm:max-w-lg"
      >
        {viewingReceipt?.src ? (
          <img
            src={viewingReceipt.src}
            alt="রসিদের ছবি"
            className="w-full rounded-2xl border border-[var(--border)] object-contain max-h-[65vh]"
          />
        ) : (
          <p className="py-10 text-center text-sm text-[var(--muted-foreground)]">
            রসিদ লোড হচ্ছে…
          </p>
        )}
      </ResponsiveSheet>

      <ConfirmDialog
        open={Boolean(deletingTx)}
        onOpenChange={(o) => !o && setDeletingTx(null)}
        title="লেনদেনটি মুছে ফেলবেন?"
        description={`“${deletingTx?.title ?? ""}” মুছে ফেলা হবে (মুছলে ৫ সেকেন্ডের মধ্যে ফিরিয়ে আনতে পারবেন)।`}
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
