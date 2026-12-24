import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Loader2, Pencil, Plus, Trash2, Wallet } from "lucide-react";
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
import { formatTaka, parseNonNegativeAmount } from "@/lib/format";
import { getWalletTypeMeta, WALLET_TYPES } from "@/lib/personal-categories";
import type { WalletWithBalance } from "@/lib/personal-ledger";
import { validateWalletInput } from "@/lib/validation";
import type { PersonalWallet, PersonalWalletType } from "@/types/database";

interface WalletManagementSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  walletsWithBalance: WalletWithBalance[];
  onChanged: () => Promise<void>;
}

export function WalletManagementSheet({
  open,
  onOpenChange,
  walletsWithBalance,
  onChanged,
}: WalletManagementSheetProps) {
  const { showToast } = useToast();
  const [editingWallet, setEditingWallet] = useState<PersonalWallet | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<PersonalWalletType>("cash");
  const [openingBalance, setOpeningBalance] = useState("0");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [deletingWallet, setDeletingWallet] = useState<PersonalWallet | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingWallet) {
      setName(editingWallet.name);
      setType(editingWallet.type);
      setOpeningBalance(String(editingWallet.opening_balance));
    } else {
      setName("");
      setType("cash");
      setOpeningBalance("0");
    }
  }, [open, editingWallet]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const err = validateWalletInput({ name, type, opening_balance: openingBalance });
    if (err) {
      setError(err);
      return;
    }
    const parsedBal = parseNonNegativeAmount(openingBalance) ?? 0;
    setSubmitting(true);
    try {
      await dataService.saveWallet({
        walletId: editingWallet?.id,
        name: name.trim(),
        type,
        opening_balance: parsedBal,
      });
      await onChanged();
      showToast(editingWallet ? "ওয়ালেট আপডেট হয়েছে ✓" : "নতুন ওয়ালেট যোগ হয়েছে ✓");
      setEditingWallet(null);
      setName("");
      setOpeningBalance("0");
    } catch (e2) {
      setError(e2 instanceof Error ? e2.message : "ওয়ালেট সংরক্ষণ করা যায়নি।");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingWallet) return;
    setDeleting(true);
    setError(null);
    try {
      await dataService.deleteWallet(deletingWallet.id);
      await onChanged();
      showToast("ওয়ালেট মুছে ফেলা হয়েছে");
      setDeletingWallet(null);
    } catch (e2) {
      setError(e2 instanceof Error ? e2.message : "ওয়ালেট মুছতে সমস্যা হয়েছে।");
      setDeletingWallet(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <ResponsiveSheet
        open={open}
        onOpenChange={(val) => {
          if (!val) setEditingWallet(null);
          onOpenChange(val);
        }}
        title="ওয়ালেট ও অ্যাকাউন্ট ব্যবস্থাপনা"
        description="ক্যাশ, বিকাশ, নগদ, ব্যাংক বা সঞ্চয় অ্যাকাউন্ট যোগ ও আপডেট করুন।"
      >
        <div className="space-y-5">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-[var(--negative-bg)] px-3.5 py-2.5 text-sm text-[var(--negative)]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Existing Wallets */}
          <div className="space-y-2">
            <Label>আপনার বর্তমান ওয়ালেটসমূহ</Label>
            <div className="divide-y divide-[var(--border)]/60 rounded-2xl border border-[var(--border)] bg-[var(--background)]/60">
              {walletsWithBalance.map(({ wallet, balance }) => {
                const meta = getWalletTypeMeta(wallet.type);
                const Icon = meta.icon;
                return (
                  <div
                    key={wallet.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${meta.accentBg} ${meta.accentText}`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{wallet.name}</p>
                        <p className="text-[11px] text-[var(--muted-foreground)]">
                          শুরুতে: {formatTaka(wallet.opening_balance)} · এখন:{" "}
                          <span className="font-bold text-[var(--foreground)]">
                            {formatTaka(balance)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`${wallet.name} সম্পাদনা`}
                        onClick={() => setEditingWallet(wallet)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--secondary)] hover:text-[var(--foreground)] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`${wallet.name} মুছুন`}
                        onClick={() => setDeletingWallet(wallet)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--negative-bg)] hover:text-[var(--negative)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Add / Edit Wallet Form */}
          <form
            onSubmit={handleSave}
            className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)]/45 p-4 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold flex items-center gap-1.5">
                <Wallet className="h-4 w-4 text-[var(--primary)]" />
                {editingWallet ? `“${editingWallet.name}” সম্পাদনা` : "নতুন ওয়ালেট যোগ করুন"}
              </p>
              {editingWallet && (
                <button
                  type="button"
                  onClick={() => setEditingWallet(null)}
                  className="text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                >
                  নতুন যোগে ফিরুন
                </button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="wallet-name">ওয়ালেটের নাম *</Label>
                <Input
                  id="wallet-name"
                  placeholder="যেমন: রকেট / ডাচ-বাংলা"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={60}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wallet-type">ধরন</Label>
                <Select value={type} onValueChange={(v) => setType(v as PersonalWalletType)}>
                  <SelectTrigger id="wallet-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {WALLET_TYPES.map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        {w.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wallet-opening">প্রারম্ভিক ব্যালেন্স (হাতে আগে থেকেই কত ছিল)</Label>
              <Input
                id="wallet-opening"
                inputMode="decimal"
                placeholder="০"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                {editingWallet ? "ওয়ালেট আপডেট" : "ওয়ালেট যোগ করুন"}
              </Button>
            </div>
          </form>
        </div>
      </ResponsiveSheet>

      <ConfirmDialog
        open={Boolean(deletingWallet)}
        onOpenChange={(val) => !val && setDeletingWallet(null)}
        title="ওয়ালেট মুছে ফেলবেন?"
        description={
          deletingWallet
            ? `“${deletingWallet.name}” ওয়ালেটটি মুছে ফেলবেন? (যদি লেনদেন থাকে তবে আগে সেগুলো সরাতে হবে।)`
            : ""
        }
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
