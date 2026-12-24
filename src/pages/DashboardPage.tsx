import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, Loader2, Settings2 } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import {
  DesktopAppRail,
  MobileBottomNav,
  QuickAddMenuSheet,
  type AppSection,
} from "@/components/AppNavigation";
import { ThemeToggleButton } from "@/components/ThemeToggleButton";
import { ZubroLogo } from "@/components/ZubroLogo";
import { ContributionFormSheet } from "@/components/dashboard/ContributionFormSheet";
import { ExpenseFormSheet } from "@/components/dashboard/ExpenseFormSheet";
import { FriendFormSheet } from "@/components/dashboard/FriendFormSheet";
import { TripFormSheet } from "@/components/dashboard/TripFormSheet";
import { TripsWorkspace, type TripInnerTab } from "@/components/dashboard/TripsWorkspace";
import { BreakdownBatchSheet } from "@/components/personal/BreakdownBatchSheet";
import { PersonalHomeView } from "@/components/personal/PersonalHomeView";
import { PersonalTransactionSheet } from "@/components/personal/PersonalTransactionSheet";
import { QuickBalanceModal } from "@/components/personal/QuickBalanceModal";
import { SettingsSheet } from "@/components/personal/SettingsSheet";
import { WalletManagementSheet } from "@/components/personal/WalletManagementSheet";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { usePreferences } from "@/contexts/PreferencesContext";
import { useToast } from "@/contexts/ToastContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { APP_NAME, isNativeAndroidApp } from "@/lib/app-info";
import { computeTripLedger } from "@/lib/balances";
import { downloadTripCsv } from "@/lib/csv";
import { dataService } from "@/lib/data-service";
import type { ChecklistPresetKey } from "@/lib/device-store";
import { todayIsoDate, toBanglaNumber } from "@/lib/format";
import {
  computeBreakdownSummaries,
  computeBudgetStatuses,
  computePersonalSummary,
  getCurrentMonthPrefix,
  type BreakdownBatchSummary,
} from "@/lib/personal-ledger";
import type {
  ChecklistCategory,
  ExpenseCategory,
  PersonalTransaction,
  PersonalTransactionKind,
  SplitType,
  Trip,
  TripContribution,
  TripExpense,
  TripFriend,
} from "@/types/database";

const ShareReportSheet = lazy(() =>
  import("@/components/dashboard/ShareReportSheet").then((m) => ({
    default: m.ShareReportSheet,
  }))
);
const PlannerView = lazy(() =>
  import("@/components/personal/PlannerView").then((m) => ({ default: m.PlannerView }))
);
const ReportsOverviewView = lazy(() =>
  import("@/components/personal/ReportsOverviewView").then((m) => ({
    default: m.ReportsOverviewView,
  }))
);

function parseSectionParam(raw: string | null, hasTripParam: boolean): AppSection {
  if (raw === "personal" || raw === "trips" || raw === "planner" || raw === "reports") {
    return raw;
  }
  return hasTripParam ? "trips" : "personal";
}

export function DashboardPage() {
  const { showToast } = useToast();
  const { hideBalances, toggleHideBalances, t } = usePreferences();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const isAndroid = isNativeAndroidApp();

  useDocumentTitle("ড্যাশবোর্ড — Zubro Cost");

  const activeSection = useMemo(
    () => parseSectionParam(searchParams.get("view"), Boolean(searchParams.get("trip"))),
    [searchParams]
  );

  // Shared App Modals
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [backupSheetOpen, setBackupSheetOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Personal Modals
  const [ptxSheetOpen, setPtxSheetOpen] = useState(false);
  const [ptxInitialKind, setPtxInitialKind] = useState<PersonalTransactionKind>("expense");
  const [ptxInitialBreakdownId, setPtxInitialBreakdownId] = useState<string | null>(null);
  const [ptxInitialWalletId, setPtxInitialWalletId] = useState<string | null>(null);
  const [editingPtx, setEditingPtx] = useState<PersonalTransaction | null>(null);
  const [duplicatingPtx, setDuplicatingPtx] = useState<PersonalTransaction | null>(null);

  const [walletSheetOpen, setWalletSheetOpen] = useState(false);
  const [denomSheetOpen, setDenomSheetOpen] = useState(false);
  const [breakdownSheetOpen, setBreakdownSheetOpen] = useState(false);
  const [inspectingBatch, setInspectingBatch] = useState<BreakdownBatchSummary | null>(null);

  // Trips Workspace State
  const [tripInnerTab, setTripInnerTab] = useState<TripInnerTab>("expenses");
  const [tripSheetOpen, setTripSheetOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null);
  const [deleteTripOpen, setDeleteTripOpen] = useState(false);

  const [expenseSheetOpen, setExpenseSheetOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<TripExpense | null>(null);
  const [duplicatingExpense, setDuplicatingExpense] = useState<TripExpense | null>(null);

  const [contribSheetOpen, setContribSheetOpen] = useState(false);
  const [editingContrib, setEditingContrib] = useState<TripContribution | null>(null);

  const [friendSheetOpen, setFriendSheetOpen] = useState(false);
  const [editingFriend, setEditingFriend] = useState<TripFriend | null>(null);
  const [shareSheetOpen, setShareSheetOpen] = useState(false);

  // Queries
  const personalQuery = useQuery({
    queryKey: ["personal-bundle"],
    queryFn: () => dataService.getPersonalBundle(),
  });

  const tripsQuery = useQuery({
    queryKey: ["trips"],
    queryFn: () => dataService.listTrips(),
  });

  const allTripExpensesQuery = useQuery({
    queryKey: ["all-trip-expenses"],
    queryFn: () => dataService.listAllTripExpenses(),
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

  const setActiveSection = (section: AppSection, explicitTripId?: string | null) => {
    if (section === "trips") {
      const tid = explicitTripId ?? activeTripId;
      setSearchParams(tid ? { view: "trips", trip: tid } : { view: "trips" });
    } else {
      setSearchParams({ view: section });
    }
  };

  useEffect(() => {
    if (activeSection === "trips" && activeTripId && requestedTripId !== activeTripId) {
      setSearchParams({ view: "trips", trip: activeTripId }, { replace: true });
    }
  }, [activeSection, activeTripId, requestedTripId, setSearchParams]);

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

  // Personal derived calculations
  const personalBundle = personalQuery.data;
  const currentMonth = getCurrentMonthPrefix();
  const today = todayIsoDate();

  const personalSummary = useMemo(() => {
    if (!personalBundle) {
      return computePersonalSummary([], [], currentMonth, today);
    }
    return computePersonalSummary(
      personalBundle.wallets,
      personalBundle.transactions,
      currentMonth,
      today,
      personalBundle.customCategories
    );
  }, [personalBundle, currentMonth, today]);

  const breakdownSummaries = useMemo(() => {
    if (!personalBundle) return [];
    return computeBreakdownSummaries(
      personalBundle.breakdowns,
      personalBundle.transactions,
      personalBundle.wallets
    );
  }, [personalBundle]);

  const budgetStatuses = useMemo(() => {
    if (!personalBundle) return [];
    return computeBudgetStatuses(
      personalBundle.budgets,
      personalBundle.transactions,
      currentMonth,
      undefined,
      personalBundle.customCategories
    );
  }, [personalBundle, currentMonth]);

  const overallBudgetStatus = budgetStatuses.find((b) => b.budget.category === "all") ?? null;

  const upcomingBillsCount = useMemo(() => {
    if (!personalBundle) return 0;
    const limitDate = new Date();
    limitDate.setDate(limitDate.getDate() + 3);
    const limitIso = limitDate.toISOString().slice(0, 10);
    return personalBundle.bills.filter((b) => b.active && b.next_due_on <= limitIso).length;
  }, [personalBundle]);

  const invalidateAllData = async (tripId?: string | null) => {
    await queryClient.invalidateQueries({ queryKey: ["personal-bundle"] });
    await queryClient.invalidateQueries({ queryKey: ["trips"] });
    await queryClient.invalidateQueries({ queryKey: ["all-trip-expenses"] });
    await queryClient.invalidateQueries({ queryKey: ["user-friend-names"] });
    if (tripId) {
      await queryClient.invalidateQueries({ queryKey: ["trip-bundle", tripId] });
    } else {
      await queryClient.invalidateQueries({ queryKey: ["trip-bundle"] });
    }
  };

  // Trip Mutations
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
      await invalidateAllData(savedTrip.id);
      setActiveSection("trips", savedTrip.id);
      showToast(wasEditing ? "ভ্রমণের তথ্য আপডেট হয়েছে ✓" : "নতুন ভ্রমণ তৈরি হয়েছে ✓");
    },
  });

  const deleteTripMutation = useMutation({
    mutationFn: (tripId: string) => dataService.deleteTrip(tripId),
    onSuccess: async () => {
      setDeleteTripOpen(false);
      await invalidateAllData();
      setSearchParams({ view: "trips" });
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
      wallet_id?: string | null;
      shares: Array<{ friend_id: string; share_amount: number }>;
    }) => {
      if (!activeTripId) throw new Error("কোনো ভ্রমণ নির্বাচিত নেই।");
      return dataService.saveExpenseWithShares({ ...input, tripId: activeTripId });
    },
    onSuccess: async (_data, vars) => {
      await invalidateAllData(activeTripId);
      showToast(vars.expenseId ? "খরচ আপডেট হয়েছে ✓" : "খরচ সেভ হয়েছে ✓");
    },
  });

  const deleteExpenseMutation = useMutation({
    mutationFn: (expenseId: string) => dataService.deleteExpense(expenseId),
    onSuccess: async (snap) => {
      await invalidateAllData(activeTripId);
      showToast("খরচটি মুছে ফেলা হয়েছে", {
        variant: "info",
        action: snap
          ? {
              label: "ফিরিয়ে আনুন",
              onClick: async () => {
                await dataService.restoreExpense(snap);
                await invalidateAllData(activeTripId);
                showToast("খরচটি ফিরিয়ে আনা হয়েছে ✓");
              },
            }
          : undefined,
      });
    },
  });

  const saveContributionMutation = useMutation({
    mutationFn: async (input: {
      contributionId?: string;
      friend_id: string;
      amount: number;
      received_on: string;
      note: string | null;
      wallet_id?: string | null;
    }) => {
      if (!activeTripId) throw new Error("কোনো ভ্রমণ নির্বাচিত নেই।");
      return dataService.saveContribution({ ...input, tripId: activeTripId });
    },
    onSuccess: async (_data, vars) => {
      await invalidateAllData(activeTripId);
      showToast(vars.contributionId ? "জমার তথ্য আপডেট হয়েছে ✓" : "টাকা জমা সেভ হয়েছে ✓");
    },
  });

  const deleteContributionMutation = useMutation({
    mutationFn: (contributionId: string) => dataService.deleteContribution(contributionId),
    onSuccess: async (snap) => {
      await invalidateAllData(activeTripId);
      showToast("জমার হিসাব মুছে ফেলা হয়েছে", {
        variant: "info",
        action: snap
          ? {
              label: "ফিরিয়ে আনুন",
              onClick: async () => {
                await dataService.restoreContribution(snap);
                await invalidateAllData(activeTripId);
                showToast("জমা ফিরিয়ে আনা হয়েছে ✓");
              },
            }
          : undefined,
      });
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
      await invalidateAllData(activeTripId);
      showToast(wasEditing ? "বন্ধুর তথ্য আপডেট হয়েছে ✓" : "বন্ধু যোগ হয়েছে ✓");
    },
  });

  const deleteFriendMutation = useMutation({
    mutationFn: (friendId: string) => dataService.deleteFriendSafely(friendId),
    onSuccess: async () => {
      await invalidateAllData(activeTripId);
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
      return dataService.createSettlement({ ...input, tripId: activeTripId });
    },
    onSuccess: async () => {
      await invalidateAllData(activeTripId);
      showToast("পরিশোধ রেকর্ড করা হয়েছে ✓");
    },
  });

  const deleteSettlementMutation = useMutation({
    mutationFn: (settlementId: string) => dataService.deleteSettlement(settlementId),
    onSuccess: async () => {
      await invalidateAllData(activeTripId);
      showToast("পরিশোধের হিসাব বাতিল হয়েছে");
    },
  });

  const loadSampleMutation = useMutation({
    mutationFn: () => dataService.loadSampleTrip(),
    onSuccess: async (trip) => {
      await invalidateAllData(trip.id);
      setActiveSection("trips", trip.id);
      showToast("নমুনা ভ্রমণ (কক্সবাজার ট্রিপ) যোগ হয়েছে ✓");
    },
  });

  const addChecklistMutation = useMutation({
    mutationFn: async (input: { title: string; category: ChecklistCategory }) => {
      if (!activeTripId) throw new Error("কোনো ভ্রমণ নির্বাচিত নেই।");
      return dataService.addChecklistItem(activeTripId, input.title, input.category);
    },
    onSuccess: async () => {
      await invalidateAllData(activeTripId);
    },
  });

  const toggleChecklistMutation = useMutation({
    mutationFn: (itemId: string) => dataService.toggleChecklistItem(itemId),
    onSuccess: async () => {
      await invalidateAllData(activeTripId);
    },
  });

  const deleteChecklistMutation = useMutation({
    mutationFn: (itemId: string) => dataService.deleteChecklistItem(itemId),
    onSuccess: async () => {
      await invalidateAllData(activeTripId);
    },
  });

  const applyChecklistPresetMutation = useMutation({
    mutationFn: async (presetKey: ChecklistPresetKey) => {
      if (!activeTripId) throw new Error("কোনো ভ্রমণ নির্বাচিত নেই।");
      return dataService.applyChecklistPreset(activeTripId, presetKey);
    },
    onSuccess: async (count) => {
      await invalidateAllData(activeTripId);
      if (count > 0) {
        showToast(`${toBanglaNumber(count)}টি চেকলিস্ট আইটেম যোগ হয়েছে ✓`);
      } else {
        showToast("এই তালিকার সব আইটেম আগে থেকেই যোগ করা আছে");
      }
    },
  });

  const handleDownloadTripCsv = async () => {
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

  const openPersonalTxModal = (
    kind: PersonalTransactionKind,
    opts?: { breakdownId?: string | null; walletId?: string | null }
  ) => {
    setEditingPtx(null);
    setDuplicatingPtx(null);
    setPtxInitialKind(kind);
    setPtxInitialBreakdownId(opts?.breakdownId ?? null);
    setPtxInitialWalletId(opts?.walletId ?? null);
    setPtxSheetOpen(true);
  };

  return (
    <div className="min-h-screen pb-24 lg:pb-12">
      {/* Minimal Clean App Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)]/70 bg-[var(--card)]/90 backdrop-blur-md no-print">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5 min-w-0">
            {isAndroid ? (
              <ZubroLogo className="h-9 w-9 shrink-0 rounded-xl shadow-sm" />
            ) : (
              <Link to="/" title="হোম পাতা" className="shrink-0">
                <ZubroLogo className="h-9 w-9 rounded-xl shadow-sm" />
              </Link>
            )}
            <span className="text-base font-bold leading-tight truncate">{APP_NAME}</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={hideBalances ? t("ব্যালেন্স দেখান", "Show balances") : t("ব্যালেন্স লুকান", "Hide balances")}
              title={hideBalances ? t("ব্যালেন্স দেখান", "Show balances") : t("ব্যালেন্স লুকান", "Hide balances")}
              onClick={toggleHideBalances}
              className="h-9 w-9 p-0 rounded-xl"
            >
              {hideBalances ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
            <ThemeToggleButton />
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={t("সেটিংস ও ব্যাকআপ", "Settings & Backup")}
              onClick={() => setBackupSheetOpen(true)}
              className="h-9 rounded-xl px-2.5 sm:px-3"
            >
              <Settings2 className="h-4 w-4" />
              <span className="hidden sm:inline">{t("সেটিংস", "Settings")}</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1440px] items-start gap-6 px-4 pt-6 sm:px-6 lg:px-8">
        <DesktopAppRail
          activeSection={activeSection}
          onChangeSection={(sec) => setActiveSection(sec)}
          onOpenQuickAdd={() => setQuickAddOpen(true)}
        />

        <main className="min-w-0 flex-1 space-y-6">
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

          {activeSection === "personal" && (
            <PersonalHomeView
              summary={personalSummary}
              breakdowns={breakdownSummaries}
              transactions={personalBundle?.transactions ?? []}
              customCategories={personalBundle?.customCategories ?? []}
              overallBudgetStatus={overallBudgetStatus}
              upcomingBillsCount={upcomingBillsCount}
              onAddTx={(kind, wId) => openPersonalTxModal(kind, { walletId: wId ?? null })}
              onEditTx={(tx) => {
                setDuplicatingPtx(null);
                setEditingPtx(tx);
                setPtxInitialKind(tx.kind);
                setPtxSheetOpen(true);
              }}
              onDuplicateTx={(tx) => {
                setEditingPtx(null);
                setDuplicatingPtx(tx);
                setPtxInitialKind(tx.kind);
                setPtxSheetOpen(true);
              }}
              onDeleteTx={async (txId) => {
                const snap = await dataService.deletePersonalTransaction(txId);
                await invalidateAllData();
                showToast("লেনদেন মুছে ফেলা হয়েছে", {
                  variant: "info",
                  action: snap
                    ? {
                        label: "ফিরিয়ে আনুন",
                        onClick: async () => {
                          await dataService.restorePersonalTransaction(snap);
                          await invalidateAllData();
                          showToast("লেনদেন ফিরিয়ে আনা হয়েছে ✓");
                        },
                      }
                    : undefined,
                });
              }}
              onOpenWallets={() => setWalletSheetOpen(true)}
              onOpenQuickBalance={() => setDenomSheetOpen(true)}
              onOpenNewBreakdown={() => {
                setInspectingBatch(null);
                setBreakdownSheetOpen(true);
              }}
              onInspectBreakdown={(item) => {
                setInspectingBatch(item);
                setBreakdownSheetOpen(true);
              }}
              onAddExpenseToBreakdown={(batchId, targetWId) =>
                openPersonalTxModal("expense", { breakdownId: batchId, walletId: targetWId })
              }
              onLoadSamplePersonal={async () => {
                await dataService.loadSamplePersonalData();
                await invalidateAllData();
                showToast("নমুনা পকেট ও ভাঙানো হিসাব যোগ হয়েছে ✓");
              }}
              onGoToPlanner={() => setActiveSection("planner")}
            />
          )}

          {activeSection === "trips" && (
            <TripsWorkspace
              trips={trips}
              tripsLoading={tripsQuery.isLoading}
              tripsError={tripsQuery.isError}
              onRefetchTrips={() => void tripsQuery.refetch()}
              activeTripId={activeTripId}
              onSelectTrip={(id) => setActiveSection("trips", id)}
              bundle={bundle}
              bundleLoading={bundleQuery.isLoading}
              bundleError={bundleQuery.isError}
              onRefetchBundle={() => void bundleQuery.refetch()}
              ledger={ledger}
              activeTab={tripInnerTab}
              onTabChange={setTripInnerTab}
              onNewTrip={() => {
                setEditingTrip(null);
                setTripSheetOpen(true);
              }}
              onEditTrip={(trip) => {
                setEditingTrip(trip);
                setTripSheetOpen(true);
              }}
              onDeleteTrip={() => setDeleteTripOpen(true)}
              onLoadSampleTrip={() => loadSampleMutation.mutate()}
              sampleLoading={loadSampleMutation.isPending}
              onAddExpense={() => {
                setEditingExpense(null);
                setDuplicatingExpense(null);
                setExpenseSheetOpen(true);
              }}
              onEditExpense={(exp) => {
                setDuplicatingExpense(null);
                setEditingExpense(exp);
                setExpenseSheetOpen(true);
              }}
              onDuplicateExpense={(exp) => {
                setEditingExpense(null);
                setDuplicatingExpense(exp);
                setExpenseSheetOpen(true);
              }}
              onDeleteExpense={async (id) => {
                try {
                  await deleteExpenseMutation.mutateAsync(id);
                } catch (err) {
                  setActionError(err instanceof Error ? err.message : "খরচ মুছে ফেলা যায়নি।");
                }
              }}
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
                  setActionError(err instanceof Error ? err.message : "জমা মুছে ফেলা যায়নি।");
                }
              }}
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
                  setActionError(err instanceof Error ? err.message : "বন্ধু মুছে ফেলা যায়নি।");
                }
              }}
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
                  setActionError(err instanceof Error ? err.message : "হিসাব মুছে ফেলা যায়নি।");
                }
              }}
              onAddChecklistItem={async (title, category) => {
                await addChecklistMutation.mutateAsync({ title, category });
              }}
              onToggleChecklistItem={async (itemId) => {
                await toggleChecklistMutation.mutateAsync(itemId);
              }}
              onDeleteChecklistItem={async (itemId) => {
                await deleteChecklistMutation.mutateAsync(itemId);
              }}
              onApplyChecklistPreset={async (presetKey) => {
                await applyChecklistPresetMutation.mutateAsync(presetKey);
              }}
              onShareReport={() => setShareSheetOpen(true)}
              onDownloadCsv={() => void handleDownloadTripCsv()}
            />
          )}

          {activeSection === "planner" && personalBundle && (
            <Suspense
              fallback={
                <Card>
                  <CardContent className="flex items-center justify-center py-14 gap-2 text-sm text-[var(--muted-foreground)]">
                    <Loader2 className="h-4 w-4 animate-spin text-[var(--primary)]" />
                    পরিকল্পনা খোলা হচ্ছে…
                  </CardContent>
                </Card>
              }
            >
              <PlannerView
                wallets={personalBundle.wallets}
                customCategories={personalBundle.customCategories}
                budgetStatuses={budgetStatuses}
                debts={personalBundle.debts}
                bills={personalBundle.bills}
                goals={personalBundle.savingsGoals}
                onChanged={() => invalidateAllData()}
              />
            </Suspense>
          )}

          {activeSection === "reports" && personalBundle && (
            <Suspense
              fallback={
                <Card>
                  <CardContent className="flex items-center justify-center py-14 gap-2 text-sm text-[var(--muted-foreground)]">
                    <Loader2 className="h-4 w-4 animate-spin text-[var(--primary)]" />
                    রিপোর্ট লোড হচ্ছে…
                  </CardContent>
                </Card>
              }
            >
              <ReportsOverviewView
                personalBundle={personalBundle}
                trips={trips}
                allTripExpenses={allTripExpensesQuery.data ?? []}
                onOpenBackup={() => setBackupSheetOpen(true)}
              />
            </Suspense>
          )}
        </main>
      </div>

      {/* Mobile Native Bottom Nav */}
      <MobileBottomNav
        activeSection={activeSection}
        onChangeSection={(sec) => setActiveSection(sec)}
        onOpenQuickAdd={() => setQuickAddOpen(true)}
      />

      {/* Quick Add Menu */}
      <QuickAddMenuSheet
        open={quickAddOpen}
        onOpenChange={setQuickAddOpen}
        hasActiveTrip={Boolean(bundle)}
        onSelectPersonalExpense={() => openPersonalTxModal("expense")}
        onSelectPersonalIncome={() => openPersonalTxModal("income")}
        onSelectNewBreakdown={() => {
          setInspectingBatch(null);
          setBreakdownSheetOpen(true);
        }}
        onSelectTripExpense={() => {
          if (bundle) {
            setActiveSection("trips", bundle.trip.id);
            setEditingExpense(null);
            setDuplicatingExpense(null);
            setExpenseSheetOpen(true);
          } else {
            setActiveSection("trips");
            setEditingTrip(null);
            setTripSheetOpen(true);
          }
        }}
        onSelectDenomination={() => setDenomSheetOpen(true)}
      />

      {/* Personal Sheets */}
      {personalBundle && (
        <>
          <PersonalTransactionSheet
            open={ptxSheetOpen}
            onOpenChange={setPtxSheetOpen}
            wallets={personalBundle.wallets}
            activeBreakdowns={personalBundle.breakdowns.filter((b) => b.status === "active")}
            customCategories={personalBundle.customCategories}
            initialKind={ptxInitialKind}
            initialBreakdownId={ptxInitialBreakdownId}
            initialWalletId={ptxInitialWalletId}
            editingTx={editingPtx}
            duplicatingTx={duplicatingPtx}
            onSaved={() => invalidateAllData()}
          />

          <WalletManagementSheet
            open={walletSheetOpen}
            onOpenChange={setWalletSheetOpen}
            walletsWithBalance={personalSummary.wallets}
            onChanged={() => invalidateAllData()}
          />

          <QuickBalanceModal
            open={denomSheetOpen}
            onOpenChange={setDenomSheetOpen}
            walletsWithBalance={personalSummary.wallets}
            onReconciled={() => invalidateAllData()}
          />

          <BreakdownBatchSheet
            open={breakdownSheetOpen}
            onOpenChange={setBreakdownSheetOpen}
            wallets={personalBundle.wallets}
            inspectingSummary={inspectingBatch}
            onChanged={() => invalidateAllData()}
            onAddExpenseToBatch={(batchId, targetWId) =>
              openPersonalTxModal("expense", { breakdownId: batchId, walletId: targetWId })
            }
          />
        </>
      )}

      {/* Unified Settings & Backup Sheet */}
      <SettingsSheet
        open={backupSheetOpen}
        onOpenChange={setBackupSheetOpen}
        wallets={personalBundle?.wallets ?? []}
        customCategories={personalBundle?.customCategories ?? []}
        onDataChanged={() => invalidateAllData()}
      />

      <TripFormSheet
        open={tripSheetOpen}
        onOpenChange={setTripSheetOpen}
        editingTrip={editingTrip}
        suggestedFriendNames={friendNamesQuery.data ?? []}
        onSave={async (values) => {
          await saveTripMutation.mutateAsync(values);
        }}
      />

      {bundle && (
        <>
          <ExpenseFormSheet
            open={expenseSheetOpen}
            onOpenChange={setExpenseSheetOpen}
            friends={bundle.friends}
            wallets={personalBundle?.wallets ?? []}
            editingExpense={editingExpense}
            duplicatingExpense={duplicatingExpense}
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
            wallets={personalBundle?.wallets ?? []}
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
