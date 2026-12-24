import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  AlertCircle,
  Camera,
  Coins,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  MessageSquareText,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/contexts/ToastContext";
import { FOREIGN_CURRENCIES, QUICK_ADD_AMOUNTS } from "@/lib/currencies";
import { dataService } from "@/lib/data-service";
import {
  formatTaka,
  parseNonNegativeAmount,
  parsePositiveAmount,
  todayIsoDate,
  toBanglaNumber,
} from "@/lib/format";
import { compressReceiptImage } from "@/lib/image-compress";
import { getReceiptImage, saveReceiptImage } from "@/lib/indexed-db";
import {
  getAllPersonalCategories,
} from "@/lib/personal-categories";
import { calculateCashoutFee } from "@/lib/personal-ledger";
import { parseQuickPersonalText } from "@/lib/quick-parse";
import { parseFinancialSms } from "@/lib/sms-parse";
import { validatePersonalTransactionInput } from "@/lib/validation";
import type {
  CustomCategory,
  MoneyBreakdownBatch,
  PersonalCategory,
  PersonalTransaction,
  PersonalTransactionKind,
  PersonalWallet,
} from "@/types/database";

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
}

interface PersonalTransactionSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  wallets: PersonalWallet[];
  activeBreakdowns: MoneyBreakdownBatch[];
  customCategories?: CustomCategory[];
  initialKind?: PersonalTransactionKind;
  initialBreakdownId?: string | null;
  initialWalletId?: string | null;
  editingTx?: PersonalTransaction | null;
  duplicatingTx?: PersonalTransaction | null;
  onSaved: () => Promise<void>;
}

export function PersonalTransactionSheet({
  open,
  onOpenChange,
  wallets,
  activeBreakdowns,
  customCategories = [],
  initialKind = "expense",
  initialBreakdownId = null,
  initialWalletId = null,
  editingTx = null,
  duplicatingTx = null,
  onSaved,
}: PersonalTransactionSheetProps) {
  const { showToast } = useToast();
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const defaultWalletId = initialWalletId || wallets[0]?.id || "";
  const secondWalletId = wallets.find((w) => w.id !== defaultWalletId)?.id ?? "";

  const [quickDraft, setQuickDraft] = useState("");
  const [listening, setListening] = useState(false);
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [smsOpen, setSmsOpen] = useState(false);
  const [smsDraft, setSmsDraft] = useState("");

  const [kind, setKind] = useState<PersonalTransactionKind>(initialKind);
  const [title, setTitle] = useState("");
  const [purpose, setPurpose] = useState("");
  const [category, setCategory] = useState<PersonalCategory>("food");
  const [amountInput, setAmountInput] = useState("");
  const [feeInput, setFeeInput] = useState("");
  const [walletId, setWalletId] = useState(defaultWalletId);
  const [toWalletId, setToWalletId] = useState(secondWalletId);
  const [breakdownId, setBreakdownId] = useState<string>(initialBreakdownId ?? "none");
  const [occurredOn, setOccurredOn] = useState(todayIsoDate());
  const [note, setNote] = useState("");

  const [useForeign, setUseForeign] = useState(false);
  const [foreignAmount, setForeignAmount] = useState("");
  const [foreignCurrency, setForeignCurrency] = useState<string>("USD");
  const [exchangeRate, setExchangeRate] = useState("120");

  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      recognitionRef.current?.abort();
      setListening(false);
      return;
    }

    setError(null);
    setQuickDraft("");
    setSmsOpen(false);
    setSmsDraft("");
    setShowMoreOptions(Boolean(editingTx?.note || editingTx?.purpose || editingTx?.receipt_id || editingTx?.foreign_amount));

    const sourceTx = editingTx ?? duplicatingTx;
    if (sourceTx) {
      setKind(sourceTx.kind);
      setTitle(sourceTx.title);
      setPurpose(sourceTx.purpose ?? "");
      setCategory(sourceTx.category);
      setAmountInput(String(sourceTx.amount));
      setFeeInput(sourceTx.fee_amount > 0 ? String(sourceTx.fee_amount) : "");
      setWalletId(sourceTx.wallet_id);
      setToWalletId(sourceTx.to_wallet_id ?? secondWalletId);
      setBreakdownId(sourceTx.breakdown_id ?? "none");
      setOccurredOn(editingTx ? editingTx.occurred_on : todayIsoDate());
      setNote(sourceTx.note ?? "");
      if (sourceTx.foreign_amount && sourceTx.foreign_currency && sourceTx.exchange_rate) {
        setUseForeign(true);
        setForeignAmount(String(sourceTx.foreign_amount));
        setForeignCurrency(sourceTx.foreign_currency);
        setExchangeRate(String(sourceTx.exchange_rate));
      } else {
        setUseForeign(false);
        setForeignAmount("");
        setForeignCurrency("USD");
        setExchangeRate("120");
      }
      if (editingTx?.receipt_id) {
        setReceiptId(editingTx.receipt_id);
        void getReceiptImage(editingTx.receipt_id).then((img) => setReceiptPreview(img));
      } else {
        setReceiptId(null);
        setReceiptPreview(null);
      }
      return;
    }

    setKind(initialKind);
    setTitle("");
    setPurpose("");
    setCategory(
      initialKind === "income" ? "salary" : initialKind === "transfer" ? "cashout" : "food"
    );
    setAmountInput("");
    setFeeInput("");
    setWalletId(initialWalletId || wallets[0]?.id || "");
    setToWalletId(
      wallets.find((w) => w.id !== (initialWalletId || wallets[0]?.id))?.id ?? ""
    );
    setBreakdownId(initialBreakdownId ?? "none");
    setOccurredOn(todayIsoDate());
    setNote("");
    setUseForeign(false);
    setForeignAmount("");
    setForeignCurrency("USD");
    setExchangeRate("120");
    setReceiptId(null);
    setReceiptPreview(null);
  }, [
    open,
    editingTx,
    duplicatingTx,
    initialKind,
    initialBreakdownId,
    initialWalletId,
    wallets,
    secondWalletId,
  ]);

  const speechSupported =
    typeof window !== "undefined" &&
    Boolean(
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition
    );

  const applyQuickText = (raw: string) => {
    const parsed = parseQuickPersonalText(raw, wallets);
    if (parsed.title) setTitle(parsed.title);
    if (parsed.amount !== undefined) setAmountInput(String(parsed.amount));
    if (parsed.kind) setKind(parsed.kind);
    if (parsed.category) setCategory(parsed.category);
    if (parsed.walletId) setWalletId(parsed.walletId);
    setError(null);
  };

  const handleQuickKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      applyQuickText(quickDraft);
    }
  };

  const toggleVoiceInput = () => {
    if (listening) {
      recognitionRef.current?.abort();
      setListening(false);
      return;
    }
    const win = window as unknown as Record<string, new () => SpeechRecognitionInstance>;
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = "bn-BD";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const text = event.results?.[0]?.[0]?.transcript?.trim() ?? "";
      if (text) {
        setQuickDraft(text);
        applyQuickText(text);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const handleForeignChange = (nextAmt: string, nextRate: string) => {
    setForeignAmount(nextAmt);
    setExchangeRate(nextRate);
    const a = parsePositiveAmount(nextAmt);
    const r = parsePositiveAmount(nextRate);
    if (a && r) {
      setAmountInput(String(Math.round(a * r)));
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressing(true);
    try {
      const dataUrl = await compressReceiptImage(file);
      const nextId = receiptId ?? `rcpt_p_${crypto.randomUUID()}`;
      setReceiptId(nextId);
      setReceiptPreview(dataUrl);
    } catch {
      setError("রসিদের ছবি প্রক্রিয়া করা যায়নি।");
    } finally {
      setCompressing(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const err = validatePersonalTransactionInput({
      kind,
      title,
      purpose,
      amount: amountInput,
      fee_amount: feeInput || "0",
      wallet_id: walletId,
      to_wallet_id: kind === "transfer" ? toWalletId : null,
      occurred_on: occurredOn,
      note,
    });
    if (err) {
      setError(err);
      return;
    }

    const parsedAmt = parsePositiveAmount(amountInput)!;
    const parsedFee = feeInput.trim() ? (parseNonNegativeAmount(feeInput) ?? 0) : 0;

    setSubmitting(true);
    try {
      if (receiptId && receiptPreview) {
        await saveReceiptImage(receiptId, receiptPreview);
      }

      await dataService.savePersonalTransaction({
        txId: editingTx?.id,
        kind,
        title: title.trim(),
        purpose: purpose.trim() || null,
        category: kind === "transfer" ? "cashout" : category,
        amount: parsedAmt,
        fee_amount: parsedFee,
        wallet_id: walletId,
        to_wallet_id: kind === "transfer" ? toWalletId : null,
        breakdown_id: kind === "expense" && breakdownId !== "none" ? breakdownId : null,
        occurred_on: occurredOn,
        note: note.trim() || null,
        receipt_id: receiptId,
        foreign_amount: useForeign ? parsePositiveAmount(foreignAmount) : null,
        foreign_currency: useForeign && parsePositiveAmount(foreignAmount) ? foreignCurrency : null,
        exchange_rate: useForeign ? parsePositiveAmount(exchangeRate) : null,
      });

      await onSaved();
      showToast(
        editingTx
          ? "হিসাব আপডেট হয়েছে ✓"
          : kind === "income"
            ? "আয়/জমা যোগ হয়েছে ✓"
            : kind === "transfer"
              ? "ওয়ালেট ট্রান্সফার সম্পন্ন হয়েছে ✓"
              : "খরচ সেভ হয়েছে ✓"
      );
      onOpenChange(false);
    } catch (e2) {
      setError(e2 instanceof Error ? e2.message : "হিসাব সংরক্ষণ করা যায়নি।");
    } finally {
      setSubmitting(false);
    }
  };

  const applySmsText = (raw: string) => {
    const parsed = parseFinancialSms(raw);
    if (!parsed) {
      setError("SMS থেকে টাকার অঙ্ক শনাক্ত করা যায়নি।");
      return;
    }
    setKind(parsed.kind);
    setTitle(parsed.title);
    setAmountInput(String(parsed.amount));
    setFeeInput(parsed.fee > 0 ? String(parsed.fee) : "");
    setCategory(parsed.category);
    setNote(parsed.note);
    const matchedW = wallets.find((w) => w.type === parsed.walletType);
    if (matchedW) setWalletId(matchedW.id);
    if (parsed.kind === "transfer") {
      const cashW = wallets.find((w) => w.type === "cash" && w.id !== matchedW?.id);
      if (cashW) setToWalletId(cashW.id);
    }
    setSmsOpen(false);
    setSmsDraft("");
    setShowMoreOptions(true);
    setError(null);
    showToast(
      parsed.suggestBreakdown
        ? "ক্যাশ-আউট SMS শনাক্ত হয়েছে ✓ (ফর্ম যাচাই করে সেভ করুন)"
        : "SMS থেকে হিসাব বসানো হয়েছে ✓"
    );
  };

  const handlePasteSmsClipboard = async () => {
    try {
      if (navigator.clipboard?.readText) {
        const clip = await navigator.clipboard.readText();
        if (clip.trim()) {
          applySmsText(clip);
          return;
        }
      }
    } catch {
      // fall through to manual box
    }
    setSmsOpen((v) => !v);
  };

  const categoryList = getAllPersonalCategories(
    kind === "income" ? "income" : "expense",
    customCategories
  );

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={editingTx ? "লেনদেন সম্পাদনা করুন" : "নতুন ব্যক্তিগত হিসাব যোগ"}
      description="খরচ, আয়, কিংবা বিকাশ/নগদ থেকে ক্যাশ-আউট লিখে আপনার ওয়ালেট আপডেট রাখুন।"
      maxWidthClass="sm:max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-[var(--negative-bg)] px-3.5 py-2.5 text-sm text-[var(--negative)]"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Mode Selector */}
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--secondary)]/65 p-1">
          {(
            [
              { id: "expense", label: "খরচ / ভাঙা" },
              { id: "income", label: "আয় / জমা" },
              { id: "transfer", label: "ক্যাশ-আউট / ট্রান্সফার" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setKind(tab.id);
                if (tab.id === "income" && category === "food") setCategory("salary");
                if (tab.id === "expense" && category === "salary") setCategory("food");
              }}
              className={`rounded-xl px-2 py-2 text-xs font-bold transition-all cursor-pointer ${
                kind === tab.id
                  ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                  : "text-[var(--muted-foreground)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Quick smart text + SMS paste + Bangla voice input */}
        {!editingTx && (
          <div className="rounded-2xl border border-dashed border-[var(--primary)]/35 bg-[var(--secondary)]/40 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[var(--primary)]">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                দ্রুত এন্ট্রি বা SMS
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handlePasteSmsClipboard()}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--card)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--primary)] border border-[var(--border)] cursor-pointer hover:bg-[var(--secondary)]"
                >
                  <MessageSquareText className="h-3 w-3" />
                  SMS পেস্ট
                </button>
                {speechSupported && (
                  <button
                    type="button"
                    onClick={toggleVoiceInput}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold cursor-pointer ${
                      listening
                        ? "bg-rose-600 text-white animate-pulse"
                        : "bg-[var(--card)] text-[var(--primary)] border border-[var(--border)]"
                    }`}
                  >
                    {listening ? <MicOff className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
                    {listening ? "শুনছি…" : "ভয়েস"}
                  </button>
                )}
              </div>
            </div>
            {smsOpen ? (
              <div className="space-y-2">
                <Textarea
                  placeholder="bKash / Nagad / Bank SMS এখানে পেস্ট করুন…"
                  value={smsDraft}
                  onChange={(e) => setSmsDraft(e.target.value)}
                  className="min-h-[68px] text-xs bg-[var(--card)]"
                />
                <div className="flex justify-end gap-2">
                  <Button type="button" size="sm" variant="ghost" onClick={() => setSmsOpen(false)} className="h-8 text-xs">
                    বন্ধ
                  </Button>
                  <Button type="button" size="sm" onClick={() => applySmsText(smsDraft)} className="h-8 text-xs">
                    SMS বিশ্লেষণ করুন
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                <Input
                  placeholder="যেমন: কাঁচাবাজার ৪৫০ বিকাশ"
                  value={quickDraft}
                  onChange={(e) => setQuickDraft(e.target.value)}
                  onKeyDown={handleQuickKeyDown}
                  className="h-9 text-xs bg-[var(--card)]"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="h-9 shrink-0 px-3 text-xs"
                  onClick={() => applyQuickText(quickDraft)}
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  বসান
                </Button>
              </div>
            )}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="ptx-title">কী বাবদ (শিরোনাম) *</Label>
            <Input
              id="ptx-title"
              placeholder={
                kind === "income"
                  ? "যেমন: বেতন / ফ্রিল্যান্স পেমেন্ট"
                  : kind === "transfer"
                    ? "যেমন: বিকাশ থেকে ক্যাশ-আউট"
                    : "যেমন: সকালের নাস্তা / কাঁচাবাজার"
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={140}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ptx-purpose">কোন কাজের জন্য / কিসের উদ্দেশ্যে</Label>
            <Input
              id="ptx-purpose"
              placeholder="যেমন: বাসার বাজার / অফিস যাতায়াত"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              maxLength={140}
            />
          </div>
        </div>

        {/* Wallets */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>
              {kind === "income"
                ? "কোন ওয়ালেটে জমা হবে *"
                : kind === "transfer"
                  ? "কোন ওয়ালেট থেকে পাঠাবেন *"
                  : "কোন ওয়ালেট থেকে খরচ / ভাঙা *"}
            </Label>
            <Select value={walletId} onValueChange={setWalletId}>
              <SelectTrigger>
                <SelectValue placeholder="ওয়ালেট বেছে নিন" />
              </SelectTrigger>
              <SelectContent>
                {wallets.map((w) => (
                  <SelectItem key={w.id} value={w.id}>
                    {w.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {kind === "transfer" ? (
            <div className="space-y-1.5">
              <Label>কোন ওয়ালেটে আসবে *</Label>
              <Select value={toWalletId} onValueChange={setToWalletId}>
                <SelectTrigger>
                  <SelectValue placeholder="গন্তব্য ওয়ালেট" />
                </SelectTrigger>
                <SelectContent>
                  {wallets
                    .filter((w) => w.id !== walletId)
                    .map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        {w.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="ptx-date">তারিখ *</Label>
              <Input
                id="ptx-date"
                type="date"
                value={occurredOn}
                onChange={(e) => setOccurredOn(e.target.value)}
                required
              />
            </div>
          )}
        </div>

        {/* Amount + quick increment chips + foreign currency toggle */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor="ptx-amount">টাকার পরিমাণ (৳) *</Label>
            <button
              type="button"
              onClick={() => setUseForeign((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
            >
              <Coins className="h-3.5 w-3.5" />
              {useForeign ? "বিদেশি মুদ্রা বন্ধ" : "বিদেশি মুদ্রা কনভার্টার"}
            </button>
          </div>

          {useForeign && (
            <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[var(--border)] bg-[var(--secondary)]/50 p-3">
              <div className="space-y-1">
                <span className="text-[11px] font-semibold">মুদ্রা</span>
                <Select
                  value={foreignCurrency}
                  onValueChange={(code) => {
                    setForeignCurrency(code);
                    const found = FOREIGN_CURRENCIES.find((c) => c.code === code);
                    if (found) handleForeignChange(foreignAmount, found.defaultRate);
                  }}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FOREIGN_CURRENCIES.map((c) => (
                      <SelectItem key={c.code} value={c.code}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <span className="text-[11px] font-semibold">পরিমাণ</span>
                <Input
                  inputMode="decimal"
                  placeholder="100"
                  value={foreignAmount}
                  onChange={(e) => handleForeignChange(e.target.value, exchangeRate)}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <span className="text-[11px] font-semibold">রেট (৳)</span>
                <Input
                  inputMode="decimal"
                  value={exchangeRate}
                  onChange={(e) => handleForeignChange(foreignAmount, e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Input
              id="ptx-amount"
              inputMode="decimal"
              placeholder="যেমন: ৩৫০"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="flex-1 min-w-[140px] text-base font-bold tabular-nums-bn"
              required
            />
            <div className="flex items-center gap-1">
              {QUICK_ADD_AMOUNTS.map((inc) => (
                <button
                  key={inc}
                  type="button"
                  onClick={() => {
                    const current = parseNonNegativeAmount(amountInput) ?? 0;
                    setAmountInput(String(current + inc));
                  }}
                  className="rounded-xl border border-[var(--border)] bg-[var(--secondary)]/70 px-2.5 py-2 text-xs font-bold hover:bg-[var(--secondary)] cursor-pointer tabular-nums-bn"
                >
                  +{toBanglaNumber(inc)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Transfer Fee OR Breakdown link */}
        {kind === "transfer" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="ptx-fee">ক্যাশ-আউট / সার্ভিস চার্জ (৳)</Label>
                <button
                  type="button"
                  onClick={() => {
                    const a = parsePositiveAmount(amountInput);
                    if (a) setFeeInput(String(calculateCashoutFee(a, 1.85)));
                  }}
                  className="text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                >
                  ১.৮৫% হিসাব করুন
                </button>
              </div>
              <Input
                id="ptx-fee"
                inputMode="decimal"
                placeholder="০"
                value={feeInput}
                onChange={(e) => setFeeInput(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ptx-tr-date">তারিখ</Label>
              <Input
                id="ptx-tr-date"
                type="date"
                value={occurredOn}
                onChange={(e) => setOccurredOn(e.target.value)}
              />
            </div>
          </div>
        ) : (
          kind === "expense" &&
          activeBreakdowns.length > 0 && (
            <div className="space-y-1.5">
              <Label>ভাঙানো ফান্ডের সাথে যুক্ত করবেন? (ঐচ্ছিক)</Label>
              <Select value={breakdownId} onValueChange={setBreakdownId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">কোনো ভাঙানো ফান্ড নয় (সাধারণ খরচ)</SelectItem>
                  {activeBreakdowns.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.title} ({formatTaka(b.initial_amount)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )
        )}

        {/* Categories */}
        {kind !== "transfer" && (
          <div className="space-y-1.5">
            <Label>ক্যাটাগরি</Label>
            <div className="flex flex-wrap gap-1.5">
              {categoryList.map((cat) => {
                const Icon = cat.icon;
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm"
                        : "border-[var(--border)] bg-[var(--background)] hover:bg-[var(--secondary)]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Collapsible More Options (Receipt & Note) */}
        <div>
          <button
            type="button"
            onClick={() => setShowMoreOptions((v) => !v)}
            className="text-xs font-bold text-[var(--primary)] hover:underline cursor-pointer"
          >
            {showMoreOptions ? "− কম অপশন দেখুন" : "+ আরও অপশন (রসিদ ছবি / নোট)"}
          </button>
        </div>

        {showMoreOptions && (
          <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--secondary)]/30 p-3.5">
            <div className="space-y-1.5">
              <Label>বিল বা রসিদের ছবি (ঐচ্ছিক)</Label>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={compressing}
                  onClick={() => cameraInputRef.current?.click()}
                >
                  <Camera className="h-3.5 w-3.5" />
                  ক্যামেরা
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={compressing}
                  onClick={() => galleryInputRef.current?.click()}
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  গ্যালারি
                </Button>
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => void handleFileChange(e)}
                  className="hidden"
                />
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleFileChange(e)}
                  className="hidden"
                />
                {receiptPreview && (
                  <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] p-1.5">
                    <img
                      src={receiptPreview}
                      alt="রসিদ প্রিভিউ"
                      className="h-10 w-10 rounded-lg object-cover"
                    />
                    <button
                      type="button"
                      aria-label="রসিদ সরান"
                      onClick={() => {
                        setReceiptId(null);
                        setReceiptPreview(null);
                      }}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--negative)] hover:bg-[var(--negative-bg)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ptx-note">বাড়তি নোট (ঐচ্ছিক)</Label>
              <Textarea
                id="ptx-note"
                placeholder="প্রয়োজন হলে বিস্তারিত লিখে রাখুন…"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={500}
                className="min-h-[60px] bg-[var(--card)]"
              />
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            বাতিল
          </Button>
          <Button type="submit" disabled={submitting || compressing}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            {editingTx ? "আপডেট করুন" : "সংরক্ষণ করুন"}
          </Button>
        </div>
      </form>
    </ResponsiveSheet>
  );
}
