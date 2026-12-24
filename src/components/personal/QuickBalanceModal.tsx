import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, Loader2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { usePreferences } from "@/contexts/PreferencesContext";
import { useToast } from "@/contexts/ToastContext";
import { dataService } from "@/lib/data-service";
import { parseNonNegativeAmount, todayIsoDate } from "@/lib/format";
import type { WalletWithBalance } from "@/lib/personal-ledger";

interface QuickBalanceModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  walletsWithBalance: WalletWithBalance[];
  onReconciled: () => Promise<void>;
}

export function QuickBalanceModal({
  open,
  onOpenChange,
  walletsWithBalance,
  onReconciled,
}: QuickBalanceModalProps) {
  const { showToast } = useToast();
  const { showTaka, t } = usePreferences();

  const cashDefault =
    walletsWithBalance.find((w) => w.wallet.type === "cash")?.wallet.id ??
    walletsWithBalance[0]?.wallet.id ??
    "";

  const [selectedWalletId, setSelectedWalletId] = useState(cashDefault);
  const [totalInput, setTotalInput] = useState("");
  const [saving, setSaving] = useState(false);

  const effectiveWalletId = walletsWithBalance.some((w) => w.wallet.id === selectedWalletId)
    ? selectedWalletId
    : cashDefault;

  const targetWallet = walletsWithBalance.find((w) => w.wallet.id === effectiveWalletId);
  const currentBalance = targetWallet?.balance ?? 0;

  useEffect(() => {
    if (open) {
      setSelectedWalletId(cashDefault);
      const startBal = walletsWithBalance.find((w) => w.wallet.id === cashDefault)?.balance ?? 0;
      setTotalInput(startBal > 0 ? String(Math.round(startBal)) : "");
    }
  }, [open, cashDefault]);

  const parsedTotal = totalInput.trim() === "" ? null : parseNonNegativeAmount(totalInput);
  const diff =
    parsedTotal !== null ? Math.round((parsedTotal - currentBalance) * 100) / 100 : null;

  const handleWalletChange = (nextId: string) => {
    setSelectedWalletId(nextId);
    const bal = walletsWithBalance.find((w) => w.wallet.id === nextId)?.balance ?? 0;
    setTotalInput(bal > 0 ? String(Math.round(bal)) : "");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!effectiveWalletId || parsedTotal === null || diff === null || Math.abs(diff) < 0.01) {
      return;
    }
    setSaving(true);
    try {
      await dataService.reconcileWalletWithCount(
        effectiveWalletId,
        parsedTotal,
        currentBalance,
        todayIsoDate()
      );
      await onReconciled();
      showToast(
        `${targetWallet?.wallet.name ?? "ওয়ালেট"}-এর ব্যালেন্স আপডেট হয়েছে ✓`
      );
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("ব্যালেন্স আপডেট / মেলানো", "Update Wallet Balance")}
      description={t(
        "আলাদা নোট গুনার দরকার নেই — হাতে বা অ্যাকাউন্টে মোট কত টাকা আছে তা সরাসরি লিখুন।",
        "Simply enter the total amount currently in this wallet."
      )}
      maxWidthClass="sm:max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label>{t("কোন ওয়ালেট?", "Select wallet")}</Label>
          <Select value={effectiveWalletId} onValueChange={handleWalletChange}>
            <SelectTrigger className="h-11 font-semibold">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {walletsWithBalance.map(({ wallet, balance }) => (
                <SelectItem key={wallet.id} value={wallet.id}>
                  {wallet.name} ({showTaka(balance)})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="direct-total-balance">
            {t("এখন মোট কত টাকা আছে? (৳)", "Current total amount (৳)")}
          </Label>
          <div className="relative">
            <Wallet className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--primary)]" />
            <Input
              id="direct-total-balance"
              type="text"
              inputMode="decimal"
              autoFocus
              placeholder="যেমন: 5000"
              value={totalInput}
              onChange={(e) => setTotalInput(e.target.value)}
              className="h-12 pl-10 text-xl font-bold tabular-nums-bn"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)]/55 px-4 py-3 text-sm space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
            <span>{t("অ্যাপের বর্তমান ব্যালেন্স:", "Current app balance:")}</span>
            <span className="font-semibold tabular-nums-bn">{showTaka(currentBalance)}</span>
          </div>
          {diff !== null && (
            <div className="flex items-center justify-between border-t border-[var(--border)]/60 pt-1.5 font-bold text-xs">
              <span>{t("সমন্বয় হবে:", "Adjustment:")}</span>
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
                  ? t("একদম মিলে গেছে ✓", "Exact match ✓")
                  : diff > 0
                    ? `${showTaka(diff, { showPlus: true })} ${t("যোগ হবে", "added")}`
                    : `${showTaka(diff)} ${t("বাদ যাবে", "deducted")}`}
              </span>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("বাতিল", "Cancel")}
          </Button>
          <Button
            type="submit"
            disabled={saving || parsedTotal === null || diff === null || Math.abs(diff) < 0.01}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            {t("ব্যালেন্স মেলান", "Update Balance")}
          </Button>
        </div>
      </form>
    </ResponsiveSheet>
  );
}
