import { useRef, useState, type ChangeEvent } from "react";
import {
  AlertCircle,
  Code2,
  Database,
  Download,
  ExternalLink,
  HardDrive,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { useToast } from "@/contexts/ToastContext";
import { GITHUB_REPO_URL } from "@/lib/app-info";
import { deviceStore } from "@/lib/device-store";
import { toBanglaNumber } from "@/lib/format";

interface BackupSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDataChanged: () => Promise<void>;
}

export function BackupSheet({ open, onOpenChange, onDataChanged }: BackupSheetProps) {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  const handleExportBackup = () => {
    const json = deviceStore.exportBackupJson();
    const blob = new Blob([json], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bhromon-khata-backup-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("ডিভাইস ব্যাকআপ ডাউনলোড হয়েছে ✓");
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const count = deviceStore.importBackupJson(text, "merge");
      await onDataChanged();
      showToast(`${toBanglaNumber(count)}টি ভ্রমণের ব্যাকআপ যুক্ত হয়েছে ✓`);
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

  const handleClearAll = async () => {
    deviceStore.clearAllData();
    await onDataChanged();
    setClearConfirmOpen(false);
    onOpenChange(false);
    showToast("এই ডিভাইসের সব ডেটা মুছে ফেলা হয়েছে");
  };

  return (
    <>
      <ResponsiveSheet
        open={open}
        onOpenChange={onOpenChange}
        title="ডিভাইস ডেটা ও ব্যাকআপ"
        description="আপনার সব ভ্রমণের হিসাব কেবল এই ডিভাইসেই সংরক্ষিত থাকে — কোনো আলাদা ডেটাবেস বা সার্ভার নেই।"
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
              ১০০% অন-ডিভাইস স্টোরেজ (সম্পূর্ণ অফলাইন)
            </div>
            <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
              যে ফোনে বা ব্রাউজারে অ্যাপটি ব্যবহার করবেন, সব ডেটা কেবল সেই ডিভাইসের ভেতরেই থাকবে।
              ফোন পরিবর্তন করলে নিচ থেকে ব্যাকআপ ডাউনলোড করে অন্য ডিভাইসে রিস্টোর করতে পারবেন।
            </p>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <Button type="button" onClick={handleExportBackup} className="w-full">
              <Download className="h-4 w-4" />
              ব্যাকআপ ডাউনলোড (JSON)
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

          <div className="rounded-2xl border border-[var(--border)] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Database className="h-4 w-4 text-[var(--primary)]" />
                নমুনা হিসাব ও ডেটা রিসেট
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={handleLoadSample}>
                <Sparkles className="h-3.5 w-3.5" />
                নমুনা ট্রিপ যোগ করুন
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
        description="এতে আপনার সব ভ্রমণ, খরচ, জমা ও বন্ধুর তালিকা এই ডিভাইস থেকে স্থায়ীভাবে মুছে যাবে। আগে ব্যাকআপ ডাউনলোড করে নিতে পারেন।"
        onConfirm={handleClearAll}
      />
    </>
  );
}
