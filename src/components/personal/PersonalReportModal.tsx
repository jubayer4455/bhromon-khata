import { useRef, useState } from "react";
import { toPng } from "html-to-image";
import { Download, Loader2, Printer } from "lucide-react";
import { ZubroLogo } from "@/components/ZubroLogo";
import { Button } from "@/components/ui/button";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { useToast } from "@/contexts/ToastContext";
import { saveOrShareDataUrl } from "@/lib/export-file";
import { formatTaka } from "@/lib/format";
import type { MonthForecast, PersonalSummary } from "@/lib/personal-ledger";

interface PersonalReportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  monthLabel: string;
  summary: PersonalSummary;
  forecast: MonthForecast;
}

export function PersonalReportModal({
  open,
  onOpenChange,
  monthLabel,
  summary,
  forecast,
}: PersonalReportModalProps) {
  const { showToast } = useToast();
  const cardRef = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);

  const handleSavePng = async () => {
    if (!cardRef.current) return;
    setSaving(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: "#FAF7F0",
      });
      await saveOrShareDataUrl({
        dataUrl,
        filename: `zubro-cost-monthly-${Date.now()}.png`,
        shareTitle: `Zubro Cost রিপোর্ট — ${monthLabel}`,
      });
      showToast("মাসিক রিপোর্ট ছবি তৈরি হয়েছে ✓");
    } catch {
      showToast("রিপোর্ট ছবি তৈরি করা যায়নি", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={`মাসিক রিপোর্ট — ${monthLabel}`}
      description="ছবি (PNG) হিসেবে সেভ বা শেয়ার করুন, অথবা প্রিন্ট/PDF করুন।"
      maxWidthClass="sm:max-w-lg"
    >
      <div className="space-y-4">
        <div
          ref={cardRef}
          className="rounded-3xl border border-[var(--border)] bg-[#FAF7F0] p-5 text-[#1B2B22] space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <ZubroLogo className="h-9 w-9 rounded-xl" />
              <div>
                <p className="font-bold text-base leading-tight">Zubro Cost</p>
                <p className="text-[11px] text-[#536459]">মাসিক সারসংক্ষেপ · {monthLabel}</p>
              </div>
            </div>
            <span className="rounded-full bg-[#2E6B4E]/12 px-3 py-1 text-xs font-bold text-[#2E6B4E]">
              সঞ্চয় {forecast.savingsRatePct}%
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-white p-3 border border-[#E6E2D6]">
              <p className="text-[10px] text-[#536459]">আয়</p>
              <p className="text-sm font-bold text-[#1F7A4D] tabular-nums-bn">
                {formatTaka(summary.monthIncome)}
              </p>
            </div>
            <div className="rounded-2xl bg-white p-3 border border-[#E6E2D6]">
              <p className="text-[10px] text-[#536459]">খরচ</p>
              <p className="text-sm font-bold text-[#C84B59] tabular-nums-bn">
                {formatTaka(summary.monthExpense)}
              </p>
            </div>
            <div className="rounded-2xl bg-white p-3 border border-[#E6E2D6]">
              <p className="text-[10px] text-[#536459]">ফি/চার্জ</p>
              <p className="text-sm font-bold text-[#B3742B] tabular-nums-bn">
                {formatTaka(summary.monthFees)}
              </p>
            </div>
          </div>

          {summary.categoryTotals.length > 0 && (
            <div className="space-y-1.5 border-t border-[#E6E2D6] pt-3">
              <p className="text-[11px] font-bold text-[#536459]">শীর্ষ খরচের খাত</p>
              {summary.categoryTotals.slice(0, 6).map((c) => (
                <div key={c.category} className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />
                    {c.label}
                  </span>
                  <span className="font-bold tabular-nums-bn">{formatTaka(c.amount)}</span>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-[#E6E2D6] pt-2.5 text-[10px] text-[#536459]">
            <span>দৈনিক গড় খরচ: {formatTaka(forecast.dailyAvgExpense)}</span>
            <span>মোট ব্যালেন্স: {formatTaka(summary.totalBalance)}</span>
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            প্রিন্ট / PDF
          </Button>
          <Button type="button" onClick={() => void handleSavePng()} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            PNG ছবি সেভ
          </Button>
        </div>
      </div>
    </ResponsiveSheet>
  );
}
