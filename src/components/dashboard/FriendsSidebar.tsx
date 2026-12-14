import { ArrowRight, Coins, UserPlus, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { TripLedgerSummary } from "@/lib/balances";
import { formatTaka, getInitialChar, toBanglaNumber } from "@/lib/format";

interface FriendsSidebarProps {
  ledger: TripLedgerSummary;
  onAddContribution: () => void;
  onAddFriend: () => void;
  onGoToBalances: () => void;
}

export function FriendsSidebar({
  ledger,
  onAddContribution,
  onAddFriend,
  onGoToBalances,
}: FriendsSidebarProps) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[var(--primary)]" />
            <CardTitle className="text-base">
              বন্ধু ও জমা ({toBanglaNumber(ledger.friendBalances.length)})
            </CardTitle>
          </div>
          <Button type="button" size="sm" variant="ghost" onClick={onAddFriend}>
            <UserPlus className="h-4 w-4" />
            যোগ
          </Button>
        </CardHeader>

        <CardContent className="space-y-2.5">
          {ledger.friendBalances.length === 0 ? (
            <div className="rounded-2xl bg-[var(--secondary)]/65 p-4 text-center space-y-2">
              <p className="text-sm text-[var(--muted-foreground)]">
                এখনো কোনো বন্ধু যোগ করা হয়নি।
              </p>
              <Button type="button" size="sm" onClick={onAddFriend}>
                বন্ধু যোগ করুন
              </Button>
            </div>
          ) : (
            ledger.friendBalances.map((fb) => (
              <div
                key={fb.friend.id}
                className="flex items-center justify-between gap-2.5 rounded-2xl border border-[var(--border)]/80 bg-[var(--background)]/60 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--secondary)] text-xs font-bold">
                    {getInitialChar(fb.friend.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{fb.friend.name}</p>
                    <p className="text-[11px] text-[var(--muted-foreground)] tabular-nums-bn">
                      জমা {formatTaka(fb.contributions)} · দিয়েছ {formatTaka(fb.gave)}
                    </p>
                  </div>
                </div>

                {fb.balance > 0 ? (
                  <Badge variant="positive" className="text-[11px] px-2.5 py-0.5 tabular-nums-bn shrink-0">
                    +{formatTaka(fb.balance)}
                  </Badge>
                ) : fb.balance < 0 ? (
                  <Badge variant="negative" className="text-[11px] px-2.5 py-0.5 tabular-nums-bn shrink-0">
                    -{formatTaka(Math.abs(fb.balance))}
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-[11px] px-2.5 py-0.5 shrink-0">
                    সমান ✓
                  </Badge>
                )}
              </div>
            ))
          )}

          <Button
            type="button"
            variant="secondary"
            className="w-full mt-1"
            onClick={onAddContribution}
          >
            <Coins className="h-4 w-4" />
            টাকা জমা নিন
          </Button>
        </CardContent>
      </Card>

      {ledger.suggestions.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-[var(--muted-foreground)]">
              তাৎক্ষণিক মীমাংসা ({toBanglaNumber(ledger.suggestions.length)}টি)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {ledger.suggestions.slice(0, 4).map((s) => (
              <div
                key={s.key}
                className="flex items-center justify-between gap-2 rounded-xl bg-[var(--secondary)]/65 px-3 py-2 text-xs font-semibold"
              >
                <span className="truncate">
                  {s.fromName} → {s.toName}
                </span>
                <span className="text-[var(--primary)] tabular-nums-bn shrink-0">
                  {formatTaka(s.amount)}
                </span>
              </div>
            ))}
            <button
              type="button"
              onClick={onGoToBalances}
              className="mt-1 inline-flex w-full items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--secondary)] cursor-pointer"
            >
              সব হিসাব ও পরিশোধ দেখুন
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
