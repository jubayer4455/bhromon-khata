import { useMemo } from "react";
import { Download, FileBarChart2, Share2 } from "lucide-react";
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
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { TripLedgerSummary } from "@/lib/balances";
import { EXPENSE_CATEGORIES } from "@/lib/categories";
import { formatBanglaDate, formatTaka, toBanglaNumber } from "@/lib/format";
import type { TripExpense } from "@/types/database";

interface ReportTabProps {
  expenses: TripExpense[];
  ledger: TripLedgerSummary;
  onShareReport: () => void;
  onDownloadCsv: () => void;
}

export function ReportTab({
  expenses,
  ledger,
  onShareReport,
  onDownloadCsv,
}: ReportTabProps) {
  const categoryData = useMemo(() => {
    return EXPENSE_CATEGORIES.map((cat) => {
      const value = expenses
        .filter((e) => e.category === cat.id)
        .reduce((acc, e) => acc + Number(e.amount), 0);
      return {
        name: cat.label,
        value: Math.round(value),
        color: cat.chartColor,
      };
    }).filter((d) => d.value > 0);
  }, [expenses]);

  const placeData = useMemo(() => {
    const map = new Map<string, number>();
    for (const exp of expenses) {
      const placeName = exp.place?.trim() || "অনির্দিষ্ট স্থান";
      map.set(placeName, (map.get(placeName) ?? 0) + Number(exp.amount));
    }
    return Array.from(map.entries())
      .map(([name, amount]) => ({
        name: name.length > 18 ? `${name.slice(0, 17)}…` : name,
        fullName: name,
        amount: Math.round(amount),
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 8);
  }, [expenses]);

  const dailyData = useMemo(() => {
    const map = new Map<string, number>();
    for (const exp of expenses) {
      map.set(exp.spent_on, (map.get(exp.spent_on) ?? 0) + Number(exp.amount));
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, amount]) => ({
        date,
        label: formatBanglaDate(date, "short"),
        amount: Math.round(amount),
      }));
  }, [expenses]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold">ভ্রমণের বিশ্লেষণ ও রিপোর্ট</h3>
          <p className="text-xs text-[var(--muted-foreground)]">
            খাত, স্থান ও দিন অনুযায়ী খরচের সম্পূর্ণ চিত্র
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onDownloadCsv}>
            <Download className="h-4 w-4" />
            CSV ডাউনলোড
          </Button>
          <Button type="button" size="sm" onClick={onShareReport}>
            <Share2 className="h-4 w-4" />
            রিপোর্ট শেয়ার
          </Button>
        </div>
      </div>

      {expenses.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center space-y-2">
            <FileBarChart2 className="h-8 w-8 text-[var(--muted-foreground)]" />
            <p className="font-semibold">রিপোর্ট দেখার মতো খরচ এখনো নেই</p>
            <p className="text-xs text-[var(--muted-foreground)]">
              খরচ যোগ করলেই এখানে চার্ট ও বিস্তারিত রিপোর্ট তৈরি হবে।
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Category Donut Chart */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">খাত অনুযায়ী খরচ</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={88}
                      paddingAngle={3}
                    >
                      {categoryData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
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
                {categoryData.map((item) => {
                  const pct =
                    ledger.totalExpenses > 0
                      ? Math.round((item.value / ledger.totalExpenses) * 100)
                      : 0;
                  return (
                    <div
                      key={item.name}
                      className="flex items-center justify-between rounded-xl bg-[var(--secondary)]/55 px-3 py-1.5"
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        {item.name}
                      </span>
                      <span className="font-bold tabular-nums-bn">
                        {formatTaka(item.value)} ({toBanglaNumber(pct)}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Top 8 Places Bar Chart */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">স্থান অনুযায়ী খরচ (শীর্ষ ৮)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={placeData}
                    layout="vertical"
                    margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e4dfd4" horizontal={false} />
                    <XAxis
                      type="number"
                      tickFormatter={(v: number) => toBanglaNumber(v)}
                      tick={{ fontSize: 11 }}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={105}
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip
                      formatter={(val) => [formatTaka(Number(val ?? 0)), "খরচ"]}
                      labelFormatter={(_label, payload) =>
                        payload?.[0]?.payload?.fullName ?? ""
                      }
                      contentStyle={{
                        borderRadius: "1rem",
                        borderColor: "var(--border)",
                        backgroundColor: "var(--card)",
                      }}
                    />
                    <Bar dataKey="amount" fill="#2F6F4E" radius={[0, 8, 8, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Daily Spending Bar Chart */}
          <Card className="lg:col-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">দিনভিত্তিক খরচ</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyData} margin={{ top: 10, right: 16, left: 4, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e4dfd4" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis
                      tickFormatter={(v: number) => toBanglaNumber(v)}
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip
                      formatter={(val) => [formatTaka(Number(val ?? 0)), "মোট খরচ"]}
                      contentStyle={{
                        borderRadius: "1rem",
                        borderColor: "var(--border)",
                        backgroundColor: "var(--card)",
                      }}
                    />
                    <Bar dataKey="amount" fill="#D97736" radius={[8, 8, 0, 0]} maxBarSize={52} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Per-friend Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">বন্ধুদের বিস্তারিত সারণি</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-left text-xs text-[var(--muted-foreground)]">
                <th className="py-2.5 pr-3 font-semibold">বন্ধু</th>
                <th className="py-2.5 px-3 text-right font-semibold">দিয়েছে</th>
                <th className="py-2.5 px-3 text-right font-semibold">ভাগের খরচ</th>
                <th className="py-2.5 px-3 text-right font-semibold">মীমাংসা</th>
                <th className="py-2.5 pl-3 text-right font-semibold">ব্যালেন্স</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]/60 tabular-nums-bn">
              {ledger.friendBalances.map((fb) => (
                <tr key={fb.friend.id}>
                  <td className="py-3 pr-3 font-semibold">{fb.friend.name}</td>
                  <td className="py-3 px-3 text-right">{formatTaka(fb.gave)}</td>
                  <td className="py-3 px-3 text-right">{formatTaka(fb.share)}</td>
                  <td className="py-3 px-3 text-right">
                    {formatTaka(fb.settled, { showPlus: true })}
                  </td>
                  <td
                    className={`py-3 pl-3 text-right font-bold ${
                      fb.balance > 0
                        ? "text-[var(--positive)]"
                        : fb.balance < 0
                          ? "text-[var(--negative)]"
                          : "text-[var(--muted-foreground)]"
                    }`}
                  >
                    {fb.balance > 0
                      ? `ফেরত পাবে ${formatTaka(fb.balance)}`
                      : fb.balance < 0
                        ? `দিতে হবে ${formatTaka(Math.abs(fb.balance))}`
                        : "মিটে গেছে ✓"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
