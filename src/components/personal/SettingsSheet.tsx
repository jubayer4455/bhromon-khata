import { useRef, useState, type ChangeEvent } from "react";
import {
  AlertCircle,
  Bell,
  Code2,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Globe,
  HardDrive,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Unlock,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input, Label } from "@/components/ui/input";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { Switch } from "@/components/ui/switch";
import { usePreferences } from "@/contexts/PreferencesContext";
import { useToast } from "@/contexts/ToastContext";
import {
  APK_DOWNLOAD_FILENAME,
  APK_DOWNLOAD_URL,
  APK_SIZE_LABEL,
  APP_VERSION,
  GITHUB_REPO_URL,
  isNativeAndroidApp,
  toBanglaVersion,
} from "@/lib/app-info";
import { decryptBackupJson, encryptBackupJson, isEncryptedBackup } from "@/lib/crypto-backup";
import { parsePersonalCsv, type ImportedCsvRow } from "@/lib/csv-import";
import { dataService } from "@/lib/data-service";
import { deviceStore } from "@/lib/device-store";
import { saveOrShareTextFile } from "@/lib/export-file";
import { toBanglaNumber } from "@/lib/format";
import { CUSTOM_CATEGORY_COLORS } from "@/lib/personal-categories";
import {
  disablePinLock,
  enablePinLock,
  isPinLockEnabled,
  lockCurrentSession,
} from "@/lib/pin-lock";
import { checkLatestRelease, type ReleaseCheckResult } from "@/lib/update-check";
import type { CustomCategory, PersonalWallet } from "@/types/database";

interface SettingsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  wallets: PersonalWallet[];
  customCategories: CustomCategory[];
  onDataChanged: () => Promise<void>;
}

export function SettingsSheet({
  open,
  onOpenChange,
  wallets,
  customCategories,
  onDataChanged,
}: SettingsSheetProps) {
  const { showToast } = useToast();
  const {
    hideBalances,
    toggleHideBalances,
    language,
    setLanguage,
    t,
    lastBackupAt,
    markBackedUpNow,
    isBackupOverdue,
    dailyReminderEnabled,
    dailyReminderTime,
    setDailyReminder,
  } = usePreferences();

  const isAndroid = isNativeAndroidApp();
  const backupInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [backupPassword, setBackupPassword] = useState("");
  const [pendingEncryptedRaw, setPendingEncryptedRaw] = useState<string | null>(null);
  const [decryptPassword, setDecryptPassword] = useState("");

  const [csvPreviewRows, setCsvPreviewRows] = useState<ImportedCsvRow[] | null>(null);

  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [pinEnabled, setPinEnabled] = useState<boolean>(() => isPinLockEnabled());
  const [pinDraft, setPinDraft] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);

  // Custom category draft
  const [catLabel, setCatLabel] = useState("");
  const [catKind, setCatKind] = useState<"expense" | "income">("expense");
  const [catColor, setCatColor] = useState<string>(CUSTOM_CATEGORY_COLORS[0]);

  // Update check
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<ReleaseCheckResult | null>(null);

  const handleExportBackup = async (encrypted: boolean) => {
    setError(null);
    setExporting(true);
    try {
      let content = await deviceStore.exportFullBackupJson();
      let filename = `zubro-cost-backup-${new Date().toISOString().slice(0, 10)}.json`;
      if (encrypted) {
        content = await encryptBackupJson(content, backupPassword);
        filename = `zubro-cost-encrypted-${new Date().toISOString().slice(0, 10)}.json`;
      }
      const mode = await saveOrShareTextFile({
        filename,
        content,
        mimeType: "application/json;charset=utf-8;",
        shareTitle: "Zubro Cost ব্যাকআপ",
      });
      markBackedUpNow();
      setBackupPassword("");
      showToast(
        mode === "native-share"
          ? t("ব্যাকআপ ফাইল শেয়ার অপশন খোলা হয়েছে ✓", "Backup share opened ✓")
          : encrypted
            ? t("পাসওয়ার্ড-সুরক্ষিত ব্যাকআপ ডাউনলোড হয়েছে ✓", "Encrypted backup downloaded ✓")
            : t("পূর্ণ ব্যাকআপ ডাউনলোড হয়েছে ✓", "Backup downloaded ✓")
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : t("ব্যাকআপ তৈরি করতে সমস্যা হয়েছে।", "Backup failed."));
    } finally {
      setExporting(false);
    }
  };

  const applyRestoredJson = async (plainJson: string) => {
    const count = deviceStore.importBackupJson(plainJson, "merge");
    await onDataChanged();
    showToast(
      count > 0
        ? `${toBanglaNumber(count)}টি ভ্রমণ ও ব্যক্তিগত হিসাব যুক্ত হয়েছে ✓`
        : t("ব্যাকআপ রিস্টোর হয়েছে ✓", "Backup restored ✓")
    );
    setPendingEncryptedRaw(null);
    setDecryptPassword("");
    onOpenChange(false);
  };

  const handleImportBackupFile = async (e: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      if (isEncryptedBackup(text)) {
        setPendingEncryptedRaw(text);
        return;
      }
      await applyRestoredJson(text);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("ব্যাকআপ ফাইল পড়া যায়নি।", "Could not read backup file."));
    } finally {
      e.target.value = "";
    }
  };

  const handleDecryptAndRestore = async () => {
    if (!pendingEncryptedRaw) return;
    setError(null);
    try {
      const plain = await decryptBackupJson(pendingEncryptedRaw, decryptPassword);
      await applyRestoredJson(plain);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ডিক্রিপ্ট করা যায়নি।");
    }
  };

  const handleCsvFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const rows = parsePersonalCsv(text, wallets);
      if (rows.length === 0) {
        setError(t("CSV ফাইলে কোনো বৈধ লেনদেন পাওয়া যায়নি।", "No valid rows found in CSV."));
        return;
      }
      setCsvPreviewRows(rows);
    } catch {
      setError(t("CSV ফাইল পড়া যায়নি।", "Failed to parse CSV file."));
    } finally {
      e.target.value = "";
    }
  };

  const handleConfirmCsvImport = async () => {
    if (!csvPreviewRows || csvPreviewRows.length === 0) return;
    const count = await dataService.bulkAddPersonalTransactions(
      csvPreviewRows.map((r) => ({ ...r, purpose: null }))
    );
    await onDataChanged();
    setCsvPreviewRows(null);
    showToast(`${toBanglaNumber(count)}টি লেনদেন CSV থেকে ইমপোর্ট হয়েছে ✓`);
  };

  const handleAddCategory = async () => {
    if (!catLabel.trim()) return;
    await dataService.saveCustomCategory({
      label: catLabel,
      kind: catKind,
      color: catColor,
    });
    setCatLabel("");
    await onDataChanged();
    showToast(t("নতুন ক্যাটাগরি যোগ হয়েছে ✓", "Custom category added ✓"));
  };

  const handleToggleReminder = async (checked: boolean) => {
    if (checked && typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        await Notification.requestPermission();
      }
    }
    setDailyReminder(checked);
    showToast(
      checked
        ? t("দৈনিক রিমাইন্ডার চালু হয়েছে ✓", "Daily reminder enabled ✓")
        : t("দৈনিক রিমাইন্ডার বন্ধ হয়েছে", "Daily reminder disabled")
    );
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setError(null);
    try {
      const info = await checkLatestRelease(APP_VERSION);
      setUpdateInfo(info);
      if (!info.hasUpdate) {
        showToast(t("আপনি সর্বশেষ ভার্সন ব্যবহার করছেন ✓", "You are on the latest version ✓"));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "আপডেট যাচাই করা যায়নি।");
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleEnablePin = async () => {
    setPinError(null);
    try {
      await enablePinLock(pinDraft.trim());
      setPinEnabled(true);
      setPinDraft("");
      showToast(t("৪ সংখ্যার পিন লক চালু হয়েছে ✓", "PIN lock enabled ✓"));
    } catch (err) {
      setPinError(err instanceof Error ? err.message : "পিন সেট করা যায়নি।");
    }
  };

  return (
    <>
      <ResponsiveSheet
        open={open}
        onOpenChange={onOpenChange}
        title={t("সেটিংস ও ব্যাকআপ", "Settings & Backup")}
        description={t(
          "সব তথ্য ১০০% এই ডিভাইসেই সংরক্ষিত। কোনো লগইন বা সার্ভার নেই।",
          "All data stays 100% on this device — zero login or cloud database."
        )}
        maxWidthClass="sm:max-w-lg"
      >
        <div className="space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-[var(--negative-bg)] px-3.5 py-2.5 text-xs text-[var(--negative)]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Quick Display & Privacy Switches */}
          <div className="rounded-2xl border border-[var(--border)] divide-y divide-[var(--border)]/60">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="flex items-center gap-2.5 text-sm font-medium">
                {hideBalances ? (
                  <EyeOff className="h-4 w-4 text-[var(--primary)]" />
                ) : (
                  <Eye className="h-4 w-4 text-[var(--primary)]" />
                )}
                <span>{t("টাকার অঙ্ক লুকান", "Hide Balances")}</span>
              </div>
              <Switch checked={hideBalances} onCheckedChange={toggleHideBalances} />
            </div>

            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="flex items-center gap-2.5 text-sm font-medium">
                <Globe className="h-4 w-4 text-[var(--primary)]" />
                <span>{t("ভাষা / Language", "Language / ভাষা")}</span>
              </div>
              <div className="flex items-center rounded-xl border border-[var(--border)] p-0.5 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setLanguage("bn")}
                  className={`rounded-lg px-2.5 py-1 cursor-pointer ${
                    language === "bn" ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : ""
                  }`}
                >
                  বাং
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage("en")}
                  className={`rounded-lg px-2.5 py-1 cursor-pointer ${
                    language === "en" ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : ""
                  }`}
                >
                  EN
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Bell className="h-4 w-4 text-[var(--primary)]" />
                  <span>{t("দৈনিক খরচ রিমাইন্ডার", "Daily Reminder")}</span>
                </div>
                <p className="text-[11px] text-[var(--muted-foreground)] pl-6">
                  {t("অ্যাপ খোলা বা ব্যাকগ্রাউন্ডে থাকলে সতর্ক করবে", "Notifies when app/PWA is active")}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {dailyReminderEnabled && (
                  <input
                    type="time"
                    value={dailyReminderTime}
                    onChange={(e) => setDailyReminder(true, e.target.value)}
                    className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
                  />
                )}
                <Switch checked={dailyReminderEnabled} onCheckedChange={(v) => void handleToggleReminder(v)} />
              </div>
            </div>
          </div>

          {/* Backup & Encrypted JSON */}
          <div className="rounded-2xl border border-[var(--border)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-bold">
                <HardDrive className="h-4 w-4 text-[var(--primary)]" />
                {t("ব্যাকআপ ও রিস্টোর", "Backup & Restore")}
              </span>
              {isBackupOverdue && (
                <Badge variant="outline" className="text-[10px] text-amber-800 border-amber-300 bg-amber-50">
                  {lastBackupAt ? t("৭+ দিন হয়েছে", "7+ days old") : t("এখনো ব্যাকআপ নেননি", "Not backed up")}
                </Badge>
              )}
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                type="button"
                size="sm"
                onClick={() => void handleExportBackup(false)}
                disabled={exporting}
              >
                <Download className="h-4 w-4" />
                {t("JSON ব্যাকআপ", "JSON Backup")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => backupInputRef.current?.click()}
              >
                <Upload className="h-4 w-4" />
                {t("ফাইল রিস্টোর", "Restore File")}
              </Button>
            </div>

            <div className="flex gap-2">
              <Input
                type="password"
                placeholder={t("পাসওয়ার্ড দিয়ে এনক্রিপ্ট (ঐচ্ছিক, ৪+ অক্ষর)", "Password for encrypted backup")}
                value={backupPassword}
                onChange={(e) => setBackupPassword(e.target.value)}
                className="h-9 text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={exporting || backupPassword.trim().length < 4}
                onClick={() => void handleExportBackup(true)}
                className="shrink-0 h-9"
              >
                <Lock className="h-3.5 w-3.5" />
                {t("লক ব্যাকআপ", "Encrypted")}
              </Button>
            </div>

            {pendingEncryptedRaw && (
              <div className="rounded-xl border border-[var(--primary)]/30 bg-[var(--secondary)]/55 p-3 space-y-2">
                <Label className="text-xs">
                  {t("এনক্রিপ্টেড ব্যাকআপ খুলতে পাসওয়ার্ড দিন:", "Enter backup password:")}
                </Label>
                <div className="flex gap-2">
                  <Input
                    type="password"
                    value={decryptPassword}
                    onChange={(e) => setDecryptPassword(e.target.value)}
                    placeholder="Password"
                    className="h-9 text-xs"
                  />
                  <Button type="button" size="sm" onClick={() => void handleDecryptAndRestore()} className="h-9">
                    {t("খুলুন", "Unlock")}
                  </Button>
                </div>
              </div>
            )}

            <input
              ref={backupInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportBackupFile}
              className="hidden"
            />
          </div>

          {/* CSV Import */}
          <div className="rounded-2xl border border-[var(--border)] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-sm font-bold">
                <FileSpreadsheet className="h-4 w-4 text-[var(--primary)]" />
                {t("CSV ইমপোর্ট (ব্যাংক / শিট)", "Import CSV")}
              </span>
              <Button type="button" size="sm" variant="outline" onClick={() => csvInputRef.current?.click()}>
                {t("ফাইল বাছুন", "Choose CSV")}
              </Button>
            </div>
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvFileSelected}
              className="hidden"
            />
            {csvPreviewRows && (
              <div className="rounded-xl bg-[var(--secondary)]/55 p-3 space-y-2 text-xs">
                <p className="font-bold">
                  {toBanglaNumber(csvPreviewRows.length)}টি লেনদেন পাওয়া গেছে। ইমপোর্ট করবেন?
                </p>
                <div className="flex gap-2">
                  <Button type="button" size="sm" onClick={() => void handleConfirmCsvImport()}>
                    {t("ইমপোর্ট করুন", "Import All")}
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => setCsvPreviewRows(null)}>
                    {t("বাতিল", "Cancel")}
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Custom Categories */}
          <div className="rounded-2xl border border-[var(--border)] p-4 space-y-3">
            <span className="flex items-center gap-2 text-sm font-bold">
              <Tag className="h-4 w-4 text-[var(--primary)]" />
              {t("কাস্টম ক্যাটাগরি", "Custom Categories")}
            </span>
            <div className="flex flex-wrap gap-2">
              <Input
                value={catLabel}
                onChange={(e) => setCatLabel(e.target.value)}
                placeholder={t("যেমন: টিউশন, পোষা প্রাণী", "e.g., Tuition, Pets")}
                className="h-9 flex-1 min-w-[140px] text-xs"
              />
              <select
                value={catKind}
                onChange={(e) => setCatKind(e.target.value as "expense" | "income")}
                className="h-9 rounded-xl border border-[var(--input)] bg-[var(--background)] px-2 text-xs font-semibold"
              >
                <option value="expense">{t("খরচ", "Expense")}</option>
                <option value="income">{t("আয়", "Income")}</option>
              </select>
              <Button type="button" size="sm" className="h-9" onClick={() => void handleAddCategory()}>
                <Plus className="h-3.5 w-3.5" />
                {t("যোগ", "Add")}
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CUSTOM_CATEGORY_COLORS.map((col) => (
                <button
                  key={col}
                  type="button"
                  aria-label={`Color ${col}`}
                  onClick={() => setCatColor(col)}
                  className={`h-5 w-5 rounded-full cursor-pointer ${
                    catColor === col ? "ring-2 ring-offset-2 ring-[var(--primary)]" : ""
                  }`}
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>
            {customCategories.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {customCategories.map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--secondary)]/60 px-2.5 py-1 text-xs font-semibold"
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />
                    {c.label}
                    <button
                      type="button"
                      aria-label={`${c.label} মুছুন`}
                      onClick={async () => {
                        await dataService.deleteCustomCategory(c.id);
                        await onDataChanged();
                      }}
                      className="text-[var(--muted-foreground)] hover:text-[var(--negative)] cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 4-digit PIN Lock */}
          <div className="rounded-2xl border border-[var(--border)] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold">
                {pinEnabled ? (
                  <Lock className="h-4 w-4 text-[var(--positive)]" />
                ) : (
                  <ShieldCheck className="h-4 w-4 text-[var(--primary)]" />
                )}
                {t("৪-সংখ্যার পিন লক", "4-Digit PIN Lock")}
              </div>
              {pinEnabled && <Badge variant="positive">{t("চালু", "ON")}</Badge>}
            </div>

            {pinEnabled ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    lockCurrentSession();
                    onOpenChange(false);
                    window.location.reload();
                  }}
                >
                  <Lock className="h-3.5 w-3.5" />
                  {t("এখনই লক", "Lock Now")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    disablePinLock();
                    setPinEnabled(false);
                    showToast(t("পিন লক বন্ধ করা হয়েছে", "PIN lock disabled"));
                  }}
                >
                  <Unlock className="h-3.5 w-3.5" />
                  {t("বন্ধ করুন", "Disable")}
                </Button>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex gap-2">
                  <Input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="1234"
                    value={pinDraft}
                    onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, "").slice(0, 4))}
                    className="h-9 text-xs"
                  />
                  <Button type="button" size="sm" className="h-9 shrink-0" onClick={() => void handleEnablePin()}>
                    {t("সেট করুন", "Set PIN")}
                  </Button>
                </div>
                {pinError && <p className="text-xs text-[var(--negative)]">{pinError}</p>}
              </div>
            )}
          </div>

          {/* Update Check, Sample Data, Reset */}
          <div className="rounded-2xl border border-[var(--border)] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-sm font-bold">
                <Database className="h-4 w-4 text-[var(--primary)]" />
                {t("অ্যাপ ও ডেটা", "App & Data")} (v{toBanglaVersion(APP_VERSION)})
              </span>
              <Button type="button" size="sm" variant="outline" onClick={() => void handleCheckUpdate()} disabled={checkingUpdate}>
                <RefreshCw className={`h-3.5 w-3.5 ${checkingUpdate ? "animate-spin" : ""}`} />
                {t("আপডেট চেক", "Check Update")}
              </Button>
            </div>

            {updateInfo?.hasUpdate && (
              <div className="flex items-center justify-between rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-900">
                <span className="font-bold">নতুন ভার্সন v{updateInfo.latestVersion} পাওয়া গেছে!</span>
                <a
                  href={updateInfo.apkUrl ?? updateInfo.releaseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold underline"
                >
                  ডাউনলোড
                </a>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {!isAndroid && (
                <Button asChild type="button" size="sm" variant="secondary">
                  <a href={APK_DOWNLOAD_URL} download={APK_DOWNLOAD_FILENAME}>
                    <Download className="h-3.5 w-3.5" />
                    APK ({APK_SIZE_LABEL})
                  </a>
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={async () => {
                  deviceStore.loadSamplePersonalData();
                  await onDataChanged();
                  showToast("নমুনা পকেট হিসাব যোগ হয়েছে ✓");
                  onOpenChange(false);
                }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {t("নমুনা পকেট", "Sample Pocket")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={async () => {
                  deviceStore.loadSampleTrip();
                  await onDataChanged();
                  showToast("নমুনা ভ্রমণ যোগ হয়েছে ✓");
                  onOpenChange(false);
                }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {t("নমুনা ট্রিপ", "Sample Trip")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setClearConfirmOpen(true)}
                className="text-[var(--negative)] hover:bg-[var(--negative-bg)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t("সব মুছুন", "Clear All")}
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-[var(--border)]/80 bg-[var(--background)]/75 px-4 py-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--muted-foreground)]">
              <Code2 className="h-4 w-4 text-[var(--primary)]" />
              Open Source · MIT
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
        title={t("সব ডেটা মুছে ফেলবেন?", "Delete all device data?")}
        description={t(
          "ব্যক্তিগত ওয়ালেট, খরচ, ধার-দেনা, ভ্রমণ ও রসিদের ছবি স্থায়ীভাবে মুছে যাবে।",
          "All wallets, expenses, debts, trips and receipt images will be permanently erased."
        )}
        onConfirm={async () => {
          deviceStore.clearAllData();
          await onDataChanged();
          setClearConfirmOpen(false);
          onOpenChange(false);
          showToast(t("সব ডেটা মুছে ফেলা হয়েছে", "All data cleared"));
        }}
      />
    </>
  );
}
