import { useMemo, useState } from "react";
import { Banknote, CheckCircle2, Loader2, Minus, Plus, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { formatTaka, todayIsoDate, toBanglaNumber } from "@/lib/format";
import {
  BD_DENOMINATIONS,
  calculateBdCashTotal,
  type WalletWithBalance,
} from "@/lib/personal-ledger";

interface DenominationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  walletsWithBalance: WalletWithBalance[];
  onReconciled: () => Promise<void>;
}

export function DenominationModal({
  open,
  onOpenChange,
  walletsWithBalance,
  onReconciled,
}: DenominationModalProps) {
  const { showToast } = useToast();
  const cashWalletDefault =
    walletsWithBalance.find((w) => w.wallet.type === "cash")?.wallet.id ??
    walletsWithBalance[0]?.wallet.id ??
    "";

  const [selectedWalletId, setSelectedWalletId] = useState(cashWalletDefault);
  const [counts, setCounts] = useState<Partial<Record<number, number>>>({});
  const [saving, setSaving] = useState(false);

  const effectiveWalletId =
    walletsWithBalance.some((w) => w.wallet.id === selectedWalletId)
      ? selectedWalletId
      : cashWalletDefault;

  const targetWallet = walletsWithBalance.find((w) => w.wallet.id === effectiveWalletId);
  const ledgerBalance = targetWallet?.balance ?? 0;

  const countedTotal = useMemo(() => calculateBdCashTotal(counts), [counts]);
  const diff = Math.round((countedTotal - ledgerBalance) * 100) / 100;

  const setQty = (denom: number, qty: number) => {
    setCounts((prev) => ({
      ...prev,
      [denom]: Math.max(0, Math.min(9999, Math.floor(qty || 0))),
    }));
  };

  const handleReconcile = async () => {
    if (!effectiveWalletId || Math.abs(diff) < 0.01) return;
    setSaving(true);
    try {
      await dataService.reconcileWalletWithCount(
        effectiveWalletId,
        countedTotal,
        ledgerBalance,
        todayIsoDate()
      );
      await onReconciled();
      showToast(`${targetWallet?.wallet.name ?? "ওয়ালেট"}-এর ব্যালেন্স ৳${toBanglaNumber(countedTotal)} এ মিলানো হয়েছে ✓`);
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title="নগদ নোট গণনা ও ব্যালেন্স মেলানো"
      description="মানিব্যাগের আসল নোট গুনে হিসাবের সাথে সাথে মিলিয়ে নিন (৳১,০০০ থেকে ৳১)।"
      maxWidthClass="sm:max-w-xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--secondary)]/55 px-3.5 py-2.5">
          <div className="text-xs">
            <span className="text-[var(--muted-foreground)]">ওয়ালেট বাছাই করুন:</span>
          </div>
          <div className="flex items-center gap-2">
            <Select value={effectiveWalletId} onValueChange={setSelectedWalletId}>
              <SelectTrigger className="h-9 min-w-[170px] text-xs font-semibold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {walletsWithBalance.map(({ wallet, balance }) => (
                  <SelectItem key={wallet.id} value={wallet.id}>
                    {wallet.name} ({formatTaka(balance)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setCounts({})}
              className="h-9 px-2.5"
              title="রিসেট"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-2">
          {BD_DENOMINATIONS.map((denom) => {
            const qty = counts[denom] ?? 0;
            const sub = denom * qty;
            return (
              <div
                key={denom}
                className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--background)]/75 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold tabular-nums-bn">৳{toBanglaNumber(denom)}</p>
                  <p className="text-[11px] text-[var(--muted-foreground)] tabular-nums-bn">
                    = {formatTaka(sub)}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={`${denom} টাকার নোট কমান`}
                    onClick={() => setQty(denom, qty - 1)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--secondary)] cursor-pointer"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    aria-label={`${denom} টাকার নোটের সংখ্যা`}
                    value={qty === 0 ? "" : qty}
                    placeholder="0"
                    onChange={(e) => setQty(denom, Number(e.target.value))}
                    className="h-7 w-11 rounded-lg border border-[var(--input)] bg-[var(--card)] text-center text-xs font-bold tabular-nums-bn outline-none"
                  />
                  <button
                    type="button"
                    aria-label={`${denom} টাকার নোট বাড়ান`}
                    onClick={() => setQty(denom, qty + 1)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--secondary)] cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)]/65 p-4 space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-[var(--muted-foreground)]">হাতে গোনা মোট নগদ:</span>
            <span className="text-lg font-bold text-[var(--primary)] tabular-nums-bn">
              {formatTaka(countedTotal)}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
            <span>অ্যাপের বর্তমান ব্যালেন্স ({targetWallet?.wallet.name}):</span>
            <span className="font-semibold tabular-nums-bn">{formatTaka(ledgerBalance)}</span>
          </div>
          <div className="flex items-center justify-between border-t border-[var(--border)]/60 pt-2 text-xs font-bold">
            <span>পার্থক্য:</span>
            <span
              className={
                Math.abs(diff) < 0.01
                  ? "text-[var(--positive)]"
                  : diff > 0
                    ? "text-[var(--positive)]"
                    : "text-[var(--negative)]"
              }
            >
              {Math.abs(diff) < 0.01
                ? "হুবহু মিলে গেছে ✓"
                : diff > 0
                  ? `+${formatTaka(diff)} বেশি আছে`
                  : `${formatTaka(diff)} কম আছে`}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            বন্ধ করুন
          </Button>
          {Math.abs(diff) >= 0.01 && countedTotal > 0 ? (
            <Button type="button" disabled={saving} onClick={() => void handleReconcile()}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Banknote className="h-4 w-4" />}
              {formatTaka(countedTotal)} অনুযায়ী ব্যালেন্স মেলান
            </Button>
          ) : (
            Math.abs(diff) < 0.01 &&
            countedTotal > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[var(--positive)]">
                <CheckCircle2 className="h-4 w-4" />
                হিসাব মিলে গেছে
              </span>
            )
          )}
        </div>
      </div>
    </ResponsiveSheet>
  );
}
