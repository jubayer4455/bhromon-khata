import { lazy, Suspense } from "react";
import {
  AlertTriangle,
  Calendar,
  Check,
  Coins,
  Compass,
  Download,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Share2,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react";
import { FriendsSidebar } from "@/components/dashboard/FriendsSidebar";
import { BalancesTab } from "@/components/dashboard/tabs/BalancesTab";
import { ChecklistTab } from "@/components/dashboard/tabs/ChecklistTab";
import { ContributionsTab } from "@/components/dashboard/tabs/ContributionsTab";
import { ExpensesTab } from "@/components/dashboard/tabs/ExpensesTab";
import { FriendsTab } from "@/components/dashboard/tabs/FriendsTab";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { TripLedgerSummary } from "@/lib/balances";
import type { ChecklistPresetKey } from "@/lib/device-store";
import { formatBanglaDateRange, formatTaka, toBanglaNumber } from "@/lib/format";
import type {
  ChecklistCategory,
  Trip,
  TripBundle,
  TripContribution,
  TripExpense,
  TripFriend,
} from "@/types/database";

const ReportTab = lazy(() =>
  import("@/components/dashboard/tabs/ReportTab").then((m) => ({ default: m.ReportTab }))
);

export type TripInnerTab =
  | "expenses"
  | "contributions"
  | "friends"
  | "balances"
  | "checklist"
  | "report";

interface TripsWorkspaceProps {
  trips: Trip[];
  tripsLoading: boolean;
  tripsError: boolean;
  onRefetchTrips: () => void;
  activeTripId: string | null;
  onSelectTrip: (tripId: string) => void;
  bundle: TripBundle | null;
  bundleLoading: boolean;
  bundleError: boolean;
  onRefetchBundle: () => void;
  ledger: TripLedgerSummary | null;
  activeTab: TripInnerTab;
  onTabChange: (tab: TripInnerTab) => void;
  onNewTrip: () => void;
  onEditTrip: (trip: Trip) => void;
  onDeleteTrip: () => void;
  onLoadSampleTrip: () => void;
  sampleLoading: boolean;
  onAddExpense: () => void;
  onEditExpense: (exp: TripExpense) => void;
  onDuplicateExpense: (exp: TripExpense) => void;
  onDeleteExpense: (expenseId: string) => Promise<void>;
  onAddContribution: () => void;
  onEditContribution: (item: TripContribution) => void;
  onDeleteContribution: (id: string) => Promise<void>;
  onAddFriend: () => void;
  onEditFriend: (friend: TripFriend) => void;
  onDeleteFriend: (friendId: string) => Promise<void>;
  onMarkSettled: (input: {
    from_friend_id: string | null;
    to_friend_id: string | null;
    amount: number;
    settled_on: string;
  }) => Promise<void>;
  onDeleteSettlement: (id: string) => Promise<void>;
  onAddChecklistItem: (title: string, category: ChecklistCategory) => Promise<void>;
  onToggleChecklistItem: (itemId: string) => Promise<void>;
  onDeleteChecklistItem: (itemId: string) => Promise<void>;
  onApplyChecklistPreset: (presetKey: ChecklistPresetKey) => Promise<void>;
  onShareReport: () => void;
  onDownloadCsv: () => void;
}

export function TripsWorkspace({
  trips,
  tripsLoading,
  tripsError,
  onRefetchTrips,
  activeTripId,
  onSelectTrip,
  bundle,
  bundleLoading,
  bundleError,
  onRefetchBundle,
  ledger,
  activeTab,
  onTabChange,
  onNewTrip,
  onEditTrip,
  onDeleteTrip,
  onLoadSampleTrip,
  sampleLoading,
  onAddExpense,
  onEditExpense,
  onDuplicateExpense,
  onDeleteExpense,
  onAddContribution,
  onEditContribution,
  onDeleteContribution,
  onAddFriend,
  onEditFriend,
  onDeleteFriend,
  onMarkSettled,
  onDeleteSettlement,
  onAddChecklistItem,
  onToggleChecklistItem,
  onDeleteChecklistItem,
  onApplyChecklistPreset,
  onShareReport,
  onDownloadCsv,
}: TripsWorkspaceProps) {
  const budgetValue = bundle?.trip.budget ? Number(bundle.trip.budget) : null;
  const budgetPct =
    budgetValue && ledger ? Math.min(100, Math.round((ledger.totalExpenses / budgetValue) * 100)) : 0;
  const budgetRemaining =
    budgetValue && ledger ? Math.round(budgetValue - ledger.totalExpenses) : 0;

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <span className="inline-block text-xs font-bold tracking-wide text-[var(--primary)]">
            ভ্রমণ খাতা
          </span>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">ভ্রমণের হিসাব রাখুন</h1>
          <p className="text-sm text-[var(--muted-foreground)] sm:text-base">
            কোথায় কত খরচ হলো আর বন্ধুরা কে কত দিল—সব দেখুন এক নজরে।
          </p>
        </div>
        <Button type="button" onClick={onNewTrip} className="w-full sm:w-auto shrink-0">
          <Plus className="h-4 w-4" />
          নতুন ভ্রমণ
        </Button>
      </section>

      {tripsLoading ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 gap-3">
            <Loader2 className="h-7 w-7 animate-spin text-[var(--primary)]" />
            <p className="font-medium">হিসাবখাতা খোলা হচ্ছে…</p>
          </CardContent>
        </Card>
      ) : tripsError ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-14 text-center gap-4">
            <AlertTriangle className="h-8 w-8 text-[var(--negative)]" />
            <p className="font-bold">ভ্রমণের তালিকা লোড করা যায়নি</p>
            <Button type="button" onClick={onRefetchTrips}>
              <RefreshCw className="h-4 w-4" />
              আবার চেষ্টা করুন
            </Button>
          </CardContent>
        </Card>
      ) : trips.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 px-6 text-center space-y-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-[var(--secondary)] text-[var(--primary)]">
              <Compass className="h-8 w-8" />
            </div>
            <div className="space-y-1 max-w-md">
              <h2 className="text-xl font-bold">আপনার প্রথম ভ্রমণ শুরু করুন</h2>
              <p className="text-sm text-[var(--muted-foreground)]">
                কোথায় ঘুরতে যাচ্ছেন এবং সাথে কোন কোন বন্ধু আছে তা লিখে প্রথম ভ্রমণের খাতা খুলুন।
                সব তথ্য কেবল এই ডিভাইসেই জমা থাকবে।
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button type="button" size="lg" onClick={onNewTrip}>
                <Plus className="h-4 w-4" />
                নতুন ভ্রমণ তৈরি করুন
              </Button>
              <Button
                type="button"
                size="lg"
                variant="outline"
                disabled={sampleLoading}
                onClick={onLoadSampleTrip}
              >
                <Sparkles className="h-4 w-4" />
                নমুনা ভ্রমণ দেখুন
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          <section className="space-y-2.5">
            <h2 className="text-sm font-bold text-[var(--muted-foreground)]">
              আপনার ভ্রমণগুলো ({toBanglaNumber(trips.length)})
            </h2>
            <div className="flex gap-3 overflow-x-auto scrollbar-none pb-1">
              {trips.map((trip) => {
                const isActive = trip.id === activeTripId;
                return (
                  <button
                    key={trip.id}
                    type="button"
                    onClick={() => onSelectTrip(trip.id)}
                    className={`group flex min-w-[200px] max-w-[260px] shrink-0 items-center justify-between gap-3 rounded-3xl border px-4 py-3 text-left transition-all cursor-pointer ${
                      isActive
                        ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm"
                        : "border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--secondary)]/70"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-sm">{trip.title}</p>
                      <p
                        className={`mt-0.5 inline-flex items-center gap-1 text-xs truncate ${
                          isActive
                            ? "text-[var(--primary-foreground)]/95"
                            : "text-[var(--muted-foreground)]"
                        }`}
                      >
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="truncate">
                          {trip.destination || "গন্তব্য নির্ধারিত নয়"}
                        </span>
                      </p>
                    </div>
                    {isActive && (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/20">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {bundleLoading ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-16 gap-3">
                <Loader2 className="h-7 w-7 animate-spin text-[var(--primary)]" />
                <p className="font-medium">হিসাবখাতা খোলা হচ্ছে…</p>
              </CardContent>
            </Card>
          ) : bundleError ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-14 text-center gap-4">
                <AlertTriangle className="h-8 w-8 text-[var(--negative)]" />
                <p className="font-bold">ভ্রমণের তথ্য লোড করতে সমস্যা হয়েছে।</p>
                <Button type="button" onClick={onRefetchBundle}>
                  <RefreshCw className="h-4 w-4" />
                  আবার চেষ্টা করুন
                </Button>
              </CardContent>
            </Card>
          ) : !bundle || !ledger ? (
            <Card>
              <CardContent className="py-14 text-center space-y-3">
                <p className="text-lg font-bold">এই ভ্রমণটি পাওয়া যায়নি।</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-6">
              <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                <Card>
                  <CardContent className="p-4 sm:p-5">
                    <span className="text-xs font-medium text-[var(--muted-foreground)]">মোট খরচ</span>
                    <p className="mt-1.5 text-xl font-bold sm:text-2xl tabular-nums-bn">
                      {formatTaka(ledger.totalExpenses)}
                    </p>
                    <p className="mt-1 text-xs text-[var(--muted-foreground)] tabular-nums-bn">
                      {toBanglaNumber(ledger.expenseCount)}টি খরচের হিসাব
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-4 sm:p-5">
                    <span className="text-xs font-medium text-[var(--muted-foreground)]">বন্ধুদের জমা</span>
                    <p className="mt-1.5 text-xl font-bold sm:text-2xl tabular-nums-bn">
                      {formatTaka(ledger.totalContributions)}
                    </p>
                    <p className="mt-1 text-xs text-[var(--muted-foreground)] tabular-nums-bn">
                      {toBanglaNumber(ledger.contributingFriendCount)}জনের কাছ থেকে
                    </p>
                  </CardContent>
                </Card>

                <Card
                  className={
                    ledger.cashInHand < 0
                      ? "border-rose-200 bg-[var(--negative-bg)]/60"
                      : undefined
                  }
                >
                  <CardContent className="p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-medium text-[var(--muted-foreground)]">হাতে আছে</span>
                      {ledger.cashInHand < 0 && (
                        <Badge variant="negative" className="text-[10px] px-2 py-0">
                          ঘাটতি
                        </Badge>
                      )}
                    </div>
                    <p
                      className={`mt-1.5 text-xl font-bold sm:text-2xl tabular-nums-bn ${
                        ledger.cashInHand < 0
                          ? "text-[var(--negative)]"
                          : ledger.cashInHand > 0
                            ? "text-[var(--positive)]"
                            : ""
                      }`}
                    >
                      {formatTaka(ledger.cashInHand)}
                    </p>
                    <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                      {ledger.cashInHand < 0 ? "ফান্ডের চেয়ে বেশি খরচ হয়েছে" : "জমা − ফান্ড থেকে খরচ"}
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-4 sm:p-5">
                    <span className="text-xs font-medium text-[var(--muted-foreground)]">জনপ্রতি খরচ</span>
                    <p className="mt-1.5 text-xl font-bold sm:text-2xl tabular-nums-bn">
                      {formatTaka(ledger.perPersonAverage)}
                    </p>
                    <p className="mt-1 text-xs text-[var(--muted-foreground)] tabular-nums-bn">
                      {bundle.friends.length > 0
                        ? `${toBanglaNumber(bundle.friends.length)} জন বন্ধুর গড় ভাগ`
                        : "বন্ধু যোগ করলে গড় দেখাবে"}
                    </p>
                  </CardContent>
                </Card>
              </section>

              {budgetValue !== null && budgetValue > 0 && (
                <Card>
                  <CardContent className="p-4 sm:px-6 sm:py-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                      <span className="inline-flex items-center gap-1.5 font-bold">
                        <Target className="h-4 w-4 text-[var(--primary)]" />
                        ভ্রমণ বাজেট ({formatTaka(budgetValue)})
                      </span>
                      <span
                        className={`font-semibold tabular-nums-bn ${
                          budgetRemaining < 0
                            ? "text-[var(--negative)]"
                            : budgetPct >= 80
                              ? "text-amber-700"
                              : "text-[var(--positive)]"
                        }`}
                      >
                        {budgetRemaining < 0
                          ? `বাজেট অতিক্রম করেছে ${formatTaka(Math.abs(budgetRemaining))}`
                          : `বাজেট বাকি আছে ${formatTaka(budgetRemaining)} (${toBanglaNumber(
                              budgetPct
                            )}% ব্যবহৃত)`}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--secondary)]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          budgetRemaining < 0
                            ? "bg-[var(--negative)]"
                            : budgetPct >= 80
                              ? "bg-amber-500"
                              : "bg-[var(--primary)]"
                        }`}
                        style={{ width: `${budgetPct}%` }}
                      />
                    </div>
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardContent className="flex flex-col gap-4 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[var(--muted-foreground)]">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-[var(--primary)]" />
                        {formatBanglaDateRange(bundle.trip.start_date, bundle.trip.end_date)}
                      </span>
                      {bundle.trip.destination && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-[var(--primary)]" />
                          {bundle.trip.destination}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-2xl font-bold tracking-tight sm:text-3xl truncate">
                        {bundle.trip.title}
                      </h2>
                      <button
                        type="button"
                        aria-label="ভ্রমণ সম্পাদনা"
                        onClick={() => onEditTrip(bundle.trip)}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--secondary)] hover:text-[var(--foreground)] cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="ভ্রমণ মুছুন"
                        onClick={onDeleteTrip}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--negative-bg)] hover:text-[var(--negative)] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <Button type="button" onClick={onAddExpense}>
                      <Plus className="h-4 w-4" />
                      খরচ যোগ
                    </Button>
                    <Button type="button" variant="secondary" onClick={onAddContribution}>
                      <Coins className="h-4 w-4" />
                      টাকা জমা
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={onShareReport}>
                      <Share2 className="h-4 w-4" />
                      রিপোর্ট শেয়ার
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={onDownloadCsv}>
                      <Download className="h-4 w-4" />
                      CSV ডাউনলোড
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <div className="grid gap-6 xl:grid-cols-12 xl:items-start">
                <div className="xl:col-span-8 min-w-0">
                  <Tabs value={activeTab} onValueChange={(v) => onTabChange(v as TripInnerTab)}>
                    <TabsList>
                      <TabsTrigger value="expenses">খরচ</TabsTrigger>
                      <TabsTrigger value="contributions">জমা</TabsTrigger>
                      <TabsTrigger value="friends">বন্ধুরা</TabsTrigger>
                      <TabsTrigger value="balances">হিসাব</TabsTrigger>
                      <TabsTrigger value="checklist">চেকলিস্ট</TabsTrigger>
                      <TabsTrigger value="report">রিপোর্ট</TabsTrigger>
                    </TabsList>

                    <TabsContent value="expenses">
                      <ExpensesTab
                        expenses={bundle.expenses}
                        shares={bundle.shares}
                        friends={bundle.friends}
                        onAddExpense={onAddExpense}
                        onEditExpense={onEditExpense}
                        onDuplicateExpense={onDuplicateExpense}
                        onDeleteExpense={onDeleteExpense}
                      />
                    </TabsContent>

                    <TabsContent value="contributions">
                      <ContributionsTab
                        contributions={bundle.contributions}
                        friends={bundle.friends}
                        onAddContribution={onAddContribution}
                        onEditContribution={onEditContribution}
                        onDeleteContribution={onDeleteContribution}
                      />
                    </TabsContent>

                    <TabsContent value="friends">
                      <FriendsTab
                        friends={bundle.friends}
                        expenses={bundle.expenses}
                        shares={bundle.shares}
                        contributions={bundle.contributions}
                        settlements={bundle.settlements}
                        ledger={ledger}
                        onAddFriend={onAddFriend}
                        onEditFriend={onEditFriend}
                        onDeleteFriend={onDeleteFriend}
                      />
                    </TabsContent>

                    <TabsContent value="balances">
                      <BalancesTab
                        tripTitle={bundle.trip.title}
                        friends={bundle.friends}
                        settlements={bundle.settlements}
                        ledger={ledger}
                        onMarkSettled={onMarkSettled}
                        onDeleteSettlement={onDeleteSettlement}
                      />
                    </TabsContent>

                    <TabsContent value="checklist">
                      <ChecklistTab
                        items={bundle.checklist}
                        onAddItem={onAddChecklistItem}
                        onToggleItem={onToggleChecklistItem}
                        onDeleteItem={onDeleteChecklistItem}
                        onApplyPreset={onApplyChecklistPreset}
                      />
                    </TabsContent>

                    <TabsContent value="report">
                      <Suspense
                        fallback={
                          <Card>
                            <CardContent className="flex items-center justify-center py-12 gap-2 text-sm text-[var(--muted-foreground)]">
                              <Loader2 className="h-4 w-4 animate-spin text-[var(--primary)]" />
                              রিপোর্ট তৈরি হচ্ছে…
                            </CardContent>
                          </Card>
                        }
                      >
                        <ReportTab
                          expenses={bundle.expenses}
                          ledger={ledger}
                          onShareReport={onShareReport}
                          onDownloadCsv={onDownloadCsv}
                        />
                      </Suspense>
                    </TabsContent>
                  </Tabs>
                </div>

                <aside className="hidden xl:block xl:col-span-4 sticky top-20">
                  <FriendsSidebar
                    ledger={ledger}
                    onAddContribution={onAddContribution}
                    onAddFriend={onAddFriend}
                    onGoToBalances={() => onTabChange("balances")}
                  />
                </aside>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
