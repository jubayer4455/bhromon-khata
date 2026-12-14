import { useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  History,
  Loader2,
  MessageCircle,
  Pencil,
  Trash2,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input, Label } from "@/components/ui/input";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { useToast } from "@/contexts/ToastContext";
import {
  FUND_DISPLAY_NAME,
  type SettleUpSuggestion,
  type TripLedgerSummary,
} from "@/lib/balances";
import {
  formatBanglaDate,
  formatTaka,
  getInitialChar,
  parsePositiveAmount,
  todayIsoDate,
} from "@/lib/format";
import type { TripFriend, TripSettlement } from "@/types/database";

interface BalancesTabProps {
  tripTitle: string;
  friends: TripFriend[];
  settlements: TripSettlement[];
  ledger: TripLedgerSummary;
  onMarkSettled: (input: {
    from_friend_id: string | null;
    to_friend_id: string | null;
    amount: number;
    settled_on: string;
  }) => Promise<void>;
  onDeleteSettlement: (settlementId: string) => Promise<void>;
}

export function BalancesTab({
  tripTitle,
  friends,
  settlements,
  ledger,
  onMarkSettled,
  onDeleteSettlement,
}: BalancesTabProps) {
  const { showToast } = useToast();
  const [settlingKey, setSettlingKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [partialTarget, setPartialTarget] = useState<SettleUpSuggestion | null>(null);
  const [partialAmountInput, setPartialAmountInput] = useState("");
  const [partialError, setPartialError] = useState<string | null>(null);
  const [partialSubmitting, setPartialSubmitting] = useState(false);

  const [deletingSettlement, setDeletingSettlement] = useState<TripSettlement | null>(null);
  const [deleting, setDeleting] = useState(false);

  const friendMap = useMemo(() => new Map(friends.map((f) => [f.id, f])), [friends]);

  const handleSettle = async (suggestion: SettleUpSuggestion) => {
    setSettlingKey(suggestion.key);
    try {
      await onMarkSettled({
        from_friend_id: suggestion.fromFriendId,
        to_friend_id: suggestion.toFriendId,
        amount: suggestion.amount,
        settled_on: todayIsoDate(),
      });
    } finally {
      setSettlingKey(null);
    }
  };

  const openPartialModal = (suggestion: SettleUpSuggestion) => {
    setPartialTarget(suggestion);
    setPartialAmountInput(String(suggestion.amount));
    setPartialError(null);
  };

  const handlePartialSubmit = async () => {
    if (!partialTarget) return;
    setPartialError(null);
    const parsed = parsePositiveAmount(partialAmountInput);
    if (parsed === null || parsed > 100_000_000) {
      setPartialError("সঠিক টাকার পরিমাণ লিখুন (০-এর বেশি)।");
      return;
    }
    setPartialSubmitting(true);
    try {
      await onMarkSettled({
        from_friend_id: partialTarget.fromFriendId,
        to_friend_id: partialTarget.toFriendId,
        amount: parsed,
        settled_on: todayIsoDate(),
      });
      setPartialTarget(null);
    } catch (err) {
      setPartialError(err instanceof Error ? err.message : "পরিশোধ সংরক্ষণ করা যায়নি।");
    } finally {
      setPartialSubmitting(false);
    }
  };

  const buildReminderText = (s: SettleUpSuggestion): string => {
    const toPhone = s.toFriendId ? friendMap.get(s.toFriendId)?.phone : null;
    const phonePart = toPhone ? ` (নম্বর: ${toPhone})` : "";
    if (s.fromFriendId === null) {
      return `“${tripTitle}” ভ্রমণের ট্রিপ ফান্ড থেকে ${s.toName} ফেরত পাবে ${formatTaka(s.amount)}। — ভ্রমণ খাতা`;
    }
    if (s.toFriendId === null) {
      return `ভাই ${s.fromName}, “${tripTitle}” ভ্রমণের ট্রিপ ফান্ডে তোমার দিতে হবে ${formatTaka(s.amount)}। ধন্যবাদ! — ভ্রমণ খাতা`;
    }
    return `ভাই ${s.fromName}, “${tripTitle}” ভ্রমণের হিসাবে ${s.toName} তোমার কাছ থেকে পাবে ${formatTaka(s.amount)}${phonePart}। ধন্যবাদ! — ভ্রমণ খাতা`;
  };

  const buildWhatsAppUrl = (s: SettleUpSuggestion): string => {
    const text = encodeURIComponent(buildReminderText(s));
    const debtorPhone = s.fromFriendId ? friendMap.get(s.fromFriendId)?.phone : null;
    const cleanDigits = debtorPhone ? debtorPhone.replace(/\D/g, "") : "";
    if (cleanDigits.length >= 10) {
      const bdPhone = cleanDigits.startsWith("0") ? `88${cleanDigits}` : cleanDigits;
      return `https://wa.me/${bdPhone}?text=${text}`;
    }
    return `https://wa.me/?text=${text}`;
  };

  const handleCopyReminder = async (s: SettleUpSuggestion) => {
    await navigator.clipboard.writeText(buildReminderText(s));
    setCopiedKey(s.key);
    showToast("হিসাবের মেসেজ কপি হয়েছে ✓");
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleConfirmDeleteSettlement = async () => {
    if (!deletingSettlement) return;
    setDeleting(true);
    try {
      await onDeleteSettlement(deletingSettlement.id);
      setDeletingSettlement(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Trip Fund account summary */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--primary)]/12 text-[var(--primary)]">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <p className="font-bold">ট্রিপ ফান্ড (আয়োজকের হিসাব)</p>
              <p className="text-xs text-[var(--muted-foreground)] tabular-nums-bn">
                মোট জমা {formatTaka(ledger.totalContributions)} · ফান্ড থেকে খরচ{" "}
                {formatTaka(ledger.fundExpenses)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {ledger.cashInHand > 0 ? (
              <Badge variant="positive" className="tabular-nums-bn">
                হাতে আছে {formatTaka(ledger.cashInHand)} (ফেরত দিতে হবে)
              </Badge>
            ) : ledger.cashInHand < 0 ? (
              <Badge variant="negative" className="tabular-nums-bn">
                ফান্ড ঘাটতি {formatTaka(Math.abs(ledger.cashInHand))}
              </Badge>
            ) : (
              <Badge variant="outline">ফান্ড মিটে গেছে ✓</Badge>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Per-friend balance cards */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h3 className="text-base font-bold">বন্ধুদের হিসাব</h3>
          <span className="text-xs font-medium text-[var(--positive)] tabular-nums-bn">
            সব ব্যালেন্সের যোগফল: {formatTaka(ledger.totalBalanceSumCheck)} ✓
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {ledger.friendBalances.map((fb) => (
            <Card key={fb.friend.id}>
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--secondary)] font-bold">
                      {getInitialChar(fb.friend.name)}
                    </div>
                    <p className="truncate font-bold text-base">{fb.friend.name}</p>
                  </div>
                  {fb.balance > 0 ? (
                    <Badge variant="positive" className="tabular-nums-bn shrink-0">
                      ফেরত পাবে {formatTaka(fb.balance)}
                    </Badge>
                  ) : fb.balance < 0 ? (
                    <Badge variant="negative" className="tabular-nums-bn shrink-0">
                      দিতে হবে {formatTaka(Math.abs(fb.balance))}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="shrink-0">
                      হিসাব মিটে গেছে ✓
                    </Badge>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[var(--secondary)]/60 p-2.5 text-center text-xs tabular-nums-bn">
                  <div>
                    <span className="block text-[var(--muted-foreground)]">দিয়েছে</span>
                    <span className="font-bold">{formatTaka(fb.gave)}</span>
                  </div>
                  <div>
                    <span className="block text-[var(--muted-foreground)]">ভাগের খরচ</span>
                    <span className="font-bold">{formatTaka(fb.share)}</span>
                  </div>
                  <div>
                    <span className="block text-[var(--muted-foreground)]">মীমাংসা</span>
                    <span className="font-bold">{formatTaka(fb.settled, { showPlus: true })}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Settle-up suggestions */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">কে কাকে কত দেবে (অটো হিসাব)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {ledger.suggestions.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-2xl bg-[var(--positive-bg)] px-4 py-4 text-sm font-semibold text-[var(--positive)]">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span>সবাই পরিশোধ করে দিয়েছে — কারো কোনো পাওনা বা দেনা বাকি নেই!</span>
            </div>
          ) : (
            ledger.suggestions.map((s) => (
              <div
                key={s.key}
                className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--background)]/70 p-4"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    <span>{s.fromName}</span>
                    <ArrowRight className="h-4 w-4 text-[var(--primary)]" />
                    <span>{s.toName}:</span>
                    <span className="text-base font-bold text-[var(--primary)] tabular-nums-bn">
                      {formatTaka(s.amount)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => openPartialModal(s)}
                      disabled={settlingKey !== null}
                      title="আংশিক পরিশোধ লিখুন"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      আংশিক
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={settlingKey !== null}
                      onClick={() => handleSettle(s)}
                    >
                      {settlingKey === s.key ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      পরিশোধ হয়েছে
                    </Button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)]/60 pt-2.5">
                  <button
                    type="button"
                    onClick={() => handleCopyReminder(s)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--secondary)]/80 px-3 py-1.5 text-xs font-semibold hover:bg-[var(--secondary)] cursor-pointer"
                  >
                    {copiedKey === s.key ? (
                      <Check className="h-3.5 w-3.5 text-[var(--positive)]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedKey === s.key ? "কপি হয়েছে" : "মেসেজ কপি"}
                  </button>
                  <a
                    href={buildWhatsAppUrl(s)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-100/80 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-200/80"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp-এ পাঠান
                  </a>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Settlement history */}
      {settlements.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <History className="h-4 w-4 text-[var(--primary)]" />
              পরিশোধের ইতিহাস
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--border)]/60 p-0">
            {settlements.map((st) => {
              const fromName = st.from_friend_id
                ? (friendMap.get(st.from_friend_id)?.name ?? "অজানা")
                : FUND_DISPLAY_NAME;
              const toName = st.to_friend_id
                ? (friendMap.get(st.to_friend_id)?.name ?? "অজানা")
                : FUND_DISPLAY_NAME;
              return (
                <div
                  key={st.id}
                  className="flex items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      {fromName} → {toName}
                    </p>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {formatBanglaDate(st.settled_on)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-bold text-[var(--positive)] tabular-nums-bn">
                      {formatTaka(st.amount)}
                    </span>
                    <button
                      type="button"
                      aria-label="পরিশোধ বাতিল করুন"
                      onClick={() => setDeletingSettlement(st)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--negative-bg)] hover:text-[var(--negative)] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Partial Settlement Sheet */}
      <ResponsiveSheet
        open={Boolean(partialTarget)}
        onOpenChange={(open) => !open && setPartialTarget(null)}
        title="আংশিক পরিশোধ লিখুন"
        description={
          partialTarget
            ? `${partialTarget.fromName} → ${partialTarget.toName} (মোট বাকি ${formatTaka(partialTarget.amount)})`
            : ""
        }
      >
        <div className="space-y-4">
          {partialError && (
            <p className="rounded-2xl bg-[var(--negative-bg)] px-3.5 py-2.5 text-sm text-[var(--negative)]">
              {partialError}
            </p>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="partial-amount">পরিশোধিত টাকার পরিমাণ (৳)</Label>
            <Input
              id="partial-amount"
              inputMode="decimal"
              value={partialAmountInput}
              onChange={(e) => setPartialAmountInput(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPartialTarget(null)}
              disabled={partialSubmitting}
            >
              বাতিল
            </Button>
            <Button type="button" onClick={handlePartialSubmit} disabled={partialSubmitting}>
              {partialSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              পরিশোধ সেভ করুন
            </Button>
          </div>
        </div>
      </ResponsiveSheet>

      <ConfirmDialog
        open={Boolean(deletingSettlement)}
        onOpenChange={(open) => !open && setDeletingSettlement(null)}
        title="পরিশোধের হিসাব মুছে ফেলবেন?"
        description="এই পরিশোধের রেকর্ডটি মুছে ফেললে সবার ব্যালেন্স আগের অবস্থায় ফিরে যাবে।"
        loading={deleting}
        onConfirm={handleConfirmDeleteSettlement}
      />
    </div>
  );
}
