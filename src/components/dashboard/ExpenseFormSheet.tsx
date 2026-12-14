import { useEffect, useMemo, useState, type FormEvent, type KeyboardEvent } from "react";
import { AlertCircle, Loader2, Sparkles, Users, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, Label, Textarea } from "@/components/ui/input";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { calculateEqualShares } from "@/lib/balances";
import { EXPENSE_CATEGORIES } from "@/lib/categories";
import {
  formatTaka,
  parseNonNegativeAmount,
  parsePositiveAmount,
  todayIsoDate,
  toBanglaNumber,
} from "@/lib/format";
import { parseQuickExpenseText } from "@/lib/quick-parse";
import { validateExpenseInput } from "@/lib/validation";
import type {
  ExpenseCategory,
  SplitType,
  TripExpense,
  TripExpenseShare,
  TripFriend,
} from "@/types/database";

interface ExpenseFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  friends: TripFriend[];
  editingExpense?: TripExpense | null;
  editingShares?: TripExpenseShare[];
  onOpenAddFriend: () => void;
  onSave: (input: {
    expenseId?: string;
    title: string;
    place: string | null;
    category: ExpenseCategory;
    amount: number;
    paid_by: string;
    split_type: SplitType;
    spent_on: string;
    note: string | null;
    shares: Array<{ friend_id: string; share_amount: number }>;
  }) => Promise<void>;
}

const QUICK_ADD_AMOUNTS = [100, 500, 1000, 2000];

export function ExpenseFormSheet({
  open,
  onOpenChange,
  friends,
  editingExpense,
  editingShares = [],
  onOpenAddFriend,
  onSave,
}: ExpenseFormSheetProps) {
  const [quickInput, setQuickInput] = useState("");
  const [title, setTitle] = useState("");
  const [place, setPlace] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("food");
  const [amountInput, setAmountInput] = useState("");
  const [paidBy, setPaidBy] = useState("fund");
  const [spentOn, setSpentOn] = useState(todayIsoDate());
  const [splitType, setSplitType] = useState<SplitType>("equal");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setQuickInput("");
    if (editingExpense) {
      setTitle(editingExpense.title);
      setPlace(editingExpense.place ?? "");
      setCategory(editingExpense.category);
      setAmountInput(String(editingExpense.amount));
      setPaidBy(editingExpense.paid_by);
      setSpentOn(editingExpense.spent_on);
      setSplitType(editingExpense.split_type);
      setNote(editingExpense.note ?? "");

      const expShares = editingShares.filter((s) => s.expense_id === editingExpense.id);
      const checkedIds = expShares.map((s) => s.friend_id);
      setSelectedIds(checkedIds.length > 0 ? checkedIds : friends.map((f) => f.id));

      const map: Record<string, string> = {};
      for (const f of friends) {
        const match = expShares.find((s) => s.friend_id === f.id);
        map[f.id] = match ? String(match.share_amount) : "0";
      }
      setCustomAmounts(map);
    } else {
      setTitle("");
      setPlace("");
      setCategory("food");
      setAmountInput("");
      setPaidBy("fund");
      setSpentOn(todayIsoDate());
      setSplitType("equal");
      setSelectedIds(friends.map((f) => f.id));
      const map: Record<string, string> = {};
      for (const f of friends) map[f.id] = "";
      setCustomAmounts(map);
      setNote("");
    }
  }, [open, editingExpense, editingShares, friends]);

  const parsedAmount = useMemo(() => parsePositiveAmount(amountInput) ?? 0, [amountInput]);

  const computedShares = useMemo(() => {
    if (friends.length === 0 || parsedAmount <= 0) return [];
    if (splitType === "equal") {
      return calculateEqualShares(
        parsedAmount,
        friends.map((f) => f.id)
      );
    }
    if (splitType === "selected") {
      return calculateEqualShares(parsedAmount, selectedIds);
    }
    return friends
      .map((f) => {
        const val = parseNonNegativeAmount(customAmounts[f.id] ?? "");
        return {
          friend_id: f.id,
          share_amount: val ?? 0,
        };
      })
      .filter((s) => s.share_amount > 0);
  }, [friends, parsedAmount, splitType, selectedIds, customAmounts]);

  const customSum = useMemo(() => {
    return friends.reduce((acc, f) => {
      const v = parseNonNegativeAmount(customAmounts[f.id] ?? "");
      return acc + (v ?? 0);
    }, 0);
  }, [friends, customAmounts]);

  const customRemaining = Math.round((parsedAmount - customSum) * 100) / 100;

  const toggleFriendSelection = (friendId: string) => {
    setSelectedIds((prev) =>
      prev.includes(friendId) ? prev.filter((id) => id !== friendId) : [...prev, friendId]
    );
  };

  const handleApplyQuickParse = () => {
    if (!quickInput.trim()) return;
    const parsed = parseQuickExpenseText(quickInput, friends);
    if (parsed.title) setTitle(parsed.title);
    if (parsed.amount !== undefined) setAmountInput(String(parsed.amount));
    if (parsed.category) setCategory(parsed.category);
    if (parsed.paidBy) setPaidBy(parsed.paidBy);
    setQuickInput("");
  };

  const handleQuickInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleApplyQuickParse();
    }
  };

  const handleAddQuickAmount = (delta: number) => {
    const current = parsePositiveAmount(amountInput) ?? 0;
    setAmountInput(String(Math.round((current + delta) * 100) / 100));
  };

  const handleDistributeRemaining = () => {
    if (parsedAmount <= 0 || friends.length === 0) return;

    // Distribute remaining positive amount among friends without an amount yet (or all friends if everyone has one)
    const emptyFriendIds = friends
      .filter((f) => {
        const raw = (customAmounts[f.id] ?? "").trim();
        return raw === "" || (parseNonNegativeAmount(raw) ?? 0) === 0;
      })
      .map((f) => f.id);

    const targets = emptyFriendIds.length > 0 && customRemaining > 0
      ? emptyFriendIds
      : friends.map((f) => f.id);

    const amountToSplit = emptyFriendIds.length > 0 && customRemaining > 0
      ? customRemaining
      : parsedAmount;

    if (amountToSplit <= 0) return;
    const parts = calculateEqualShares(amountToSplit, targets);
    const nextMap = { ...customAmounts };

    if (targets.length === friends.length && emptyFriendIds.length === 0) {
      for (const p of parts) {
        nextMap[p.friend_id] = String(p.share_amount);
      }
    } else {
      for (const p of parts) {
        nextMap[p.friend_id] = String(p.share_amount);
      }
    }
    setCustomAmounts(nextMap);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (friends.length === 0) {
      setError("খরচ ভাগ করার জন্য আগে অন্তত একজন বন্ধু যোগ করুন।");
      return;
    }

    if (splitType === "custom") {
      for (const f of friends) {
        const raw = customAmounts[f.id] ?? "";
        if (raw.trim() !== "" && parseNonNegativeAmount(raw) === null) {
          setError(`${f.name}-এর ভাগের পরিমাণ সঠিক নয়।`);
          return;
        }
      }
    }

    const validationError = validateExpenseInput({
      title,
      place,
      category,
      amount: amountInput,
      paid_by: paidBy,
      split_type: splitType,
      spent_on: spentOn,
      note,
      shares: computedShares,
    });

    if (validationError) {
      setError(validationError);
      return;
    }

    const amount = parsePositiveAmount(amountInput)!;

    setSubmitting(true);
    try {
      await onSave({
        expenseId: editingExpense?.id,
        title: title.trim(),
        place: place.trim() || null,
        category,
        amount,
        paid_by: paidBy,
        split_type: splitType,
        spent_on: spentOn,
        note: note.trim() || null,
        shares: computedShares,
      });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "খরচ সংরক্ষণ করা যায়নি।");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={editingExpense ? "খরচ সম্পাদনা" : "খরচ যোগ"}
      description="ভ্রমণের খরচ কোথায় হয়েছে এবং কাদের মধ্যে ভাগ হবে তা লিখুন।"
      maxWidthClass="sm:max-w-xl"
    >
      {friends.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)]/60 p-6 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--card)] text-[var(--primary)]">
            <Users className="h-6 w-6" />
          </div>
          <p className="font-semibold">খরচ যোগ করতে আগে বন্ধু যোগ করুন</p>
          <p className="text-sm text-[var(--muted-foreground)]">
            কার কার মধ্যে খরচ ভাগ হবে তা নির্বাচন করতে ভ্রমণে অন্তত ১ জন বন্ধু থাকতে হবে।
          </p>
          <Button
            type="button"
            onClick={() => {
              onOpenChange(false);
              onOpenAddFriend();
            }}
          >
            বন্ধু যোগ করুন
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-[var(--negative-bg)] px-3.5 py-2.5 text-sm text-[var(--negative)]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {!editingExpense && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--accent)]/45 p-3 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--foreground)]">
                <Sparkles className="h-3.5 w-3.5 text-[var(--primary)]" />
                <span>এক লাইনে দ্রুত লিখুন (ঐচ্ছিক)</span>
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder="যেমন: দুপুরের খাবার ২৪০০ রাহিম"
                  value={quickInput}
                  onChange={(e) => setQuickInput(e.target.value)}
                  onKeyDown={handleQuickInputKeyDown}
                  className="h-9 text-xs bg-[var(--card)]"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="h-9 shrink-0"
                  onClick={handleApplyQuickParse}
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  বসান
                </Button>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="expense-title">খরচের বিবরণ *</Label>
            <Input
              id="expense-title"
              placeholder="যেমন: দুপুরের খাবার"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={140}
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="expense-place">কোথায় (স্থান)</Label>
              <Input
                id="expense-place"
                placeholder="যেমন: সী-পার্ল রেস্টুরেন্ট"
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                maxLength={140}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="expense-amount">টাকার পরিমাণ (৳) *</Label>
              <Input
                id="expense-amount"
                inputMode="decimal"
                placeholder="যেমন: ১,২৫০"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                required
              />
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {QUICK_ADD_AMOUNTS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => handleAddQuickAmount(val)}
                    className="rounded-lg border border-[var(--border)] bg-[var(--secondary)]/65 px-2 py-0.5 text-[11px] font-semibold hover:bg-[var(--secondary)] cursor-pointer tabular-nums-bn"
                  >
                    +{formatTaka(val)}
                  </button>
                ))}
                {amountInput && (
                  <button
                    type="button"
                    onClick={() => setAmountInput("")}
                    className="rounded-lg px-2 py-0.5 text-[11px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                  >
                    মুছুন
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>খরচের ধরন</Label>
            <div className="grid grid-cols-3 gap-2">
              {EXPENSE_CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm"
                        : "border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--secondary)]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="expense-paid-by">কে টাকা দিয়েছে</Label>
              <Select value={paidBy} onValueChange={setPaidBy}>
                <SelectTrigger id="expense-paid-by">
                  <SelectValue placeholder="নির্বাচন করুন" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fund">ট্রিপ ফান্ড থেকে</SelectItem>
                  {friends.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.name} (নিজের পকেট)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="expense-date">তারিখ</Label>
              <Input
                id="expense-date"
                type="date"
                value={spentOn}
                onChange={(e) => setSpentOn(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--background)]/70 p-3.5">
            <Label>কাদের মধ্যে ভাগ হবে</Label>
            <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[var(--secondary)] p-1">
              {(
                [
                  { id: "equal", label: "সবাই সমান" },
                  { id: "selected", label: "নির্বাচিতরা" },
                  { id: "custom", label: "নিজের মতো" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSplitType(opt.id)}
                  className={`rounded-xl py-2 text-xs font-semibold transition-all cursor-pointer ${
                    splitType === opt.id
                      ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                      : "text-[var(--muted-foreground)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {splitType === "equal" && (
              <p className="text-xs text-[var(--muted-foreground)] pt-1">
                সকল {toBanglaNumber(friends.length)} জন বন্ধুর মধ্যে সমান ভাগ হবে
                {parsedAmount > 0 && friends.length > 0
                  ? ` (জনপ্রতি প্রায় ${formatTaka(Math.round(parsedAmount / friends.length))})`
                  : ""}
                ।
              </p>
            )}

            {splitType === "selected" && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--muted-foreground)]">
                    নির্বাচিত: {toBanglaNumber(selectedIds.length)} জন
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedIds(friends.map((f) => f.id))}
                      className="font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                    >
                      সবাই
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedIds([])}
                      className="font-semibold text-[var(--muted-foreground)] hover:underline cursor-pointer"
                    >
                      কেউ না
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {friends.map((f) => {
                    const checked = selectedIds.includes(f.id);
                    return (
                      <label
                        key={f.id}
                        className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm cursor-pointer"
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => toggleFriendSelection(f.id)}
                        />
                        <span className="truncate font-medium">{f.name}</span>
                      </label>
                    );
                  })}
                </div>
                {parsedAmount > 0 && selectedIds.length > 0 && (
                  <p className="text-xs text-[var(--muted-foreground)]">
                    নির্বাচিত {toBanglaNumber(selectedIds.length)} জনে জনপ্রতি প্রায়{" "}
                    {formatTaka(Math.round(parsedAmount / selectedIds.length))}
                  </p>
                )}
              </div>
            )}

            {splitType === "custom" && (
              <div className="space-y-2.5 pt-1">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleDistributeRemaining}
                    disabled={parsedAmount <= 0}
                    className="rounded-xl bg-[var(--secondary)] px-3 py-1 text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--accent)] disabled:opacity-40 cursor-pointer"
                  >
                    বাকিটা সমান ভাগ করুন
                  </button>
                </div>
                <div className="space-y-2">
                  {friends.map((f) => (
                    <div key={f.id} className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium truncate">{f.name}</span>
                      <Input
                        inputMode="decimal"
                        placeholder="০"
                        aria-label={`${f.name}-এর ভাগ`}
                        className="h-9 w-32 text-right tabular-nums-bn"
                        value={customAmounts[f.id] ?? ""}
                        onChange={(e) =>
                          setCustomAmounts((prev) => ({
                            ...prev,
                            [f.id]: e.target.value,
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>
                <div
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold tabular-nums-bn ${
                    Math.abs(customRemaining) < 0.01 && parsedAmount > 0
                      ? "bg-[var(--positive-bg)] text-[var(--positive)]"
                      : "bg-[var(--negative-bg)] text-[var(--negative)]"
                  }`}
                >
                  <span>
                    {Math.abs(customRemaining) < 0.01 && parsedAmount > 0
                      ? "ভাগের যোগফল মিলেছে ✓"
                      : customRemaining > 0
                        ? "আরও ভাগ করতে বাকি আছে"
                        : "মোট খরচের চেয়ে বেশি হয়েছে"}
                  </span>
                  <span>
                    {customRemaining === 0
                      ? formatTaka(0)
                      : formatTaka(Math.abs(customRemaining), { whole: false })}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="expense-note">নোট (ঐচ্ছিক)</Label>
            <Textarea
              id="expense-note"
              placeholder="অতিরিক্ত কোনো তথ্য থাকলে লিখুন…"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              বাতিল
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingExpense ? "আপডেট করুন" : "খরচ সেভ করুন"}
            </Button>
          </div>
        </form>
      )}
    </ResponsiveSheet>
  );
}
