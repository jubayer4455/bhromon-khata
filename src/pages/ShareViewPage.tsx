import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Download,
  MapPin,
  Receipt,
  Wallet,
} from "lucide-react";
import { ThemeToggleButton } from "@/components/ThemeToggleButton";
import { ZubroLogo } from "@/components/ZubroLogo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/contexts/ToastContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { computeTripLedger, FUND_DISPLAY_NAME } from "@/lib/balances";
import { getCategoryMeta } from "@/lib/categories";
import { dataService } from "@/lib/data-service";
import { formatBanglaDate, formatBanglaDateRange, formatTaka, toBanglaNumber } from "@/lib/format";
import { queryClient } from "@/lib/query-client";
import { decodeShareSnapshot } from "@/lib/share-snapshot";

export function ShareViewPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [importing, setImporting] = useState(false);

  const token = searchParams.get("d") ?? "";
  const summary = useMemo(() => (token ? decodeShareSnapshot(token) : null), [token]);

  useDocumentTitle(
    summary ? `${summary.trip.title} — শেয়ার করা হিসাব | Zubro Cost` : "Zubro Cost — শেয়ার হিসাব"
  );

  const ledger = useMemo(() => {
    if (!summary) return null;
    return computeTripLedger({
      friends: summary.friends,
      expenses: summary.expenses,
      shares: summary.shares,
      contributions: summary.contributions,
      settlements: summary.settlements,
    });
  }, [summary]);

  const handleImportToDevice = async () => {
    if (!summary || importing) return;
    setImporting(true);
    try {
      const trip = await dataService.importPublicSummary(summary);
      await queryClient.invalidateQueries({ queryKey: ["trips"] });
      await queryClient.invalidateQueries({ queryKey: ["all-trip-expenses"] });
      await queryClient.invalidateQueries({ queryKey: ["trip-bundle", trip.id] });
      showToast(`“${trip.title}” আপনার ডিভাইসে সেভ হয়েছে ✓`);
      navigate(`/dashboard?view=trips&trip=${trip.id}`);
    } finally {
      setImporting(false);
    }
  };

  if (!summary || !ledger) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Card className="w-full max-w-md text-center">
          <CardContent className="p-8 space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-[var(--secondary)] text-[var(--primary)]">
              <Wallet className="h-7 w-7" />
            </div>
            <h1 className="text-xl font-bold">ভ্রমণের তথ্য পাওয়া যায়নি</h1>
            <p className="text-sm text-[var(--muted-foreground)]">
              এই শেয়ার লিংকটি সঠিক নয় বা অসম্পূর্ণ। আয়োজকের কাছ থেকে নতুন লিংক বা ব্যাকআপ ফাইল নিন।
            </p>
            <Button asChild>
              <Link to="/dashboard">ড্যাশবোর্ডে যান</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const friendMap = new Map(summary.friends.map((f) => [f.id, f.name]));

  return (
    <div className="min-h-screen pb-14">
      <header className="sticky top-0 z-30 border-b border-[var(--border)]/80 bg-[var(--card)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <ZubroLogo className="h-9 w-9 shrink-0 rounded-xl shadow-sm" />
            <div className="min-w-0">
              <span className="block font-bold text-base leading-tight truncate">Zubro Cost</span>
              <span className="block text-[11px] text-[var(--muted-foreground)]">
                ভ্রমণ রিড-অনলি রিপোর্ট
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggleButton />
            <Button type="button" size="sm" onClick={() => void handleImportToDevice()} disabled={importing}>
              <Download className="h-4 w-4" />
              আমার অ্যাপে সেভ করুন
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 pt-6 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            আমার হিসাবখাতায় ফিরুন
          </Link>
          <Badge variant="outline">সার্ভার ছাড়াই শেয়ারকৃত স্ন্যাপশট</Badge>
        </div>

        <Card>
          <CardContent className="p-6 space-y-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--muted-foreground)]">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-[var(--primary)]" />
                {formatBanglaDateRange(summary.trip.start_date, summary.trip.end_date)}
              </span>
              {summary.trip.destination && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[var(--primary)]" />
                  {summary.trip.destination}
                </span>
              )}
            </div>
            <h1 className="text-2xl font-bold sm:text-3xl">{summary.trip.title}</h1>
          </CardContent>
        </Card>

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <span className="text-xs text-[var(--muted-foreground)]">মোট খরচ</span>
              <p className="mt-1 text-xl font-bold tabular-nums-bn">{formatTaka(ledger.totalExpenses)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <span className="text-xs text-[var(--muted-foreground)]">বন্ধুদের জমা</span>
              <p className="mt-1 text-xl font-bold tabular-nums-bn">
                {formatTaka(ledger.totalContributions)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <span className="text-xs text-[var(--muted-foreground)]">হাতে আছে</span>
              <p
                className={`mt-1 text-xl font-bold tabular-nums-bn ${
                  ledger.cashInHand < 0 ? "text-[var(--negative)]" : "text-[var(--positive)]"
                }`}
              >
                {formatTaka(ledger.cashInHand)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <span className="text-xs text-[var(--muted-foreground)]">জনপ্রতি খরচ</span>
              <p className="mt-1 text-xl font-bold tabular-nums-bn">
                {formatTaka(ledger.perPersonAverage)}
              </p>
            </CardContent>
          </Card>
        </section>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                বন্ধুদের হিসাব ({toBanglaNumber(ledger.friendBalances.length)} জন)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {ledger.friendBalances.map((fb) => (
                <div
                  key={fb.friend.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--background)]/65 px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-bold">{fb.friend.name}</p>
                    <p className="text-xs text-[var(--muted-foreground)] tabular-nums-bn">
                      দিয়েছে {formatTaka(fb.gave)} · ভাগ {formatTaka(fb.share)}
                    </p>
                  </div>
                  <Badge
                    variant={fb.balance > 0 ? "positive" : fb.balance < 0 ? "negative" : "outline"}
                    className="tabular-nums-bn"
                  >
                    {fb.balance > 0
                      ? `ফেরত পাবে ${formatTaka(fb.balance)}`
                      : fb.balance < 0
                        ? `দিতে হবে ${formatTaka(Math.abs(fb.balance))}`
                        : "মিটে গেছে ✓"}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">কে কাকে কত দেবে</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {ledger.suggestions.length === 0 ? (
                <p className="text-sm text-[var(--positive)] font-semibold">
                  সব হিসাব মিটে গেছে ✓
                </p>
              ) : (
                ledger.suggestions.map((s) => (
                  <div
                    key={s.key}
                    className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--secondary)]/55 px-4 py-3 text-sm font-semibold"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {s.fromName} <ArrowRight className="h-4 w-4 text-[var(--primary)]" /> {s.toName}
                    </span>
                    <span className="text-[var(--primary)] tabular-nums-bn">{formatTaka(s.amount)}</span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Receipt className="h-4 w-4 text-[var(--primary)]" />
              খরচের তালিকা ({toBanglaNumber(summary.expenses.length)}টি)
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--border)]/60 p-0">
            {summary.expenses.map((exp) => {
              const cat = getCategoryMeta(exp.category);
              const payer =
                exp.paid_by === "fund" ? FUND_DISPLAY_NAME : (friendMap.get(exp.paid_by) ?? "অজানা");
              return (
                <div key={exp.id} className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{exp.title}</p>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {formatBanglaDate(exp.spent_on)} · {cat.label} · {payer}
                      {exp.place ? ` · 📍 ${exp.place}` : ""}
                    </p>
                  </div>
                  <span className="font-bold tabular-nums-bn shrink-0">{formatTaka(exp.amount)}</span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
