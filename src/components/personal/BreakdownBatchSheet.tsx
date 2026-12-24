import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input, Label } from "@/components/ui/input";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/contexts/ToastContext";
import { dataService } from "@/lib/data-service";
import {
  formatBanglaDate,
  formatTaka,
  parseNonNegativeAmount,
  parsePositiveAmount,
  todayIsoDate,
  toBanglaNumber,
} from "@/lib/format";
import { getPersonalCategoryMeta } from "@/lib/personal-categories";
import { calculateCashoutFee, type BreakdownBatchSummary } from "@/lib/personal-ledger";
import { validateBreakdownBatchInput } from "@/lib/validation";
import type { PersonalWallet } from "@/types/database";

const BATCH_PRESETS = [
  { label: "বিকাশ → ক্যাশ ১০,০০০", title: "বিকাশ থেকে ১০,০০০ ক্যাশ-আউট", amount: "10000", withTransfer: true },
  { label: "বিকাশ → ক্যাশ ৫,০০০", title: "বিকাশ থেকে ৫,০০০ ক্যাশ-আউট", amount: "5000", withTransfer: true },
  { label: "৫,০০০ নোট ভাঙা", title: "৫,০০০ টাকার বান্ডিল ভাঙা", amount: "5000", withTransfer: false },
  { label: "১,০০০ নোট ভাঙা", title: "১,০০০ টাকার নোট ভাঙলাম", amount: "1000", withTransfer: false },
] as const;

interface BreakdownBatchSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  wallets: PersonalWallet[];
  inspectingSummary: BreakdownBatchSummary | null;
  onChanged: () => Promise<void>;
  onAddExpenseToBatch: (batchId: string, defaultWalletId: string) => void;
}

export function BreakdownBatchSheet({
  open,
  onOpenChange,
  wallets,
  inspectingSummary,
  onChanged,
  onAddExpenseToBatch,
}: BreakdownBatchSheetProps) {
  const { showToast } = useToast();

  const cashDefault = wallets.find((w) => w.type === "cash")?.id ?? wallets[0]?.id ?? "";
  const bkashDefault =
    wallets.find((w) => w.type === "bkash" && w.id !== cashDefault)?.id ??
    wallets.find((w) => w.id !== cashDefault)?.id ??
    "";

  const [mode, setMode] = useState<"cashout" | "note">("cashout");
  const [title, setTitle] = useState("");
  const [sourceWalletId, setSourceWalletId] = useState(bkashDefault);
  const [targetWalletId, setTargetWalletId] = useState(cashDefault);
  const [initialAmount, setInitialAmount] = useState("");
  const [feeAmount, setFeeAmount] = useState("");
  const [createdOn, setCreatedOn] = useState(todayIsoDate());
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [editingMode, setEditingMode] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!open) {
      setEditingMode(false);
      return;
    }
    if (inspectingSummary) return;
    setEditingMode(false);
    setError(null);
    setMode(bkashDefault ? "cashout" : "note");
    setTitle("");
    setSourceWalletId(bkashDefault);
    setTargetWalletId(cashDefault);
    setInitialAmount("");
    setFeeAmount("");
    setCreatedOn(todayIsoDate());
    setNote("");
  }, [open, inspectingSummary, cashDefault, bkashDefault]);

  const startEditingBatch = () => {
    if (!inspectingSummary) return;
    const b = inspectingSummary.batch;
    setError(null);
    setMode(b.source_wallet_id ? "cashout" : "note");
    setTitle(b.title);
    setSourceWalletId(b.source_wallet_id ?? "");
    setTargetWalletId(b.target_wallet_id);
    setInitialAmount(String(b.initial_amount));
    setFeeAmount(b.fee_amount > 0 ? String(b.fee_amount) : "");
    setCreatedOn(b.created_on);
    setNote(b.note ?? "");
    setEditingMode(true);
  };

  const applyStandardFee = () => {
    const parsed = parsePositiveAmount(initialAmount);
    if (parsed) {
      setFeeAmount(String(calculateCashoutFee(parsed, 1.85)));
    }
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const activeSource = mode === "cashout" && sourceWalletId ? sourceWalletId : null;
    const err = validateBreakdownBatchInput({
      title,
      source_wallet_id: activeSource,
      target_wallet_id: targetWalletId,
      initial_amount: initialAmount,
      fee_amount: feeAmount || "0",
    });
    if (err) {
      setError(err);
      return;
    }

    const parsedAmt = parsePositiveAmount(initialAmount)!;
    const parsedFee = feeAmount.trim() ? (parseNonNegativeAmount(feeAmount) ?? 0) : 0;

    setSubmitting(true);
    try {
      if (editingMode && inspectingSummary) {
        await dataService.updateBreakdownBatch(inspectingSummary.batch.id, {
          title: title.trim(),
          source_wallet_id: activeSource,
          target_wallet_id: targetWalletId,
          initial_amount: parsedAmt,
          fee_amount: parsedFee,
          created_on: createdOn || todayIsoDate(),
          note: note.trim() || null,
        });
        await onChanged();
        showToast("ভাঙানো ফান্ড আপডেট হয়েছে ✓");
        setEditingMode(false);
        onOpenChange(false);
      } else {
        await dataService.createBreakdownBatch({
          title: title.trim(),
          source_wallet_id: activeSource,
          target_wallet_id: targetWalletId,
          initial_amount: parsedAmt,
          fee_amount: parsedFee,
          created_on: createdOn || todayIsoDate(),
          note: note.trim() || null,
        });
        await onChanged();
        showToast("নতুন টাকা ভাঙানোর ফান্ড চালু হয়েছে ✓");
        onOpenChange(false);
      }
    } catch (e2) {
      setError(e2 instanceof Error ? e2.message : "সংরক্ষণ করা যায়নি।");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!inspectingSummary) return;
    await dataService.toggleBreakdownBatchStatus(inspectingSummary.batch.id);
    await onChanged();
    showToast(
      inspectingSummary.batch.status === "active"
        ? "ফান্ডটি সম্পন্ন হিসেবে বন্ধ করা হয়েছে ✓"
        : "ফান্ডটি পুনরায় চালু করা হয়েছে ✓"
    );
    onOpenChange(false);
  };

  const handleDelete = async () => {
    if (!inspectingSummary) return;
    setDeleting(true);
    try {
      await dataService.deleteBreakdownBatch(inspectingSummary.batch.id, false);
      await onChanged();
      setConfirmDeleteOpen(false);
      onOpenChange(false);
      showToast("ভাঙানো ফান্ড মুছে ফেলা হয়েছে");
    } finally {
      setDeleting(false);
    }
  };

  if (inspectingSummary && !editingMode) {
    const { batch, sourceWalletName, targetWalletName, spentTotal, remaining, usedPercent, linkedExpenses } =
      inspectingSummary;
    return (
      <>
        <ResponsiveSheet
          open={open}
          onOpenChange={onOpenChange}
          title={batch.title}
          description={`${formatBanglaDate(batch.created_on, "long")} · কোন কাজে কত ভাঙা হয়েছে`}
          maxWidthClass="sm:max-w-xl"
        >
          <div className="space-y-4">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)]/55 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--muted-foreground)]">
                  {sourceWalletName ? (
                    <>
                      <span>{sourceWalletName}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[var(--primary)]" />
                      <span className="text-[var(--foreground)]">{targetWalletName}</span>
                    </>
                  ) : (
                    <span className="text-[var(--foreground)]">{targetWalletName} থেকে ভাঙা</span>
                  )}
                </span>
                <Badge variant={batch.status === "active" ? "positive" : "outline"}>
                  {batch.status === "active" ? "চলমান" : "সম্পন্ন"}
                </Badge>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-[var(--card)] p-2.5">
                  <span className="block text-[11px] text-[var(--muted-foreground)]">মোট ভাঙা</span>
                  <span className="font-bold tabular-nums-bn text-sm">
                    {formatTaka(batch.initial_amount)}
                  </span>
                </div>
                <div className="rounded-xl bg-[var(--card)] p-2.5">
                  <span className="block text-[11px] text-[var(--muted-foreground)]">খরচ হয়েছে</span>
                  <span className="font-bold tabular-nums-bn text-sm text-[var(--negative)]">
                    {formatTaka(spentTotal)}
                  </span>
                </div>
                <div className="rounded-xl bg-[var(--positive-bg)]/60 p-2.5">
                  <span className="block text-[11px] text-[var(--muted-foreground)]">অবশিষ্ট বাকি</span>
                  <span
                    className={`font-bold tabular-nums-bn text-sm ${
                      remaining < 0 ? "text-[var(--negative)]" : "text-[var(--positive)]"
                    }`}
                  >
                    {formatTaka(remaining)}
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--background)]">
                  <div
                    className={`h-full rounded-full transition-all ${
                      remaining < 0 ? "bg-[var(--negative)]" : "bg-[var(--primary)]"
                    }`}
                    style={{ width: `${Math.min(100, usedPercent)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-[var(--muted-foreground)] tabular-nums-bn">
                  <span>{toBanglaNumber(usedPercent)}% ব্যবহৃত</span>
                  {batch.fee_amount > 0 && <span>ক্যাশ-আউট চার্জ: {formatTaka(batch.fee_amount)}</span>}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold">
                এই টাকা থেকে খরচসমূহ ({toBanglaNumber(linkedExpenses.length)})
              </p>
              {batch.status === "active" && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    onOpenChange(false);
                    onAddExpenseToBatch(batch.id, batch.target_wallet_id);
                  }}
                >
                  <Plus className="h-4 w-4" />
                  এখান থেকে খরচ লিখুন
                </Button>
              )}
            </div>

            {linkedExpenses.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--muted-foreground)]">
                এই ভাঙানো টাকা থেকে এখনো কোনো খরচ লেখা হয়নি। “এখান থেকে খরচ লিখুন” চাপুন অথবা নতুন খরচ যোগ করার সময় এই ফান্ডটি সিলেক্ট করুন।
              </p>
            ) : (
              <div className="divide-y divide-[var(--border)]/60 rounded-2xl border border-[var(--border)] bg-[var(--background)]/60">
                {linkedExpenses.map((tx) => {
                  const meta = getPersonalCategoryMeta(tx.category);
                  return (
                    <div key={tx.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{tx.title}</p>
                        <p className="text-[11px] text-[var(--muted-foreground)]">
                          {formatBanglaDate(tx.occurred_on, "short")} · {meta.label}
                          {tx.purpose ? ` · কিসের জন্য: ${tx.purpose}` : ""}
                        </p>
                      </div>
                      <span className="font-bold tabular-nums-bn shrink-0">
                        {formatTaka(tx.amount)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)]/60">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={startEditingBatch}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  এডিট
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="text-[var(--negative)] hover:bg-[var(--negative-bg)]"
                >
                  <Trash2 className="h-4 w-4" />
                  মুছুন
                </Button>
              </div>
              <Button type="button" variant="secondary" size="sm" onClick={() => void handleToggleStatus()}>
                <CheckCircle2 className="h-4 w-4" />
                {batch.status === "active" ? "হিসাব সম্পন্ন / বন্ধ করুন" : "পুনরায় চালু করুন"}
              </Button>
            </div>
          </div>
        </ResponsiveSheet>

        <ConfirmDialog
          open={confirmDeleteOpen}
          onOpenChange={setConfirmDeleteOpen}
          title="ভাঙানো ফান্ডটি মুছে ফেলবেন?"
          description="মূল খরচের ইতিহাস থাকবে, কেবল এই ফান্ডের গ্রুপ ট্র্যাকিং মুছে যাবে।"
          loading={deleting}
          onConfirm={handleDelete}
        />
      </>
    );
  }

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title="টাকা / নোট ভাঙানো শুরু করুন"
      description="বিকাশ থেকে ক্যাশ-আউট বা বড় নোট ভেঙে কিসে কিসে খরচ হলো তা আলাদাভাবে হিসাব রাখুন।"
      maxWidthClass="sm:max-w-xl"
    >
      <form onSubmit={handleCreateSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-[var(--negative-bg)] px-3.5 py-2.5 text-sm text-[var(--negative)]"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <Label>দ্রুত টেমপ্লেট (ঐচ্ছিক)</Label>
          <div className="flex flex-wrap gap-1.5">
            {BATCH_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setTitle(p.title);
                  setInitialAmount(p.amount);
                  setMode(p.withTransfer && bkashDefault ? "cashout" : "note");
                  if (p.withTransfer && bkashDefault) {
                    setFeeAmount(String(calculateCashoutFee(Number(p.amount), 1.85)));
                  } else {
                    setFeeAmount("");
                  }
                }}
                className="rounded-full border border-[var(--border)] bg-[var(--secondary)]/65 px-3 py-1 text-xs font-semibold hover:bg-[var(--secondary)] cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[var(--border)] bg-[var(--secondary)]/60 p-1">
          <button
            type="button"
            onClick={() => setMode("cashout")}
            className={`rounded-xl py-2 text-xs font-bold transition-all cursor-pointer ${
              mode === "cashout"
                ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                : "text-[var(--muted-foreground)]"
            }`}
          >
            বিকাশ/ব্যাংক → ক্যাশ-আউট
          </button>
          <button
            type="button"
            onClick={() => setMode("note")}
            className={`rounded-xl py-2 text-xs font-bold transition-all cursor-pointer ${
              mode === "note"
                ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                : "text-[var(--muted-foreground)]"
            }`}
          >
            হাতের বড় নোট ভাঙলাম
          </button>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="batch-title">শিরোনাম / কিসের জন্য ভাঙলেন *</Label>
          <Input
            id="batch-title"
            placeholder="যেমন: মাসের বাজারের জন্য ৫,০০০ টাকা ভাঙলাম"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={140}
            required
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {mode === "cashout" && (
            <div className="space-y-1.5">
              <Label>কোন ওয়ালেট থেকে তুললেন *</Label>
              <Select value={sourceWalletId} onValueChange={setSourceWalletId}>
                <SelectTrigger>
                  <SelectValue placeholder="উৎস ওয়ালেট" />
                </SelectTrigger>
                <SelectContent>
                  {wallets.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label>{mode === "cashout" ? "কোন ওয়ালেটে ক্যাশ রাখবেন *" : "কোন ওয়ালেট থেকে ভাঙছেন *"}</Label>
            <Select value={targetWalletId} onValueChange={setTargetWalletId}>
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
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="batch-amt">কত টাকা ভাঙলেন (৳) *</Label>
            <Input
              id="batch-amt"
              inputMode="decimal"
              placeholder="৫০০০"
              value={initialAmount}
              onChange={(e) => setInitialAmount(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="batch-fee">ক্যাশ-আউট চার্জ (ঐচ্ছিক)</Label>
              <button
                type="button"
                onClick={applyStandardFee}
                className="text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
              >
                ১.৮৫% বসান
              </button>
            </div>
            <Input
              id="batch-fee"
              inputMode="decimal"
              placeholder="০"
              value={feeAmount}
              onChange={(e) => setFeeAmount(e.target.value)}
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="batch-date">তারিখ</Label>
            <Input
              id="batch-date"
              type="date"
              value={createdOn}
              onChange={(e) => setCreatedOn(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="batch-note">বাড়তি নোট</Label>
            <Input
              id="batch-note"
              placeholder="যেমন: বাসার খরচ ও রিকশা ভাড়া"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={300}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            বাতিল
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Banknote className="h-4 w-4" />}
            ভাঙানো হিসাব শুরু করুন
          </Button>
        </div>
      </form>
    </ResponsiveSheet>
  );
}
