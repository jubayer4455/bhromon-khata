import { useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  FileImage,
  PieChart as PieIcon,
  Plane,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PersonalReportModal } from "@/components/personal/PersonalReportModal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePreferences } from "@/contexts/PreferencesContext";
import { useToast } from "@/contexts/ToastContext";
import { downloadPersonalCsv } from "@/lib/csv";
import type { PersonalBundle } from "@/lib/device-store";
import { formatBanglaDate, formatTaka, todayIsoDate, toBanglaNumber } from "@/lib/format";
import {
  computeAllTimeAnalytics,
  computeMonthForecast,
  computeMonthlyCalendar,
  computePersonalSummary,
  computeSixMonthTrend,
} from "@/lib/personal-ledger";
import type { Trip, TripExpense } from "@/types/database";

interface ReportsOverviewViewProps {
  personalBundle: PersonalBundle;
  trips: Trip[];
  allTripExpenses: TripExpense[];
  onOpenBackup: () => void;
}

const WEEKDAYS_BN = ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহ", "শুক্র", "শনি"];

function shiftMonth(monthPrefix: string, delta: number): string {
  const [y, m] = monthPrefix.split("-").map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
}

export function ReportsOverviewView({
  personalBundle,
  trips,
  allTripExpenses,
}: ReportsOverviewViewProps) {
  const { showToast } = useToast();
  const { showTaka, t } = usePreferences();
  const [monthPrefix, setMonthPrefix] = useState(() => todayIsoDate().slice(0, 7));
  const [selectedDay, setSelectedDay] = useState<string | null>(() => todayIsoDate());
  const [reportModalOpen, setReportModalOpen] = useState(false);

  const monthSummary = useMemo(
    () =>
      computePersonalSummary(
        personalBundle.wallets,
        personalBundle.transactions,
        monthPrefix,
        todayIsoDate(),
        personalBundle.customCategories
      ),
    [personalBundle.wallets, personalBundle.transactions, personalBundle.customCategories, monthPrefix]
  );

  const forecast = useMemo(
    () => computeMonthForecast(monthSummary, monthPrefix, todayIsoDate()),
    [monthSummary, monthPrefix]
  );

  const sixMonthTrend = useMemo(
    () => computeSixMonthTrend(personalBundle.transactions, monthPrefix, 6),
    [personalBundle.transactions, monthPrefix]
  );

  const calendarMap = useMemo(
    () => computeMonthlyCalendar(personalBundle.transactions, monthPrefix),
    [personalBundle.transactions, monthPrefix]
  );

  const allTime = useMemo(
    () => computeAllTimeAnalytics(personalBundle.transactions, trips, allTripExpenses),
    [personalBundle.transactions, trips, allTripExpenses]
  );

  const [yearNum, monthNum] = monthPrefix.split("-").map(Number);
  const monthLabel = useMemo(() => {
    const dt = new Date(yearNum || 2026, (monthNum || 1) - 1, 1);
    return new Intl.DateTimeFormat("bn-BD", { month: "long", year: "numeric" }).format(dt);
  }, [yearNum, monthNum]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(yearNum || 2026, (monthNum || 1) - 1, 1);
    const daysInMonth = new Date(yearNum || 2026, monthNum || 1, 0).getDate();
    const startWeekday = firstDay.getDay();
    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < startWeekday; i++) cells.push({ day: null, iso: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${monthPrefix}-${String(d).padStart(2, "0")}`;
      cells.push({ day: d, iso });
    }
    return cells;
  }, [yearNum, monthNum, monthPrefix]);

  const walletChartData = monthSummary.wallets
    .filter((w) => w.monthOutflow > 0)
    .map((w) => ({
      name: w.wallet.name,
      amount: Math.round(w.monthOutflow),
    }));

  const selectedDayBucket = selectedDay ? calendarMap.get(selectedDay) : undefined;

  const handleDownloadCsv = async () => {
    const mode = await downloadPersonalCsv(personalBundle);
    showToast(
      mode === "native-share"
        ? "ব্যক্তিগত হিসাবের CSV শেয়ার করা হয়েছে ✓"
        : "ব্যক্তিগত হিসাবের CSV ডাউনলোড হয়েছে ✓"
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {t("রিপোর্ট ও ক্যালেন্ডার", "Reports & Calendar")}
          </h1>
          <div className="mt-1 flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
            <button
              type="button"
              aria-label="আগের মাস"
              onClick={() => setMonthPrefix((m) => shiftMonth(m, -1))}
              className="rounded-lg border border-[var(--border)] p-1 hover:bg-[var(--secondary)] cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="font-bold text-[var(--foreground)] min-w-[110px] text-center">
              {monthLabel}
            </span>
            <button
              type="button"
              aria-label="পরের মাস"
              onClick={() => setMonthPrefix((m) => shiftMonth(m, 1))}
              className="rounded-lg border border-[var(--border)] p-1 hover:bg-[var(--secondary)] cursor-pointer"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => void handleDownloadCsv()}>
            <Download className="h-4 w-4" />
            CSV
          </Button>
          <Button type="button" size="sm" onClick={() => setReportModalOpen(true)}>
            <FileImage className="h-4 w-4" />
            {t("মাসিক রিপোর্ট (PNG/PDF)", "Monthly Report")}
          </Button>
        </div>
      </div>

      <Tabs defaultValue="summary" className="space-y-4">
        <TabsList className="grid w-full grid-cols-3 sm:w-auto sm:inline-grid">
          <TabsTrigger value="summary">
            <PieIcon className="h-3.5 w-3.5" />
            {t("সারসংক্ষেপ", "Summary")}
          </TabsTrigger>
          <TabsTrigger value="calendar">
            <CalendarDays className="h-3.5 w-3.5" />
            {t("ক্যালেন্ডার", "Calendar")}
          </TabsTrigger>
          <TabsTrigger value="trend">
            <TrendingUp className="h-3.5 w-3.5" />
            {t("ট্রেন্ড", "Trends")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="space-y-4">
          {/* Smart Forecast & Fee Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <span className="text-[11px] text-[var(--muted-foreground)]">
                  {t("দৈনিক গড় খরচ", "Daily Average")}
                </span>
                <p className="mt-1 text-lg font-bold tabular-nums-bn">
                  {showTaka(forecast.dailyAvgExpense)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <span className="text-[11px] text-[var(--muted-foreground)]">
                  {t("মাস-শেষের পূর্বাভাস", "Projected Month")}
                </span>
                <p className="mt-1 text-lg font-bold text-[var(--negative)] tabular-nums-bn">
                  {showTaka(forecast.projectedMonthExpense)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <span className="text-[11px] text-[var(--muted-foreground)]">
                  {t("সঞ্চয়ের হার", "Savings Rate")}
                </span>
                <p
                  className={`mt-1 text-lg font-bold tabular-nums-bn ${
                    forecast.savingsRatePct >= 0 ? "text-[var(--positive)]" : "text-[var(--negative)]"
                  }`}
                >
                  {toBanglaNumber(forecast.savingsRatePct)}%
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <span className="text-[11px] text-[var(--muted-foreground)]">
                  {t("ক্যাশ-আউট / ফি", "Cash-out Fees")}
                </span>
                <p className="mt-1 text-lg font-bold text-amber-700 tabular-nums-bn">
                  {showTaka(monthSummary.monthFees)}
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">
                  {t("ক্যাটাগরি অনুযায়ী খরচ", "Spending by Category")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {monthSummary.categoryTotals.length === 0 ? (
                  <p className="py-10 text-center text-xs text-[var(--muted-foreground)]">
                    এই মাসে কোনো খরচের ডেটা নেই।
                  </p>
                ) : (
                  <>
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={monthSummary.categoryTotals}
                            dataKey="amount"
                            nameKey="label"
                            cx="50%"
                            cy="50%"
                            innerRadius={48}
                            outerRadius={78}
                            paddingAngle={3}
                          >
                            {monthSummary.categoryTotals.map((entry) => (
                              <Cell key={entry.category} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(val) => [formatTaka(Number(val ?? 0)), "খরচ"]}
                            contentStyle={{
                              borderRadius: "1rem",
                              borderColor: "var(--border)",
                              backgroundColor: "var(--card)",
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-1.5 text-xs">
                      {monthSummary.categoryTotals.map((c) => (
                        <div
                          key={c.category}
                          className="flex items-center justify-between rounded-xl bg-[var(--secondary)]/55 px-2.5 py-1.5"
                        >
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: c.color }}
                            />
                            {c.label}
                          </span>
                          <span className="font-bold tabular-nums-bn">{showTaka(c.amount)}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">
                  {t("ওয়ালেট অনুযায়ী ব্যয়", "Outflow by Wallet")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {walletChartData.length === 0 ? (
                  <p className="py-10 text-center text-xs text-[var(--muted-foreground)]">
                    এই মাসে কোনো ওয়ালেট থেকে টাকা বের হয়নি।
                  </p>
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={walletChartData} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis tickFormatter={(v: number) => toBanglaNumber(v)} tick={{ fontSize: 11 }} />
                        <Tooltip
                          formatter={(val) => [formatTaka(Number(val ?? 0)), "মোট ব্যয়"]}
                          contentStyle={{
                            borderRadius: "1rem",
                            borderColor: "var(--border)",
                            backgroundColor: "var(--card)",
                          }}
                        />
                        <Bar dataKey="amount" fill="#2E6B4E" radius={[8, 8, 0, 0]} maxBarSize={52} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="calendar" className="space-y-4">
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-[var(--muted-foreground)]">
                {WEEKDAYS_BN.map((w) => (
                  <div key={w} className="py-1">
                    {w}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {calendarCells.map((cell, idx) => {
                  if (!cell.day || !cell.iso) {
                    return <div key={`empty-${idx}`} className="h-12 rounded-xl" />;
                  }
                  const bucket = calendarMap.get(cell.iso);
                  const active = selectedDay === cell.iso;
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => setSelectedDay(cell.iso)}
                      className={`flex h-12 flex-col items-center justify-between rounded-xl border p-1 text-center cursor-pointer tabular-nums-bn ${
                        active
                          ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                          : bucket
                            ? "border-[var(--border)] bg-[var(--secondary)]/60"
                            : "border-[var(--border)]/50 bg-[var(--background)]/40"
                      }`}
                    >
                      <span className="text-xs font-bold">{toBanglaNumber(cell.day)}</span>
                      <span className="text-[9px] leading-tight truncate w-full">
                        {bucket?.expense ? `-${toBanglaNumber(Math.round(bucket.expense))}` : bucket?.income ? `+${toBanglaNumber(Math.round(bucket.income))}` : ""}
                      </span>
                    </button>
                  );
                })}
              </div>

              {selectedDay && (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)]/45 p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>{formatBanglaDate(selectedDay, "long")}</span>
                    <Badge variant="outline">
                      {selectedDayBucket
                        ? `${toBanglaNumber(selectedDayBucket.txs.length)}টি`
                        : "০টি"}
                    </Badge>
                  </div>
                  {selectedDayBucket?.txs.map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between text-xs border-t border-[var(--border)]/50 pt-1.5">
                      <span className="truncate font-medium">{tx.title}</span>
                      <span className="font-bold tabular-nums-bn">
                        {tx.kind === "income" ? showTaka(tx.amount, { showPlus: true }) : showTaka(tx.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trend" className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">
                {t("গত ৬ মাসের আয় বনাম খরচ", "6-Month Income vs Expense")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sixMonthTrend} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={(v: number) => toBanglaNumber(v)} tick={{ fontSize: 11 }} />
                    <Tooltip
                      formatter={(val) => formatTaka(Number(val ?? 0))}
                      contentStyle={{
                        borderRadius: "1rem",
                        borderColor: "var(--border)",
                        backgroundColor: "var(--card)",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="income" name="আয়" fill="#256D4A" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="expense" name="খরচ" fill="#C84B59" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <span className="text-[11px] text-[var(--muted-foreground)]">সর্বমোট আয়</span>
                <p className="mt-1 text-lg font-bold text-[var(--positive)] tabular-nums-bn">
                  {showTaka(allTime.totalPersonalIncome)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <span className="text-[11px] text-[var(--muted-foreground)]">সর্বমোট ব্যক্তিগত খরচ</span>
                <p className="mt-1 text-lg font-bold text-[var(--negative)] tabular-nums-bn">
                  {showTaka(allTime.totalPersonalExpense)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <span className="text-[11px] text-[var(--muted-foreground)]">মোট ক্যাশ-আউট ফি</span>
                <p className="mt-1 text-lg font-bold text-amber-700 tabular-nums-bn">
                  {showTaka(allTime.totalPersonalFees)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <span className="text-[11px] text-[var(--muted-foreground)] inline-flex items-center gap-1">
                  <Plane className="h-3 w-3 text-[var(--primary)]" />
                  মোট ট্যুর ({toBanglaNumber(allTime.totalTripsCount)}টি)
                </span>
                <p className="mt-1 text-lg font-bold tabular-nums-bn">
                  {showTaka(allTime.totalTripExpenses)}
                </p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <PersonalReportModal
        open={reportModalOpen}
        onOpenChange={setReportModalOpen}
        monthLabel={monthLabel}
        summary={monthSummary}
        forecast={forecast}
      />
    </div>
  );
}
