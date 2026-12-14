import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Calendar,
  Check,
  Coins,
  Compass,
  Download,
  HardDrive,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Share2,
  Sparkles,
  Target,
  Trash2,
  Wallet,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { ThemeToggleButton } from "@/components/ThemeToggleButton";
import { BackupSheet } from "@/components/dashboard/BackupSheet";
import { ContributionFormSheet } from "@/components/dashboard/ContributionFormSheet";
import { ExpenseFormSheet } from "@/components/dashboard/ExpenseFormSheet";
import { FriendFormSheet } from "@/components/dashboard/FriendFormSheet";
import { FriendsSidebar } from "@/components/dashboard/FriendsSidebar";
import { TripFormSheet } from "@/components/dashboard/TripFormSheet";
import { BalancesTab } from "@/components/dashboard/tabs/BalancesTab";
import { ChecklistTab } from "@/components/dashboard/tabs/ChecklistTab";
import { ContributionsTab } from "@/components/dashboard/tabs/ContributionsTab";
import { ExpensesTab } from "@/components/dashboard/tabs/ExpensesTab";
import { FriendsTab } from "@/components/dashboard/tabs/FriendsTab";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/contexts/ToastContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { APK_DOWNLOAD_FILENAME, APK_DOWNLOAD_URL, isNativeAndroidApp } from "@/lib/app-info";
import { computeTripLedger } from "@/lib/balances";
import { downloadTripCsv } from "@/lib/csv";
import { dataService } from "@/lib/data-service";
import type { ChecklistPresetKey } from "@/lib/device-store";
import { formatBanglaDateRange, formatTaka, toBanglaNumber } from "@/lib/format";
import type {
  ChecklistCategory,
  ExpenseCategory,
  SplitType,
  Trip,
  TripContribution,
  TripExpense,
  TripFriend,
} from "@/types/database";

const ReportTab = lazy(() =>
  import("@/components/dashboard/tabs/ReportTab").then((m) => ({ default: m.ReportTab }))
);
const ShareReportSheet = lazy(() =>
  import("@/components/dashboard/ShareReportSheet").then((m) => ({
    default: m.ShareReportSheet,
  }))
);

type DashboardTab = "expenses" | "contributions" | "friends" | "balances" | "checklist" | "report";

export function DashboardPage() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const isAndroid = isNativeAndroidApp();

  useDocumentTitle("ড্যাশবোর্ড — ভ্রমণ খাতা");

  const [activeTab, setActiveTab] = useState<DashboardTab>("expenses");
  const [tripSheetOpen, setTripSheetOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null);
  const [deleteTripOpen, setDeleteTripOpen] = useState(false);

  const [expenseSheetOpen, setExpenseSheetOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<TripExpense | null>(null);

  const [contribSheetOpen, setContribSheetOpen] = useState(false);
  const [editingContrib, setEditingContrib] = useState<TripContribution | null>(null);

  const [friendSheetOpen, setFriendSheetOpen] = useState(false);
  const [editingFriend, setEditingFriend] = useState<TripFriend | null>(null);

  const [shareSheetOpen, setShareSheetOpen] = useState(false);
  const [backupSheetOpen, setBackupSheetOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const tripsQuery = useQuery({
    queryKey: ["trips"],
    queryFn: () => dataService.listTrips(),
  });

  const friendNamesQuery = useQuery({
    queryKey: ["user-friend-names"],
    queryFn: () => dataService.listUserFriendNames(),
  });

  const trips = tripsQuery.data ?? [];
  const requestedTripId = searchParams.get("trip");

  const activeTripId = useMemo(() => {
    if (trips.length === 0) return null;
    if (requestedTripId && trips.some((t) => t.id === requestedTripId)) {
      return requestedTripId;
    }
    return trips[0].id;
  }, [trips, requestedTripId]);

  useEffect(() => {
    if (activeTripId && requestedTripId !== activeTripId) {
      setSearchParams({ trip: activeTripId }, { replace: true });
    }
  }, [activeTripId, requestedTripId, setSearchParams]);

  const bundleQuery = useQuery({
    queryKey: ["trip-bundle", activeTripId],
    queryFn: () => dataService.getTripBundle(activeTripId!),
    enabled: Boolean(activeTripId),
  });

  const bundle = bundleQuery.data ?? null;

  const ledger = useMemo(() => {
    if (!bundle) return null;
    return computeTripLedger({
      friends: bundle.friends,
      expenses: bundle.expenses,
      shares: bundle.shares,
      contributions: bundle.contributions,
      settlements: bundle.settlements,
    });
  }, [bundle]);

  const invalidateTripData = async (tripId?: string | null) => {
    await queryClient.invalidateQueries({ queryKey: ["trips"] });
    await queryClient.invalidateQueries({ queryKey: ["user-friend-names"] });
    if (tripId) {
      await queryClient.invalidateQueries({ queryKey: ["trip-bundle", tripId] });
    } else {
      await queryClient.invalidateQueries({ queryKey: ["trip-bundle"] });
    }
  };

  // Mutations
  const saveTripMutation = useMutation({
    mutationFn: async (values: {
      title: string;
      destination: string | null;
      start_date: string | null;
      end_date: string | null;
      budget: number | null;
      friendNames: string[];
    }) => {
      if (editingTrip) {
        return dataService.updateTrip(editingTrip.id, {
          title: values.title,
          destination: values.destination,
          start_date: values.start_date,
          end_date: values.end_date,
          budget: values.budget,
        });
      }
      return dataService.createTripWithFriends(values);
    },
    onSuccess: async (savedTrip) => {
      const wasEditing = Boolean(editingTrip);
      await invalidateTripData(savedTrip.id);
      setSearchParams({ trip: savedTrip.id });
      showToast(wasEditing ? "ভ্রমণের তথ্য আপডেট হয়েছে ✓" : "নতুন ভ্রমণ তৈরি হয়েছে ✓");
    },
  });

  const deleteTripMutation = useMutation({
    mutationFn: async (tripId: string) => {
      await dataService.deleteTrip(tripId);
    },
    onSuccess: async () => {
      setDeleteTripOpen(false);
      setSearchParams({});
      await invalidateTripData();
      showToast("ভ্রমণটি মুছে ফেলা হয়েছে");
    },
  });

  const saveExpenseMutation = useMutation({
    mutationFn: async (input: {
      expenseId?: string;
      title: string;
      place: string | null;
      category: ExpenseCategory;
      amount: number;
      paid_by: string;
      split_type: SplitType;
      spent_on: string;
      note: string | null;
      receipt_id?: string | null;
      foreign_amount?: number | null;
      foreign_currency?: string | null;
      exchange_rate?: number | null;
      shares: Array<{ friend_id: string; share_amount: number }>;
    }) => {
      if (!activeTripId) throw new Error("কোনো ভ্রমণ নির্বাচিত নেই।");
      return dataService.saveExpenseWithShares({
        ...input,
        tripId: activeTripId,
      });
    },
    onSuccess: async (_data, vars) => {
      await invalidateTripData(activeTripId);
      showToast(vars.expenseId ? "খরচ আপডেট হয়েছে ✓" : "খরচ সেভ হয়েছে ✓");
    },
  });

  const deleteExpenseMutation = useMutation({
    mutationFn: (expenseId: string) => dataService.deleteExpense(expenseId),
    onSuccess: async () => {
      await invalidateTripData(activeTripId);
      showToast("খরচটি মুছে ফেলা হয়েছে");
    },
  });

  const saveContributionMutation = useMutation({
    mutationFn: async (input: {
      contributionId?: string;
      friend_id: string;
      amount: number;
      received_on: string;
      note: string | null;
    }) => {
      if (!activeTripId) throw new Error("কোনো ভ্রমণ নির্বাচিত নেই।");
      return dataService.saveContribution({
        ...input,
        tripId: activeTripId,
      });
    },
    onSuccess: async (_data, vars) => {
      await invalidateTripData(activeTripId);
      showToast(vars.contributionId ? "জমার তথ্য আপডেট হয়েছে ✓" : "টাকা জমা সেভ হয়েছে ✓");
    },
  });

  const deleteContributionMutation = useMutation({
    mutationFn: (contributionId: string) => dataService.deleteContribution(contributionId),
    onSuccess: async () => {
      await invalidateTripData(activeTripId);
      showToast("জমার হিসাব মুছে ফেলা হয়েছে");
    },
  });

  const saveFriendMutation = useMutation({
    mutationFn: async (input: { name: string; phone: string | null }) => {
      if (!activeTripId) throw new Error("কোনো ভ্রমণ নির্বাচিত নেই।");
      if (editingFriend) {
        return dataService.updateFriend(editingFriend.id, input.name, input.phone);
      }
      return dataService.addFriend(activeTripId, input.name, input.phone);
    },
    onSuccess: async () => {
      const wasEditing = Boolean(editingFriend);
      await invalidateTripData(activeTripId);
      showToast(wasEditing ? "বন্ধুর তথ্য আপডেট হয়েছে ✓" : "বন্ধু যোগ হয়েছে ✓");
    },
  });

  const deleteFriendMutation = useMutation({
    mutationFn: (friendId: string) => dataService.deleteFriendSafely(friendId),
    onSuccess: async () => {
      await invalidateTripData(activeTripId);
      showToast("বন্ধুকে তালিকা থেকে সরানো হয়েছে");
    },
  });

  const settleMutation = useMutation({
    mutationFn: async (input: {
      from_friend_id: string | null;
      to_friend_id: string | null;
      amount: number;
      settled_on: string;
    }) => {
      if (!activeTripId) throw new Error("কোনো ভ্রমণ নির্বাচিত নেই।");
      return dataService.createSettlement({
        ...input,
        tripId: activeTripId,
      });
    },
    onSuccess: async () => {
      await invalidateTripData(activeTripId);
      showToast("পরিশোধ রেকর্ড করা হয়েছে ✓");
    },
  });

  const deleteSettlementMutation = useMutation({
    mutationFn: (settlementId: string) => dataService.deleteSettlement(settlementId),
    onSuccess: async () => {
      await invalidateTripData(activeTripId);
      showToast("পরিশোধের হিসাব বাতিল হয়েছে");
    },
  });

  const loadSampleMutation = useMutation({
    mutationFn: () => dataService.loadSampleTrip(),
    onSuccess: async (trip) => {
      await invalidateTripData(trip.id);
      setSearchParams({ trip: trip.id });
      showToast("নমুনা ভ্রমণ (কক্সবাজার ট্রিপ) যোগ হয়েছে ✓");
    },
  });

  const addChecklistMutation = useMutation({
    mutationFn: async (input: { title: string; category: ChecklistCategory }) => {
      if (!activeTripId) throw new Error("কোনো ভ্রমণ নির্বাচিত নেই।");
      return dataService.addChecklistItem(activeTripId, input.title, input.category);
    },
    onSuccess: async () => {
      await invalidateTripData(activeTripId);
    },
  });

  const toggleChecklistMutation = useMutation({
    mutationFn: (itemId: string) => dataService.toggleChecklistItem(itemId),
    onSuccess: async () => {
      await invalidateTripData(activeTripId);
    },
  });

  const deleteChecklistMutation = useMutation({
    mutationFn: (itemId: string) => dataService.deleteChecklistItem(itemId),
    onSuccess: async () => {
      await invalidateTripData(activeTripId);
    },
  });

  const applyChecklistPresetMutation = useMutation({
    mutationFn: async (presetKey: ChecklistPresetKey) => {
      if (!activeTripId) throw new Error("কোনো ভ্রমণ নির্বাচিত নেই।");
      return dataService.applyChecklistPreset(activeTripId, presetKey);
    },
    onSuccess: async (count) => {
      await invalidateTripData(activeTripId);
      if (count > 0) {
        showToast(`${toBanglaNumber(count)}টি চেকলিস্ট আইটেম যোগ হয়েছে ✓`);
      } else {
        showToast("এই তালিকার সব আইটেম আগে থেকেই যোগ করা আছে");
      }
    },
  });

  const handleDownloadCsv = async () => {
    if (!bundle) return;
    try {
      const mode = await downloadTripCsv(bundle);
      showToast(
        mode === "native-share"
          ? "CSV ফাইল শেয়ার অপশন খোলা হয়েছে ✓"
          : "CSV ফাইল ডাউনলোড হয়েছে ✓"
      );
    } catch {
      setActionError("CSV তৈরি করা যায়নি।");
    }
  };

  const budgetValue = bundle?.trip.budget ? Number(bundle.trip.budget) : null;
  const budgetPct =
    budgetValue && ledger ? Math.min(100, Math.round((ledger.totalExpenses / budgetValue) * 100)) : 0;
  const budgetRemaining =
    budgetValue && ledger ? Math.round(budgetValue - ledger.totalExpenses) : 0;

  return (
    <div className="min-h-screen pb-24 md:pb-12">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)]/80 bg-[var(--card)]/90 backdrop-blur-md no-print">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            {isAndroid ? (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm">
                <Wallet className="h-5 w-5" />
              </div>
            ) : (
              <Link
                to="/"
                title="হোম পাতা"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm"
              >
                <Wallet className="h-5 w-5" />
              </Link>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold leading-tight truncate">ভ্রমণ খাতা</span>
                <Badge variant="outline" className="hidden sm:inline-flex text-[10px] px-2 py-0">
                  অফলাইন
                </Badge>
              </div>
              <span className="block text-xs text-[var(--muted-foreground)] truncate">
                এই ডিভাইসে সংরক্ষিত
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggleButton />
            {!isAndroid && (
              <Button asChild type="button" variant="outline" size="sm" className="hidden sm:inline-flex">
                <a href={APK_DOWNLOAD_URL} download={APK_DOWNLOAD_FILENAME}>
                  <Download className="h-4 w-4" />
                  <span>APK</span>
                </a>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setBackupSheetOpen(true)}
            >
              <HardDrive className="h-4 w-4" />
              <span>ব্যাকআপ</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] space-y-6 px-4 pt-6 sm:px-6 lg:px-8">
        {/* Top section */}
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <span className="inline-block text-xs font-bold tracking-wide text-[var(--primary)]">
              হিসাবখাতা
            </span>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              ভ্রমণের হিসাব রাখুন
            </h1>
            <p className="text-sm text-[var(--muted-foreground)] sm:text-base">
              কোথায় কত খরচ হলো আর বন্ধুরা কে কত দিল—সব দেখুন এক নজরে।
            </p>
          </div>
          <Button
            type="button"
            onClick={() => {
              setEditingTrip(null);
              setTripSheetOpen(true);
            }}
            className="w-full sm:w-auto shrink-0"
          >
            <Plus className="h-4 w-4" />
            নতুন ভ্রমণ
          </Button>
        </section>

        {actionError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-[var(--negative-bg)] px-4 py-3 text-sm text-[var(--negative)]"
          >
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="text-xs font-bold underline cursor-pointer"
            >
              বন্ধ
            </button>
          </div>
        )}

        {/* Loading / Error / Empty trips states */}
        {tripsQuery.isLoading ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16 gap-3">
              <Loader2 className="h-7 w-7 animate-spin text-[var(--primary)]" />
              <p className="font-medium">হিসাবখাতা খোলা হচ্ছে…</p>
            </CardContent>
          </Card>
        ) : tripsQuery.isError ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-14 text-center gap-4">
              <AlertTriangle className="h-8 w-8 text-[var(--negative)]" />
              <p className="font-bold">ভ্রমণের তালিকা লোড করা যায়নি</p>
              <Button type="button" onClick={() => tripsQuery.refetch()}>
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
                  কোথায় ঘুরতে যাচ্ছেন এবং সাথে কোন কোন বন্ধু আছে তা লিখে প্রথম ভ্রমণের খাতা
                  খুলুন। সব তথ্য কেবল এই ডিভাইসেই জমা থাকবে।
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Button
                  type="button"
                  size="lg"
                  onClick={() => {
                    setEditingTrip(null);
                    setTripSheetOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" />
                  নতুন ভ্রমণ তৈরি করুন
                </Button>
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  disabled={loadSampleMutation.isPending}
                  onClick={() => loadSampleMutation.mutate()}
                >
                  <Sparkles className="h-4 w-4" />
                  নমুনা ভ্রমণ দেখুন
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Trip Switcher */}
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
                      onClick={() => setSearchParams({ trip: trip.id })}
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

            {/* Active Trip Content */}
            {bundleQuery.isLoading ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-16 gap-3">
                  <Loader2 className="h-7 w-7 animate-spin text-[var(--primary)]" />
                  <p className="font-medium">হিসাবখাতা খোলা হচ্ছে…</p>
                </CardContent>
              </Card>
            ) : bundleQuery.isError ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-14 text-center gap-4">
                  <AlertTriangle className="h-8 w-8 text-[var(--negative)]" />
                  <p className="font-bold">ভ্রমণের তথ্য লোড করতে সমস্যা হয়েছে।</p>
                  <Button type="button" onClick={() => bundleQuery.refetch()}>
                    <RefreshCw className="h-4 w-4" />
                    আবার চেষ্টা করুন
                  </Button>
                </CardContent>
              </Card>
            ) : !bundle || !ledger ? (
              <Card>
                <CardContent className="py-14 text-center space-y-3">
                  <p className="text-lg font-bold">এই ভ্রমণটি পাওয়া যায়নি।</p>
                  <Button type="button" variant="outline" onClick={() => setSearchParams({})}>
                    অন্য ভ্রমণ দেখুন
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-6">
                {/* 4 Summary Cards */}
                <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                  <Card>
                    <CardContent className="p-4 sm:p-5">
                      <span className="text-xs font-medium text-[var(--muted-foreground)]">
                        মোট খরচ
                      </span>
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
                      <span className="text-xs font-medium text-[var(--muted-foreground)]">
                        বন্ধুদের জমা
                      </span>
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
                        <span className="text-xs font-medium text-[var(--muted-foreground)]">
                          হাতে আছে
                        </span>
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
                        {ledger.cashInHand < 0
                          ? "ফান্ডের চেয়ে বেশি খরচ হয়েছে"
                          : "জমা − ফান্ড থেকে খরচ"}
                      </p>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="p-4 sm:p-5">
                      <span className="text-xs font-medium text-[var(--muted-foreground)]">
                        জনপ্রতি খরচ
                      </span>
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

                {/* Optional Budget Progress Bar */}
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

                {/* Trip Header Card */}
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
                          onClick={() => {
                            setEditingTrip(bundle.trip);
                            setTripSheetOpen(true);
                          }}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--secondary)] hover:text-[var(--foreground)] cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label="ভ্রমণ মুছুন"
                          onClick={() => setDeleteTripOpen(true)}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--negative-bg)] hover:text-[var(--negative)] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <Button
                        type="button"
                        onClick={() => {
                          setEditingExpense(null);
                          setExpenseSheetOpen(true);
                        }}
                      >
                        <Plus className="h-4 w-4" />
                        খরচ যোগ
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          setEditingContrib(null);
                          setContribSheetOpen(true);
                        }}
                      >
                        <Coins className="h-4 w-4" />
                        টাকা জমা
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setShareSheetOpen(true)}
                      >
                        <Share2 className="h-4 w-4" />
                        রিপোর্ট শেয়ার
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void handleDownloadCsv()}
                      >
                        <Download className="h-4 w-4" />
                        CSV ডাউনলোড
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                {/* Desktop 2-column (tabs/expenses left wider, friends/contributions right) */}
                <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
                  <div className="lg:col-span-8 min-w-0">
                    <Tabs
                      value={activeTab}
                      onValueChange={(val) => setActiveTab(val as DashboardTab)}
                    >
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
                          onAddExpense={() => {
                            setEditingExpense(null);
                            setExpenseSheetOpen(true);
                          }}
                          onEditExpense={(exp) => {
                            setEditingExpense(exp);
                            setExpenseSheetOpen(true);
                          }}
                          onDeleteExpense={async (id) => {
                            try {
                              await deleteExpenseMutation.mutateAsync(id);
                            } catch (err) {
                              setActionError(
                                err instanceof Error ? err.message : "খরচ মুছে ফেলা যায়নি।"
                              );
                            }
                          }}
                        />
                      </TabsContent>

                      <TabsContent value="contributions">
                        <ContributionsTab
                          contributions={bundle.contributions}
                          friends={bundle.friends}
                          onAddContribution={() => {
                            setEditingContrib(null);
                            setContribSheetOpen(true);
                          }}
                          onEditContribution={(item) => {
                            setEditingContrib(item);
                            setContribSheetOpen(true);
                          }}
                          onDeleteContribution={async (id) => {
                            try {
                              await deleteContributionMutation.mutateAsync(id);
                            } catch (err) {
                              setActionError(
                                err instanceof Error ? err.message : "জমা মুছে ফেলা যায়নি।"
                              );
                            }
                          }}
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
                          onAddFriend={() => {
                            setEditingFriend(null);
                            setFriendSheetOpen(true);
                          }}
                          onEditFriend={(friend) => {
                            setEditingFriend(friend);
                            setFriendSheetOpen(true);
                          }}
                          onDeleteFriend={async (friendId) => {
                            try {
                              await deleteFriendMutation.mutateAsync(friendId);
                            } catch (err) {
                              setActionError(
                                err instanceof Error ? err.message : "বন্ধু মুছে ফেলা যায়নি।"
                              );
                            }
                          }}
                        />
                      </TabsContent>

                      <TabsContent value="balances">
                        <BalancesTab
                          tripTitle={bundle.trip.title}
                          friends={bundle.friends}
                          settlements={bundle.settlements}
                          ledger={ledger}
                          onMarkSettled={async (input) => {
                            try {
                              await settleMutation.mutateAsync(input);
                            } catch (err) {
                              setActionError(
                                err instanceof Error ? err.message : "পরিশোধ সংরক্ষণ করা যায়নি।"
                              );
                            }
                          }}
                          onDeleteSettlement={async (id) => {
                            try {
                              await deleteSettlementMutation.mutateAsync(id);
                            } catch (err) {
                              setActionError(
                                err instanceof Error ? err.message : "হিসাব মুছে ফেলা যায়নি।"
                              );
                            }
                          }}
                        />
                      </TabsContent>

                      <TabsContent value="checklist">
                        <ChecklistTab
                          items={bundle.checklist}
                          onAddItem={async (title, category) => {
                            await addChecklistMutation.mutateAsync({ title, category });
                          }}
                          onToggleItem={async (itemId) => {
                            await toggleChecklistMutation.mutateAsync(itemId);
                          }}
                          onDeleteItem={async (itemId) => {
                            await deleteChecklistMutation.mutateAsync(itemId);
                          }}
                          onApplyPreset={async (presetKey) => {
                            await applyChecklistPresetMutation.mutateAsync(presetKey);
                          }}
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
                            onShareReport={() => setShareSheetOpen(true)}
                            onDownloadCsv={() => void handleDownloadCsv()}
                          />
                        </Suspense>
                      </TabsContent>
                    </Tabs>
                  </div>

                  <aside className="hidden lg:block lg:col-span-4 sticky top-20">
                    <FriendsSidebar
                      ledger={ledger}
                      onAddContribution={() => {
                        setEditingContrib(null);
                        setContribSheetOpen(true);
                      }}
                      onAddFriend={() => {
                        setEditingFriend(null);
                        setFriendSheetOpen(true);
                      }}
                      onGoToBalances={() => setActiveTab("balances")}
                    />
                  </aside>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Mobile sticky bottom bar */}
      {bundle && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--card)]/95 px-4 py-3 backdrop-blur-md md:hidden no-print">
          <div className="mx-auto grid max-w-md grid-cols-2 gap-2.5">
            <Button
              type="button"
              className="w-full"
              onClick={() => {
                setEditingExpense(null);
                setExpenseSheetOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              খরচ যোগ
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              onClick={() => {
                setEditingContrib(null);
                setContribSheetOpen(true);
              }}
            >
              <Coins className="h-4 w-4" />
              টাকা জমা
            </Button>
          </div>
        </div>
      )}

      {/* Sheets / Modals */}
      <TripFormSheet
        open={tripSheetOpen}
        onOpenChange={setTripSheetOpen}
        editingTrip={editingTrip}
        suggestedFriendNames={friendNamesQuery.data ?? []}
        onSave={async (values) => {
          await saveTripMutation.mutateAsync(values);
        }}
      />

      <BackupSheet
        open={backupSheetOpen}
        onOpenChange={setBackupSheetOpen}
        onDataChanged={async () => {
          await invalidateTripData();
        }}
      />

      {bundle && (
        <>
          <ExpenseFormSheet
            open={expenseSheetOpen}
            onOpenChange={setExpenseSheetOpen}
            friends={bundle.friends}
            editingExpense={editingExpense}
            editingShares={bundle.shares}
            onOpenAddFriend={() => {
              setEditingFriend(null);
              setFriendSheetOpen(true);
            }}
            onSave={async (input) => {
              await saveExpenseMutation.mutateAsync(input);
            }}
          />

          <ContributionFormSheet
            open={contribSheetOpen}
            onOpenChange={setContribSheetOpen}
            friends={bundle.friends}
            editingContribution={editingContrib}
            onOpenAddFriend={() => {
              setEditingFriend(null);
              setFriendSheetOpen(true);
            }}
            onSave={async (input) => {
              await saveContributionMutation.mutateAsync(input);
            }}
          />

          <FriendFormSheet
            open={friendSheetOpen}
            onOpenChange={setFriendSheetOpen}
            existingFriends={bundle.friends}
            editingFriend={editingFriend}
            onSave={async (input) => {
              await saveFriendMutation.mutateAsync(input);
            }}
          />

          {ledger && shareSheetOpen && (
            <Suspense fallback={null}>
              <ShareReportSheet
                open={shareSheetOpen}
                onOpenChange={setShareSheetOpen}
                bundle={bundle}
                ledger={ledger}
              />
            </Suspense>
          )}

          <ConfirmDialog
            open={deleteTripOpen}
            onOpenChange={setDeleteTripOpen}
            title="পুরো ভ্রমণটি মুছে ফেলবেন?"
            description={`“${bundle.trip.title}” ভ্রমণের সব খরচ, জমা ও হিসাব স্থায়ীভাবে মুছে যাবে।`}
            loading={deleteTripMutation.isPending}
            onConfirm={async () => {
              await deleteTripMutation.mutateAsync(bundle.trip.id);
            }}
          />
        </>
      )}
    </div>
  );
}
