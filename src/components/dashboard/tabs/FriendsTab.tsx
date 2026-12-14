import { useState } from "react";
import { Pencil, Phone, Trash2, UserPlus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { TripLedgerSummary } from "@/lib/balances";
import { formatTaka, getInitialChar, toBanglaNumber } from "@/lib/format";
import type {
  TripContribution,
  TripExpense,
  TripExpenseShare,
  TripFriend,
  TripSettlement,
} from "@/types/database";

interface FriendsTabProps {
  friends: TripFriend[];
  expenses: TripExpense[];
  shares: TripExpenseShare[];
  contributions: TripContribution[];
  settlements: TripSettlement[];
  ledger: TripLedgerSummary;
  onAddFriend: () => void;
  onEditFriend: (friend: TripFriend) => void;
  onDeleteFriend: (friendId: string) => Promise<void>;
}

export function FriendsTab({
  friends,
  expenses,
  shares,
  contributions,
  settlements,
  ledger,
  onAddFriend,
  onEditFriend,
  onDeleteFriend,
}: FriendsTabProps) {
  const [deletingFriend, setDeletingFriend] = useState<TripFriend | null>(null);
  const [deleting, setDeleting] = useState(false);

  const balanceMap = new Map(ledger.friendBalances.map((fb) => [fb.friend.id, fb]));

  const hasRecords = (friendId: string): boolean => {
    return (
      expenses.some((e) => e.paid_by === friendId) ||
      shares.some((s) => s.friend_id === friendId) ||
      contributions.some((c) => c.friend_id === friendId) ||
      settlements.some((st) => st.from_friend_id === friendId || st.to_friend_id === friendId)
    );
  };

  const handleConfirmDelete = async () => {
    if (!deletingFriend) return;
    setDeleting(true);
    try {
      await onDeleteFriend(deletingFriend.id);
      setDeletingFriend(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
          <div>
            <CardTitle className="text-base">
              ভ্রমণের বন্ধুরা ({toBanglaNumber(friends.length)} জন)
            </CardTitle>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              এখানে বন্ধুদের নাম একবার যোগ করলেই খরচ ও জমার ড্রপডাউনে পাওয়া যাবে।
            </p>
          </div>
          <Button type="button" size="sm" onClick={onAddFriend}>
            <UserPlus className="h-4 w-4" />
            বন্ধু যোগ
          </Button>
        </CardHeader>

        <CardContent>
          {friends.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center space-y-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--secondary)] text-[var(--primary)]">
                <Users className="h-6 w-6" />
              </div>
              <p className="font-semibold">এখনো কোনো বন্ধু যোগ করা হয়নি</p>
              <Button type="button" onClick={onAddFriend}>
                প্রথম বন্ধু যোগ করুন
              </Button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {friends.map((friend) => {
                const fb = balanceMap.get(friend.id);
                return (
                  <div
                    key={friend.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--background)]/65 p-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-sm font-bold text-[var(--primary-foreground)]">
                        {getInitialChar(friend.name)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-bold">{friend.name}</p>
                        {friend.phone && (
                          <p className="inline-flex items-center gap-1 text-xs text-[var(--muted-foreground)]">
                            <Phone className="h-3 w-3" />
                            {friend.phone}
                          </p>
                        )}
                        {fb && (
                          <p className="text-xs text-[var(--muted-foreground)] tabular-nums-bn mt-0.5">
                            দিয়েছে {formatTaka(fb.gave)} · ভাগ {formatTaka(fb.share)}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`${friend.name} সম্পাদনা`}
                        onClick={() => onEditFriend(friend)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--secondary)] hover:text-[var(--foreground)] cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`${friend.name} মুছুন`}
                        onClick={() => setDeletingFriend(friend)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--negative-bg)] hover:text-[var(--negative)] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(deletingFriend)}
        onOpenChange={(open) => !open && setDeletingFriend(null)}
        title="বন্ধুকে তালিকা থেকে সরাবেন?"
        description={
          deletingFriend
            ? hasRecords(deletingFriend.id)
              ? `“${deletingFriend.name}”-এর নামে খরচ, ভাগ বা জমার হিসাব রয়েছে। সরিয়ে ফেললে তাঁর জমা ও মীমাংসার হিসাব মুছে যাবে এবং ভাগের খরচ বাকি বন্ধুদের মধ্যে সমন্বয় হবে—তবুও কি মুছে ফেলবেন?`
              : `“${deletingFriend.name}”-কে এই ভ্রমণ থেকে মুছে ফেলবেন?`
            : ""
        }
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
