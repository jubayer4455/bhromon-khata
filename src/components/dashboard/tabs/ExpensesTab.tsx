import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Image as ImageIcon,
  Pencil,
  Plus,
  Receipt,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EXPENSE_CATEGORIES, getCategoryMeta } from "@/lib/categories";
import { formatBanglaDate, formatTaka, toBanglaNumber } from "@/lib/format";
import { getReceiptImage } from "@/lib/indexed-db";
import type { ExpenseCategory, TripExpense, TripExpenseShare, TripFriend } from "@/types/database";

interface ExpensesTabProps {
  expenses: TripExpense[];
  shares: TripExpenseShare[];
  friends: TripFriend[];
  onAddExpense: () => void;
  onEditExpense: (expense: TripExpense) => void;
  onDuplicateExpense?: (expense: TripExpense) => void;
  onDeleteExpense: (expenseId: string) => Promise<void>;
}

export function ExpensesTab({
  expenses,
  shares,
  friends,
  onAddExpense,
  onEditExpense,
  onDuplicateExpense,
  onDeleteExpense,
}: ExpensesTabProps) {
  const [selectedCategory, setSelectedCategory] = useState<"all" | ExpenseCategory>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [payerFilter, setPayerFilter] = useState<string>("all");
  const [expandedExpenseId, setExpandedExpenseId] = useState<string | null>(null);
  const [deletingExpense, setDeletingExpense] = useState<TripExpense | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [viewingReceipt, setViewingReceipt] = useState<{ title: string; src: string | null } | null>(
    null
  );

  const openReceiptPreview = async (exp: TripExpense) => {
    if (!exp.receipt_id) return;
    setViewingReceipt({ title: exp.title, src: null });
    const img = await getReceiptImage(exp.receipt_id);
    setViewingReceipt({ title: exp.title, src: img });
  };

  const friendMap = useMemo(() => new Map(friends.map((f) => [f.id, f.name])), [friends]);

  const sharesByExpense = useMemo(() => {
    const map = new Map<string, TripExpenseShare[]>();
    for (const s of shares) {
      const list = map.get(s.expense_id) ?? [];
      list.push(s);
      map.set(s.expense_id, list);
    }
    return map;
  }, [shares]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return expenses.filter((e) => {
      if (selectedCategory !== "all" && e.category !== selectedCategory) return false;
      if (payerFilter !== "all" && e.paid_by !== payerFilter) return false;
      if (q) {
        const hay = `${e.title} ${e.place ?? ""} ${e.note ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [expenses, selectedCategory, payerFilter, searchQuery]);

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, { date: string; total: number; items: TripExpense[] }>();
    for (const exp of filtered) {
      const existing = groups.get(exp.spent_on);
      if (existing) {
        existing.items.push(exp);
        existing.total += Number(exp.amount);
      } else {
        groups.set(exp.spent_on, {
          date: exp.spent_on,
          total: Number(exp.amount),
          items: [exp],
        });
      }
    }
    return Array.from(groups.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [filtered]);

  const hasActiveFilters =
    selectedCategory !== "all" || payerFilter !== "all" || searchQuery.trim() !== "";

  const resetFilters = () => {
    setSelectedCategory("all");
    setPayerFilter("all");
    setSearchQuery("");
  };

  const handleConfirmDelete = async () => {
    if (!deletingExpense) return;
    setDeleting(true);
    try {
      await onDeleteExpense(deletingExpense.id);
      setDeletingExpense(null);
    } finally {
      setDeleting(false);
    }
  };

  if (expenses.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-14 px-6 text-center space-y-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-3xl bg-[var(--secondary)] text-[var(--primary)]">
            <Receipt className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <p className="text-lg font-bold">এখনো কোনো খরচ লেখা হয়নি</p>
            <p className="text-sm text-[var(--muted-foreground)]">
              ভ্রমণের প্রথম খরচটি লিখে হিসাব শুরু করুন।
            </p>
          </div>
          <Button type="button" onClick={onAddExpense}>
            <Plus className="h-4 w-4" />
            প্রথম খরচ যোগ করুন
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Search + Payer filter */}
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
          <Input
            placeholder="খরচের নাম, স্থান বা নোট খুঁজুন…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-10 pl-9 pr-9 text-sm"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="সার্চ মুছুন"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[var(--muted-foreground)] hover:bg-[var(--secondary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="w-full sm:w-52 shrink-0">
          <Select value={payerFilter} onValueChange={setPayerFilter}>
            <SelectTrigger className="h-10 text-xs font-semibold">
              <SelectValue placeholder="পরিশোধকারী" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">সব পরিশোধকারী</SelectItem>
              <SelectItem value="fund">ট্রিপ ফান্ড থেকে</SelectItem>
              {friends.map((f) => (
                <SelectItem key={f.id} value={f.id}>
                  {f.name} দিয়েছে
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Category filter */}
      <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
        <button
          type="button"
          onClick={() => setSelectedCategory("all")}
          className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
            selectedCategory === "all"
              ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
              : "border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--secondary)]"
          }`}
        >
          সব ({toBanglaNumber(expenses.length)})
        </button>
        {EXPENSE_CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const count = expenses.filter((e) => e.category === cat.id).length;
          if (count === 0) return null;
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                active
                  ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                  : "border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--secondary)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {cat.label} ({toBanglaNumber(count)})
            </button>
          );
        })}
      </div>

      {groupedByDate.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center space-y-3">
            <p className="text-sm font-medium text-[var(--muted-foreground)]">
              এই ফিল্টার বা সার্চ অনুযায়ী কোনো খরচ পাওয়া যায়নি।
            </p>
            {hasActiveFilters && (
              <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                ফিল্টার রিসেট করুন
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {groupedByDate.map((group) => (
            <Card key={group.date} className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-[var(--border)]/70 bg-[var(--secondary)]/55 px-4 py-2.5 sm:px-5">
                <span className="text-xs font-bold text-[var(--foreground)]">
                  {formatBanglaDate(group.date, "long")}
                </span>
                <span className="text-xs font-semibold text-[var(--muted-foreground)] tabular-nums-bn">
                  মোট {formatTaka(group.total)}
                </span>
              </div>
              <div className="divide-y divide-[var(--border)]/60">
                {group.items.map((exp) => {
                  const cat = getCategoryMeta(exp.category);
                  const Icon = cat.icon;
                  const payerLabel =
                    exp.paid_by === "fund"
                      ? "ট্রিপ ফান্ড থেকে"
                      : `${friendMap.get(exp.paid_by) ?? "অজানা"} দিয়েছে`;
                  const expShares = sharesByExpense.get(exp.id) ?? [];
                  const splitLabel =
                    exp.split_type === "custom"
                      ? `নিজের মতো (${toBanglaNumber(expShares.length)} জন)`
                      : exp.split_type === "percentage"
                        ? `শতাংশে ভাগ (${toBanglaNumber(expShares.length)} জন)`
                        : exp.split_type === "ratio"
                          ? `অনুপাতে ভাগ (${toBanglaNumber(expShares.length)} জন)`
                          : `${toBanglaNumber(expShares.length)} জনে ভাগ`;
                  const isExpanded = expandedExpenseId === exp.id;

                  return (
                    <div key={exp.id} className="p-4 sm:px-5 space-y-2.5">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${cat.badgeBg} ${cat.badgeText}`}
                          >
                            <Icon className="h-5 w-5" />
                          </div>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-semibold text-[var(--foreground)] break-words">
                                {exp.title}
                              </p>
                              <Badge variant="outline" className="text-[11px] px-2 py-0.5">
                                {cat.label}
                              </Badge>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--muted-foreground)]">
                              {exp.place && <span>📍 {exp.place}</span>}
                              <span>· {payerLabel}</span>
                              {expShares.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedExpenseId(isExpanded ? null : exp.id)
                                  }
                                  className="inline-flex items-center gap-0.5 font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                                >
                                  · {splitLabel}
                                  {isExpanded ? (
                                    <ChevronUp className="h-3.5 w-3.5" />
                                  ) : (
                                    <ChevronDown className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              )}
                            </div>
                            {exp.note && (
                              <p className="text-xs text-[var(--muted-foreground)]/90 italic">
                                “{exp.note}”
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              {exp.foreign_amount && exp.foreign_currency && (
                                <Badge variant="outline" className="text-[11px] px-2 py-0.5 tabular-nums-bn">
                                  {toBanglaNumber(exp.foreign_amount)} {exp.foreign_currency}
                                </Badge>
                              )}
                              {exp.receipt_id && (
                                <button
                                  type="button"
                                  onClick={() => void openReceiptPreview(exp)}
                                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--secondary)]/75 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--primary)] hover:bg-[var(--secondary)] cursor-pointer"
                                >
                                  <ImageIcon className="h-3 w-3" />
                                  রসিদ দেখুন
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-3 sm:justify-end shrink-0">
                          <span className="text-base font-bold text-[var(--foreground)] tabular-nums-bn">
                            {formatTaka(exp.amount)}
                          </span>
                          <div className="flex items-center gap-1">
                            {onDuplicateExpense && (
                              <button
                                type="button"
                                title="একই খরচ আবার যোগ করুন"
                                aria-label={`${exp.title} আবার যোগ`}
                                onClick={() => onDuplicateExpense(exp)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--secondary)] hover:text-[var(--foreground)] cursor-pointer"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`${exp.title} সম্পাদনা`}
                              onClick={() => onEditExpense(exp)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--secondary)] hover:text-[var(--foreground)] cursor-pointer"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`${exp.title} মুছুন`}
                              onClick={() => setDeletingExpense(exp)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--negative-bg)] hover:text-[var(--negative)] cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {isExpanded && expShares.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 rounded-2xl bg-[var(--secondary)]/55 px-3 py-2.5 text-xs">
                          <span className="font-semibold text-[var(--muted-foreground)] mr-1">
                            ভাগের হিসাব:
                          </span>
                          {expShares.map((sh) => (
                            <span
                              key={sh.id}
                              className="rounded-full bg-[var(--card)] border border-[var(--border)] px-2.5 py-0.5 font-medium tabular-nums-bn"
                            >
                              {friendMap.get(sh.friend_id) ?? "অজানা"}:{" "}
                              {formatTaka(sh.share_amount, { whole: false })}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingExpense)}
        onOpenChange={(open) => !open && setDeletingExpense(null)}
        title="খরচ মুছে ফেলবেন?"
        description={
          deletingExpense
            ? `“${deletingExpense.title}” খরচটি (${formatTaka(deletingExpense.amount)}) মুছে ফেলবেন?`
            : ""
        }
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />

      <ResponsiveSheet
        open={Boolean(viewingReceipt)}
        onOpenChange={(open) => !open && setViewingReceipt(null)}
        title={viewingReceipt ? `রসিদ — ${viewingReceipt.title}` : "রসিদ"}
        description="এই খরচের সাথে সংরক্ষিত বিলের ছবি।"
      >
        {viewingReceipt?.src ? (
          <div className="space-y-3 text-center">
            <img
              src={viewingReceipt.src}
              alt={viewingReceipt.title}
              className="mx-auto max-h-[65vh] w-auto rounded-2xl border border-[var(--border)] object-contain"
            />
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-[var(--muted-foreground)]">
            রসিদের ছবিটি এই ডিভাইসে পাওয়া যায়নি।
          </p>
        )}
      </ResponsiveSheet>
    </div>
  );
}
