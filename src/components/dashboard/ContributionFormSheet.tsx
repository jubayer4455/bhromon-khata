import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Loader2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatTaka, parsePositiveAmount, todayIsoDate } from "@/lib/format";
import { validateContributionInput } from "@/lib/validation";
import type { PersonalWallet, TripContribution, TripFriend } from "@/types/database";

interface ContributionFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  friends: TripFriend[];
  wallets?: PersonalWallet[];
  editingContribution?: TripContribution | null;
  onOpenAddFriend: () => void;
  onSave: (input: {
    contributionId?: string;
    friend_id: string;
    amount: number;
    received_on: string;
    note: string | null;
    wallet_id?: string | null;
  }) => Promise<void>;
}

const QUICK_CONTRIB_AMOUNTS = [500, 1000, 2000, 5000];

export function ContributionFormSheet({
  open,
  onOpenChange,
  friends,
  wallets = [],
  editingContribution,
  onOpenAddFriend,
  onSave,
}: ContributionFormSheetProps) {
  const [friendId, setFriendId] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [receivedOn, setReceivedOn] = useState(todayIsoDate());
  const [note, setNote] = useState("");
  const [walletId, setWalletId] = useState<string>("none");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingContribution) {
      setFriendId(editingContribution.friend_id);
      setAmountInput(String(editingContribution.amount));
      setReceivedOn(editingContribution.received_on);
      setNote(editingContribution.note ?? "");
      setWalletId(editingContribution.wallet_id ?? "none");
    } else {
      setFriendId(friends[0]?.id ?? "");
      setAmountInput("");
      setReceivedOn(todayIsoDate());
      setNote("");
      setWalletId("none");
    }
  }, [open, editingContribution, friends]);

  const handleAddQuickAmount = (delta: number) => {
    const current = parsePositiveAmount(amountInput) ?? 0;
    setAmountInput(String(Math.round((current + delta) * 100) / 100));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const validationError = validateContributionInput({
      friend_id: friendId,
      amount: amountInput,
      received_on: receivedOn,
      note,
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    const amount = parsePositiveAmount(amountInput)!;
    setSubmitting(true);
    try {
      await onSave({
        contributionId: editingContribution?.id,
        friend_id: friendId,
        amount,
        received_on: receivedOn,
        note: note.trim() || null,
        wallet_id: walletId !== "none" ? walletId : null,
      });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "জমার হিসাব সংরক্ষণ করা যায়নি।");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={editingContribution ? "জমার তথ্য সম্পাদনা" : "টাকা জমা"}
      description="কোন বন্ধু ট্রিপ ফান্ডে কত টাকা দিলেন তা লিখে রাখুন।"
    >
      {friends.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)]/60 p-6 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--card)] text-[var(--primary)]">
            <Users className="h-6 w-6" />
          </div>
          <p className="font-semibold">জমা যোগ করতে আগে বন্ধু যোগ করুন</p>
          <p className="text-sm text-[var(--muted-foreground)]">
            টাকা জমা দিতে ভ্রমণে অন্তত ১ জন বন্ধু থাকতে হবে।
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

          <div className="space-y-1.5">
            <Label htmlFor="contrib-friend">বন্ধু *</Label>
            <Select value={friendId} onValueChange={setFriendId}>
              <SelectTrigger id="contrib-friend">
                <SelectValue placeholder="বন্ধু নির্বাচন করুন" />
              </SelectTrigger>
              <SelectContent>
                {friends.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="contrib-amount">জমার পরিমাণ (৳) *</Label>
              <Input
                id="contrib-amount"
                inputMode="decimal"
                placeholder="যেমন: ২,০০০"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                required
              />
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {QUICK_CONTRIB_AMOUNTS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => handleAddQuickAmount(val)}
                    className="rounded-lg border border-[var(--border)] bg-[var(--secondary)]/65 px-2 py-0.5 text-[11px] font-semibold hover:bg-[var(--secondary)] cursor-pointer tabular-nums-bn"
                  >
                    +{formatTaka(val)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="contrib-date">তারিখ</Label>
              <Input
                id="contrib-date"
                type="date"
                value={receivedOn}
                onChange={(e) => setReceivedOn(e.target.value)}
                required
              />
            </div>
          </div>

          {wallets.length > 0 && (
            <div className="space-y-1.5">
              <Label>আমার পকেট ওয়ালেট থেকেও কাটুন (ঐচ্ছিক)</Label>
              <Select value={walletId} onValueChange={setWalletId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">পকেট ওয়ালেটে পরিবর্তন করবেন না</SelectItem>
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
            <Label htmlFor="contrib-note">নোট (ঐচ্ছিক)</Label>
            <Textarea
              id="contrib-note"
              placeholder="যেমন: বিকাশ / নগদ / অগ্রিম"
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
              {editingContribution ? "আপডেট করুন" : "জমা সেভ করুন"}
            </Button>
          </div>
        </form>
      )}
    </ResponsiveSheet>
  );
}
