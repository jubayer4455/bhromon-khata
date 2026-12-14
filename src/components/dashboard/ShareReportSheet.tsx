import { useRef, useState } from "react";
import { toPng } from "html-to-image";
import {
  Check,
  Copy,
  Download,
  Loader2,
  Printer,
  Share2,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { useToast } from "@/contexts/ToastContext";
import type { TripLedgerSummary } from "@/lib/balances";
import { EXPENSE_CATEGORIES } from "@/lib/categories";
import { formatBanglaDateRange, formatTaka, toBanglaNumber } from "@/lib/format";
import type { TripBundle } from "@/types/database";

interface ShareReportSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bundle: TripBundle;
  ledger: TripLedgerSummary;
}

export function ShareReportSheet({
  open,
  onOpenChange,
  bundle,
  ledger,
}: ShareReportSheetProps) {
  const { showToast } = useToast();
  const cardRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categoryTotals = EXPENSE_CATEGORIES.map((cat) => {
    const total = bundle.expenses
      .filter((e) => e.category === cat.id)
      .reduce((sum, e) => sum + Number(e.amount), 0);
    return { ...cat, total: Math.round(total) };
  }).filter((c) => c.total > 0);

  const buildTextSummary = (): string => {
    const lines: string[] = [];
    lines.push(`📒 *${bundle.trip.title}* — ভ্রমণ খাতা সারসংক্ষেপ`);
    if (bundle.trip.destination) lines.push(`📍 গন্তব্য: ${bundle.trip.destination}`);
    lines.push(`📅 ${formatBanglaDateRange(bundle.trip.start_date, bundle.trip.end_date)}`);
    lines.push("");
    lines.push(`• মোট খরচ: ${formatTaka(ledger.totalExpenses)}`);
    lines.push(`• বন্ধুদের জমা: ${formatTaka(ledger.totalContributions)}`);
    lines.push(
      `• ${ledger.cashInHand < 0 ? "ফান্ড ঘাটতি" : "হাতে আছে"}: ${formatTaka(ledger.cashInHand)}`
    );
    lines.push("");
    lines.push("👥 কার কত হিসাব:");
    for (const fb of ledger.friendBalances) {
      const status =
        fb.balance > 0
          ? `ফেরত পাবে ${formatTaka(fb.balance)}`
          : fb.balance < 0
            ? `দিতে হবে ${formatTaka(Math.abs(fb.balance))}`
            : "মিটে গেছে ✓";
      lines.push(`- ${fb.friend.name}: দিয়েছে ${formatTaka(fb.gave)}, ভাগ ${formatTaka(fb.share)} → ${status}`);
    }
    if (ledger.suggestions.length > 0) {
      lines.push("");
      lines.push("💸 কে কাকে কত দেবে:");
      for (const s of ledger.suggestions) {
        lines.push(`- ${s.fromName} → ${s.toName}: ${formatTaka(s.amount)}`);
      }
    }
    return lines.join("\n");
  };

  const handleCopySummary = async () => {
    await navigator.clipboard.writeText(buildTextSummary());
    setCopiedSummary(true);
    showToast("সম্পূর্ণ হিসাব টেক্সট কপি হয়েছে ✓");
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  const handleDownloadPng = async () => {
    if (!cardRef.current) return;
    setError(null);
    setExporting(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        pixelRatio: 2,
        backgroundColor: "#faf7f0",
        cacheBust: true,
      });
      const link = document.createElement("a");
      const safeName = bundle.trip.title.trim().replace(/[\\/:*?"<>|]+/g, "-") || "vromon-khata";
      link.download = `${safeName}-report.png`;
      link.href = dataUrl;
      link.click();
      showToast("রিপোর্টের ছবি ডাউনলোড হয়েছে ✓");
    } catch {
      setError("ছবি তৈরি করতে সমস্যা হয়েছে। প্রিন্ট / PDF বা টেক্সট কপি ব্যবহার করে দেখুন।");
    } finally {
      setExporting(false);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator.share !== "function") return;
    setError(null);
    setExporting(true);
    try {
      if (cardRef.current) {
        const dataUrl = await toPng(cardRef.current, {
          pixelRatio: 2,
          backgroundColor: "#faf7f0",
        });
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        const file = new File([blob], "vromon-khata-report.png", { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `${bundle.trip.title} — ভ্রমণ খাতা`,
            text: buildTextSummary(),
            files: [file],
          });
          return;
        }
      }
      await navigator.share({
        title: `${bundle.trip.title} — ভ্রমণ খাতা`,
        text: buildTextSummary(),
      });
    } catch {
      // User cancelled share sheet
    } finally {
      setExporting(false);
    }
  };

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title="রিপোর্ট শেয়ার"
      description="বন্ধুদের মেসেঞ্জার বা হোয়াটসঅ্যাপ গ্রুপে পাঠাতে রিপোর্ট ছবি নামান বা টেক্সট কপি করুন।"
      maxWidthClass="sm:max-w-2xl"
    >
      <div className="space-y-5">
        {error && (
          <p className="rounded-2xl bg-[var(--negative-bg)] px-4 py-2.5 text-sm text-[var(--negative)]">
            {error}
          </p>
        )}

        {/* Shareable summary graphic card */}
        <div className="overflow-hidden rounded-3xl border border-[var(--border)] shadow-sm">
          <div
            ref={cardRef}
            className="bg-[#FAF7F0] p-5 sm:p-6 text-[#1E352B] space-y-4"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#DED9CD] pb-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2E6B4E]">
                  <Wallet className="h-3.5 w-3.5" />
                  ভ্রমণ খাতা সারসংক্ষেপ
                </div>
                <h3 className="mt-1 text-xl font-bold">{bundle.trip.title}</h3>
                <p className="text-xs text-[#596B61]">
                  {bundle.trip.destination ? `${bundle.trip.destination} · ` : ""}
                  {formatBanglaDateRange(bundle.trip.start_date, bundle.trip.end_date)}
                </p>
              </div>
              <div className="rounded-2xl bg-[#2E6B4E] px-3.5 py-2 text-right text-[#FAF7F0]">
                <span className="block text-[10px] opacity-85">মোট খরচ</span>
                <span className="text-base font-bold tabular-nums-bn">
                  {formatTaka(ledger.totalExpenses)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-2xl bg-[#EFECE3] p-2.5">
                <span className="block text-[11px] text-[#596B61]">বন্ধুদের জমা</span>
                <span className="text-sm font-bold tabular-nums-bn">
                  {formatTaka(ledger.totalContributions)}
                </span>
              </div>
              <div className="rounded-2xl bg-[#EFECE3] p-2.5">
                <span className="block text-[11px] text-[#596B61]">
                  {ledger.cashInHand < 0 ? "ফান্ড ঘাটতি" : "হাতে আছে"}
                </span>
                <span
                  className={`text-sm font-bold tabular-nums-bn ${
                    ledger.cashInHand < 0 ? "text-[#B83227]" : "text-[#2E6B4E]"
                  }`}
                >
                  {formatTaka(ledger.cashInHand)}
                </span>
              </div>
              <div className="rounded-2xl bg-[#EFECE3] p-2.5">
                <span className="block text-[11px] text-[#596B61]">জনপ্রতি গড়</span>
                <span className="text-sm font-bold tabular-nums-bn">
                  {formatTaka(ledger.perPersonAverage)}
                </span>
              </div>
            </div>

            {categoryTotals.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold text-[#596B61]">খাত অনুযায়ী খরচ</p>
                <div className="flex flex-wrap gap-1.5">
                  {categoryTotals.map((cat) => (
                    <span
                      key={cat.id}
                      className="rounded-full border border-[#DED9CD] bg-white px-2.5 py-1 text-xs font-medium tabular-nums-bn"
                    >
                      {cat.label}: {formatTaka(cat.total)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="mb-2 text-xs font-semibold text-[#596B61]">
                কার কত হিসাব ({toBanglaNumber(ledger.friendBalances.length)} জন)
              </p>
              <div className="space-y-1.5">
                {ledger.friendBalances.map((fb) => (
                  <div
                    key={fb.friend.id}
                    className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold">{fb.friend.name}</span>
                      <span className="ml-2 text-[#596B61] tabular-nums-bn">
                        (দিয়েছে {formatTaka(fb.gave)}, ভাগ {formatTaka(fb.share)})
                      </span>
                    </div>
                    <span
                      className={`font-bold tabular-nums-bn ${
                        fb.balance > 0
                          ? "text-[#2E6B4E]"
                          : fb.balance < 0
                            ? "text-[#B83227]"
                            : "text-[#596B61]"
                      }`}
                    >
                      {fb.balance > 0
                        ? `ফেরত পাবে ${formatTaka(fb.balance)}`
                        : fb.balance < 0
                          ? `দিতে হবে ${formatTaka(Math.abs(fb.balance))}`
                          : "মিটে গেছে ✓"}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {ledger.suggestions.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold text-[#596B61]">কে কাকে কত দেবে</p>
                <div className="space-y-1.5">
                  {ledger.suggestions.map((s) => (
                    <div
                      key={s.key}
                      className="flex items-center justify-between rounded-xl border border-[#C6DFD1] bg-[#EDF6F0] px-3 py-2 text-xs font-semibold"
                    >
                      <span>
                        {s.fromName} → {s.toName}
                      </span>
                      <span className="text-[#2E6B4E] tabular-nums-bn">{formatTaka(s.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2.5">
          <Button type="button" variant="outline" onClick={handleCopySummary}>
            {copiedSummary ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copiedSummary ? "কপি হয়েছে" : "টেক্সট কপি"}
          </Button>
          <Button type="button" variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            প্রিন্ট / PDF
          </Button>
          {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
            <Button type="button" variant="secondary" onClick={handleNativeShare} disabled={exporting}>
              <Share2 className="h-4 w-4" />
              শেয়ার করুন
            </Button>
          )}
          <Button type="button" onClick={handleDownloadPng} disabled={exporting}>
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            ছবি ডাউনলোড (PNG)
          </Button>
        </div>
      </div>
    </ResponsiveSheet>
  );
}
