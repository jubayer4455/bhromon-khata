import { useRef, useState, type ChangeEvent } from "react";
import {
  AlertCircle,
  Code2,
  Database,
  Download,
  ExternalLink,
  HardDrive,
  Lock,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { useToast } from "@/contexts/ToastContext";
import { GITHUB_REPO_URL } from "@/lib/app-info";
import { deviceStore } from "@/lib/device-store";
import { saveOrShareTextFile } from "@/lib/export-file";
import { toBanglaNumber } from "@/lib/format";
import {
  disablePinLock,
  enablePinLock,
  isPinLockEnabled,
  lockCurrentSession,
} from "@/lib/pin-lock";

interface BackupSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDataChanged: () => Promise<void>;
}

export function BackupSheet({ open, onOpenChange, onDataChanged }: BackupSheetProps) {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  const [pinEnabled, setPinEnabled] = useState<boolean>(() => isPinLockEnabled());
  const [pinDraft, setPinDraft] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);

  const handleExportBackup = async () => {
    setError(null);
    setExporting(true);
    try {
      const json = await deviceStore.exportFullBackupJson();
      const dateStamp = new Date().toISOString().slice(0, 10);
      const mode = await saveOrShareTextFile({
        filename: `zubro-cost-backup-${dateStamp}.json`,
        content: json,
        mimeType: "application/json;charset=utf-8;",
        shareTitle: "Zubro Cost পূর্ণ ব্যাকআপ",
      });
      showToast(
        mode === "native-share"
          ? "ব্যাকআপ ফাইল শেয়ার অপশন খোলা হয়েছে ✓"
          : "ডিভাইস ব্যাকআপ ডাউনলোড হয়েছে ✓"
      );
    } catch {
      setError("ব্যাকআপ তৈরি করতে সমস্যা হয়েছে।");
    } finally {
      setExporting(false);
    }
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const count = deviceStore.importBackupJson(text, "merge");
      await onDataChanged();
      showToast(
        count > 0
          ? `${toBanglaNumber(count)}টি ভ্রমণ ও ব্যক্তিগত হিসাব ব্যাকআপ যুক্ত হয়েছে ✓`
          : "ব্যক্তিগত হিসাবের ব্যাকআপ যুক্ত হয়েছে ✓"
      );
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ব্যাকআপ ফাইল পড়া যায়নি।");
    } finally {
      e.target.value = "";
    }
  };

  const handleLoadSample = async () => {
    setError(null);
    deviceStore.loadSampleTrip();
    await onDataChanged();
    showToast("নমুনা ভ্রমণ (কক্সবাজার ট্রিপ) যোগ হয়েছে ✓");
    onOpenChange(false);
  };

  const handleLoadSamplePersonal = async () => {
    setError(null);
    deviceStore.loadSamplePersonalData();
    await onDataChanged();
    showToast("নমুনা ব্যক্তিগত ও ভাঙানো হিসাব যোগ হয়েছে ✓");
    onOpenChange(false);
  };

  const handleClearAll = async () => {
    deviceStore.clearAllData();
    await onDataChanged();
    setClearConfirmOpen(false);
    onOpenChange(false);
    showToast("এই ডিভাইসের সব ডেটা মুছে ফেলা হয়েছে");
  };

  const handleEnablePin = async () => {
    setPinError(null);
    try {
      await enablePinLock(pinDraft.trim());
      setPinEnabled(true);
      setPinDraft("");
      showToast("৪ সংখ্যার প্রাইভেসি পিন চালু হয়েছে ✓");
    } catch (err) {
      setPinError(err instanceof Error ? err.message : "পিন সেট করা যায়নি।");
    }
  };

  const handleDisablePin = () => {
    disablePinLock();
    setPinEnabled(false);
    setPinError(null);
    showToast("পিন লক বন্ধ করা হয়েছে");
  };

  const handleLockNow = () => {
    lockCurrentSession();
    onOpenChange(false);
    window.location.reload();
  };

  return (
    <>
      <ResponsiveSheet
        open={open}
        onOpenChange={onOpenChange}
        title="ডিভাইস ডেটা, ব্যাকআপ ও নিরাপত্তা"
        description="আপনার ব্যক্তিগত পকেট ও ভ্রমণের সব হিসাব কেবল এই ডিভাইসেই সংরক্ষিত থাকে — কোনো আলাদা ডেটাবেস বা সার্ভার নেই।"
      >
        <div className="space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-[var(--negative-bg)] px-3.5 py-2.5 text-sm text-[var(--negative)]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)]/55 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--foreground)]">
              <HardDrive className="h-4 w-4 text-[var(--primary)]" />
              ১০০% অন-ডিভাইস স্টোরেজ (IndexedDB + LocalStorage)
            </div>
            <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
              আপনার সব হিসাব ও রসিদের ছবি কেবল এই ডিভাইসেই সংরক্ষিত থাকে। ফোন পরিবর্তন করলে
              নিচ থেকে ব্যাকআপ নিয়ে অন্য ডিভাইসে রিস্টোর করতে পারবেন।
            </p>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <Button type="button" onClick={() => void handleExportBackup()} disabled={exporting} className="w-full">
              <Download className="h-4 w-4" />
              {exporting ? "তৈরি হচ্ছে…" : "পূর্ণ ব্যাকআপ (JSON)"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
              className="w-full"
            >
              <Upload className="h-4 w-4" />
              ব্যাকআপ রিস্টোর করুন
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>

          {/* 4-digit Privacy PIN Lock */}
          <div className="rounded-2xl border border-[var(--border)] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                {pinEnabled ? (
                  <Lock className="h-4 w-4 text-[var(--positive)]" />
                ) : (
                  <ShieldCheck className="h-4 w-4 text-[var(--primary)]" />
                )}
                প্রাইভেসি পিন লক (৪ সংখ্যা)
              </div>
              {pinEnabled && (
                <span className="text-xs font-bold text-[var(--positive)]">চালু আছে ✓</span>
              )}
            </div>

            {pinEnabled ? (
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={handleLockNow}>
                  <Lock className="h-3.5 w-3.5" />
                  এখনই লক করুন
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={handleDisablePin}>
                  <Unlock className="h-3.5 w-3.5" />
                  পিন লক বন্ধ করুন
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <Input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="৪ সংখ্যার পিন (যেমন: 1234)"
                    value={pinDraft}
                    onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, "").slice(0, 4))}
                    className="h-9 text-xs"
                  />
                  <Button type="button" size="sm" className="h-9 shrink-0" onClick={() => void handleEnablePin()}>
                    সেট করুন
                  </Button>
                </div>
                {pinError && <p className="text-xs text-[var(--negative)]">{pinError}</p>}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--border)] p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Database className="h-4 w-4 text-[var(--primary)]" />
              নমুনা হিসাব ও ডেটা রিসেট
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={handleLoadSamplePersonal}>
                <Sparkles className="h-3.5 w-3.5" />
                নমুনা পকেট হিসাব যোগ
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={handleLoadSample}>
                <Sparkles className="h-3.5 w-3.5" />
                নমুনা ট্রিপ যোগ
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setClearConfirmOpen(true)}
                className="text-[var(--negative)] hover:bg-[var(--negative-bg)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                সব ডেটা মুছুন
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-[var(--border)]/80 bg-[var(--background)]/75 px-4 py-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--muted-foreground)]">
              <Code2 className="h-4 w-4 text-[var(--primary)]" />
              ওপেন সোর্স অ্যাপ · MIT License
            </span>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-bold text-[var(--primary)] hover:underline"
            >
              GitHub
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </ResponsiveSheet>

      <ConfirmDialog
        open={clearConfirmOpen}
        onOpenChange={setClearConfirmOpen}
        title="এই ডিভাইসের সব ডেটা মুছে ফেলবেন?"
        description="এতে আপনার ব্যক্তিগত ওয়ালেট, খরচ, ধার-দেনা, সব ভ্রমণ এবং রসিদের ছবি এই ডিভাইস থেকে স্থায়ীভাবে মুছে যাবে।"
        onConfirm={handleClearAll}
      />
    </>
  );
}
