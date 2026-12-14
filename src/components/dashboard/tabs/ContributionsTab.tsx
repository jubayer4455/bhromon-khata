import { useMemo, useState } from "react";
import { Coins, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { formatBanglaDate, formatTaka, getInitialChar, toBanglaNumber } from "@/lib/format";
import type { TripContribution, TripFriend } from "@/types/database";

interface ContributionsTabProps {
  contributions: TripContribution[];
  friends: TripFriend[];
  onAddContribution: () => void;
  onEditContribution: (contribution: TripContribution) => void;
  onDeleteContribution: (contributionId: string) => Promise<void>;
}

export function ContributionsTab({
  contributions,
  friends,
  onAddContribution,
  onEditContribution,
  onDeleteContribution,
}: ContributionsTabProps) {
  const [deletingItem, setDeletingItem] = useState<TripContribution | null>(null);
  const [deleting, setDeleting] = useState(false);

  const friendMap = useMemo(() => new Map(friends.map((f) => [f.id, f.name])), [friends]);

  const perFriendTotals = useMemo(() => {
    const totals = new Map<string, number>();
    for (const c of contributions) {
      totals.set(c.friend_id, (totals.get(c.friend_id) ?? 0) + Number(c.amount));
    }
    return friends.map((f) => ({
      friend: f,
      total: Math.round(totals.get(f.id) ?? 0),
    }));
  }, [contributions, friends]);

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    setDeleting(true);
    try {
      await onDeleteContribution(deletingItem.id);
      setDeletingItem(null);
    } finally {
      setDeleting(false);
    }
  };

  if (contributions.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-14 px-6 text-center space-y-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-3xl bg-[var(--secondary)] text-[var(--primary)]">
            <Coins className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <p className="text-lg font-bold">জমার হিসাব শুরু করুন</p>
            <p className="text-sm text-[var(--muted-foreground)]">
              বন্ধুরা ফান্ডে কে কত টাকা জমা দিয়েছে তা এখানে লিখে রাখুন।
            </p>
          </div>
          <Button type="button" onClick={onAddContribution}>
            <Plus className="h-4 w-4" />
            টাকা জমা
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {/* Per-friend totals */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">বন্ধু অনুযায়ী মোট জমা</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {perFriendTotals.map(({ friend, total }) => (
            <div
              key={friend.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)]/80 bg-[var(--background)]/65 px-4 py-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--primary)]/15 font-bold text-[var(--primary)]">
                  {getInitialChar(friend.name)}
                </div>
                <span className="truncate font-semibold">{friend.name}</span>
              </div>
              <span className="font-bold text-[var(--foreground)] tabular-nums-bn shrink-0">
                {formatTaka(total)}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Contribution history */}
      <Card>
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className="text-base">
            জমার ইতিহাস ({toBanglaNumber(contributions.length)}টি)
          </CardTitle>
          <Button type="button" size="sm" onClick={onAddContribution}>
            <Plus className="h-3.5 w-3.5" />
            টাকা জমা
          </Button>
        </CardHeader>
        <CardContent className="divide-y divide-[var(--border)]/60 p-0">
          {contributions.map((item) => {
            const name = friendMap.get(item.friend_id) ?? "অজানা";
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 px-5 py-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--secondary)] font-bold">
                    {getInitialChar(name)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{name}</p>
                    <p className="truncate text-xs text-[var(--muted-foreground)]">
                      {formatBanglaDate(item.received_on)}
                      {item.note ? ` · ${item.note}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-bold text-[var(--positive)] tabular-nums-bn">
                    {formatTaka(item.amount)}
                  </span>
                  <button
                    type="button"
                    aria-label={`${name}-এর জমা সম্পাদনা`}
                    onClick={() => onEditContribution(item)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--secondary)] hover:text-[var(--foreground)] cursor-pointer"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`${name}-এর জমা মুছুন`}
                    onClick={() => setDeletingItem(item)}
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

      <ConfirmDialog
        open={Boolean(deletingItem)}
        onOpenChange={(open) => !open && setDeletingItem(null)}
        title="জমার হিসাব মুছে ফেলবেন?"
        description={
          deletingItem
            ? `${friendMap.get(deletingItem.friend_id) ?? "বন্ধু"}-এর ${formatTaka(deletingItem.amount)} জমার হিসাব মুছে ফেলবেন?`
            : ""
        }
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
