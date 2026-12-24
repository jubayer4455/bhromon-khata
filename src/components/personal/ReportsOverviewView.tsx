import { useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  HardDrive,
  PieChart as PieIcon,
  Plane,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/contexts/ToastContext";
import { downloadPersonalCsv } from "@/lib/csv";
import type { PersonalBundle } from "@/lib/device-store";
import { formatBanglaDate, formatTaka, todayIsoDate, toBanglaNumber } from "@/lib/format";
import {
  computeAllTimeAnalytics,
  computeMonthlyCalendar,
  computePersonalSummary,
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
  onOpenBackup,
}: ReportsOverviewViewProps) {
  const { showToast } = useToast();
  const [monthPrefix, setMonthPrefix] = useState(() => todayIsoDate().slice(0, 7));
  const [selectedDay, setSelectedDay] = useState<string | null>(() => todayIsoDate());

  const monthSummary = useMemo(
    () => computePersonalSummary(personalBundle.wallets, personalBundle.transactions, monthPrefix),
    [personalBundle.wallets, personalBundle.transactions, monthPrefix]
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
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">রিপোর্ট, ক্যালেন্ডার ও সামগ্রিক হিসাব</h1>
          <p className="text-xs text-[var(--muted-foreground)]">
            ব্যক্তিগত মাসিক খরচ + সব ভ্রমণের সারসংক্ষেপ একসাথে দেখুন।
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => void handleDownloadCsv()}>
            <Download className="h-4 w-4" />
            CSV ডাউনলোড
          </Button>
          <Button type="button" size="sm" variant="secondary" onClick={onOpenBackup}>
            <HardDrive className="h-4 w-4" />
            পূর্ণ ব্যাকআপ ও পিন
          </Button>
        </div>
      </div>

      {/* All-Time Lifetime Combined Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <span className="text-[11px] text-[var(--muted-foreground)]">সর্বমোট ব্যক্তিগত আয়</span>
            <p className="mt-1 text-xl font-bold text-[var(--positive)] tabular-nums-bn">
              {formatTaka(allTime.totalPersonalIncome)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <span className="text-[11px] text-[var(--muted-foreground)]">সর্বমোট ব্যক্তিগত খরচ</span>
            <p className="mt-1 text-xl font-bold text-[var(--negative)] tabular-nums-bn">
              {formatTaka(allTime.totalPersonalExpense)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <span className="text-[11px] text-[var(--muted-foreground)] flex items-center gap-1">
              <Plane className="h-3.5 w-3.5 text-[var(--primary)]" />
              মোট ভ্রমণ ({toBanglaNumber(allTime.totalTripsCount)}টি)
            </span>
            <p className="mt-1 text-xl font-bold tabular-nums-bn">
              {formatTaka(allTime.totalTripExpenses)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <span className="text-[11px] text-[var(--muted-foreground)]">ব্যক্তিগত + ট্যুর সর্বমোট ব্যয়</span>
            <p className="mt-1 text-xl font-bold text-[var(--primary)] tabular-nums-bn">
              {formatTaka(allTime.combinedExpense)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Monthly Calendar Heatmap */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-[var(--primary)]" />
              দৈনিক হিসাব ক্যালেন্ডার — {monthLabel}
            </CardTitle>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label="আগের মাস"
                onClick={() => setMonthPrefix((m) => shiftMonth(m, -1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label="পরের মাস"
                onClick={() => setMonthPrefix((m) => shiftMonth(m, 1))}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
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
                return <div key={`empty-${idx}`} className="h-14 rounded-xl bg-transparent" />;
              }
              const bucket = calendarMap.get(cell.iso);
              const active = selectedDay === cell.iso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDay(cell.iso)}
                  className={`flex h-14 flex-col items-center justify-between rounded-xl border p-1 text-center transition-all cursor-pointer tabular-nums-bn ${
                    active
                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm"
                      : bucket
                        ? "border-[var(--border)] bg-[var(--secondary)]/65 hover:bg-[var(--secondary)]"
                        : "border-[var(--border)]/60 bg-[var(--background)]/50 hover:bg-[var(--secondary)]/40"
                  }`}
                >
                  <span className="text-xs font-bold">{toBanglaNumber(cell.day)}</span>
                  <div className="text-[9px] leading-tight truncate w-full">
                    {bucket?.expense ? (
                      <span className={active ? "text-rose-100" : "text-[var(--negative)] font-semibold"}>
                        -{toBanglaNumber(Math.round(bucket.expense))}
                      </span>
                    ) : bucket?.income ? (
                      <span className={active ? "text-emerald-100" : "text-[var(--positive)] font-semibold"}>
                        +{toBanglaNumber(Math.round(bucket.income))}
                      </span>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>

          {selectedDay && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)]/45 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>{formatBanglaDate(selectedDay, "long")}</span>
                <Badge variant="outline">
                  {selectedDayBucket
                    ? `${toBanglaNumber(selectedDayBucket.txs.length)}টি লেনদেন`
                    : "কোনো লেনদেন নেই"}
                </Badge>
              </div>
              {selectedDayBucket?.txs.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-2 text-xs border-t border-[var(--border)]/50 pt-1.5"
                >
                  <span className="truncate font-medium">
                    {tx.title}
                    {tx.purpose ? ` (${tx.purpose})` : ""}
                  </span>
                  <span
                    className={`font-bold tabular-nums-bn ${
                      tx.kind === "income" ? "text-[var(--positive)]" : "text-[var(--foreground)]"
                    }`}
                  >
                    {tx.kind === "income" ? formatTaka(tx.amount, { showPlus: true }) : formatTaka(tx.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Charts */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <PieIcon className="h-4 w-4 text-[var(--primary)]" />
              ক্যাটাগরি অনুযায়ী খরচ ({monthLabel})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {monthSummary.categoryTotals.length === 0 ? (
              <p className="py-12 text-center text-xs text-[var(--muted-foreground)]">
                এই মাসে কোনো খরচের চার্ট ডেটা নেই।
              </p>
            ) : (
              <>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={monthSummary.categoryTotals}
                        dataKey="amount"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={82}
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
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  {monthSummary.categoryTotals.map((c) => (
                    <div
                      key={c.category}
                      className="flex items-center justify-between rounded-xl bg-[var(--secondary)]/55 px-3 py-1.5"
                    >
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: c.color }}
                        />
                        {c.label}
                      </span>
                      <span className="font-bold tabular-nums-bn">{formatTaka(c.amount)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">ওয়ালেট অনুযায়ী ব্যয় ({monthLabel})</CardTitle>
          </CardHeader>
          <CardContent>
            {walletChartData.length === 0 ? (
              <p className="py-12 text-center text-xs text-[var(--muted-foreground)]">
                এই মাসে কোনো ওয়ালেট থেকে টাকা খরচ হয়নি।
              </p>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={walletChartData} margin={{ top: 10, right: 16, left: 4, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={(v: number) => toBanglaNumber(v)} tick={{ fontSize: 11 }} />
                    <Tooltip
                      formatter={(val) => [formatTaka(Number(val ?? 0)), "মোট খরচ/ট্রান্সফার"]}
                      contentStyle={{
                        borderRadius: "1rem",
                        borderColor: "var(--border)",
                        backgroundColor: "var(--card)",
                      }}
                    />
                    <Bar dataKey="amount" fill="#2E6B4E" radius={[8, 8, 0, 0]} maxBarSize={56} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
