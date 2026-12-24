import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from "react";
import {
  AlertCircle,
  Camera,
  Coins,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  Minus,
  Plus,
  Sparkles,
  Trash2,
  Users,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, Label, Textarea } from "@/components/ui/input";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FOREIGN_CURRENCIES, QUICK_ADD_AMOUNTS } from "@/lib/currencies";
import { calculateEqualShares, calculateWeightedShares } from "@/lib/balances";
import { EXPENSE_CATEGORIES } from "@/lib/categories";
import {
  formatTaka,
  parseNonNegativeAmount,
  parsePositiveAmount,
  todayIsoDate,
  toBanglaNumber,
} from "@/lib/format";
import { compressReceiptImage } from "@/lib/image-compress";
import { getReceiptImage, saveReceiptImage } from "@/lib/indexed-db";
import { parseQuickExpenseText } from "@/lib/quick-parse";
import { validateExpenseInput } from "@/lib/validation";
import type {
  ExpenseCategory,
  PersonalWallet,
  SplitType,
  TripExpense,
  TripExpenseShare,
  TripFriend,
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

interface ExpenseFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  friends: TripFriend[];
  wallets?: PersonalWallet[];
  editingExpense?: TripExpense | null;
  duplicatingExpense?: TripExpense | null;
  editingShares?: TripExpenseShare[];
  onOpenAddFriend: () => void;
  onSave: (input: {
    expenseId?: string;
    title: string;
    place: string | null;
    category: ExpenseCategory;
    amount: number;
    paid_by: string;
    split_type: SplitType;
    spent_on: string;
    note: string | null;
    receipt_id?: string | null;
    foreign_amount?: number | null;
    foreign_currency?: string | null;
    exchange_rate?: number | null;
    wallet_id?: string | null;
    shares: Array<{ friend_id: string; share_amount: number }>;
  }) => Promise<void>;
}

const SPLIT_OPTIONS: ReadonlyArray<{ id: SplitType; label: string }> = [
  { id: "equal", label: "সমান" },
  { id: "selected", label: "নির্বাচিত" },
  { id: "custom", label: "কাস্টম (৳)" },
  { id: "percentage", label: "শতাংশ (%)" },
  { id: "ratio", label: "অংশ (১x)" },
];

export function ExpenseFormSheet({
  open,
  onOpenChange,
  friends,
  wallets = [],
  editingExpense,
  duplicatingExpense = null,
  editingShares = [],
  onOpenAddFriend,
  onSave,
}: ExpenseFormSheetProps) {
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const [quickInput, setQuickInput] = useState("");
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [place, setPlace] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("food");
  const [amountInput, setAmountInput] = useState("");
  const [paidBy, setPaidBy] = useState("fund");
  const [pocketWalletId, setPocketWalletId] = useState<string>("none");
  const [spentOn, setSpentOn] = useState(todayIsoDate());
  const [splitType, setSplitType] = useState<SplitType>("equal");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});
  const [percentValues, setPercentValues] = useState<Record<string, string>>({});
  const [ratioWeights, setRatioWeights] = useState<Record<string, number>>({});
  const [note, setNote] = useState("");

  // Multi-currency helper state
  const [useForeignCurrency, setUseForeignCurrency] = useState(false);
  const [foreignCurrency, setForeignCurrency] = useState<string>("INR");
  const [foreignAmountInput, setForeignAmountInput] = useState("");
  const [exchangeRateInput, setExchangeRateInput] = useState("1.42");

  // Receipt photo state
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [receiptDirty, setReceiptDirty] = useState(false);
  const [compressingImage, setCompressingImage] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
      setListening(false);
      return;
    }

    setError(null);
    setVoiceNote(null);
    setQuickInput("");
    setReceiptDirty(false);

    const templateExpense = editingExpense ?? duplicatingExpense;
    if (templateExpense) {
      setTitle(templateExpense.title);
      setPlace(templateExpense.place ?? "");
      setCategory(templateExpense.category);
      setAmountInput(String(templateExpense.amount));
      setPaidBy(templateExpense.paid_by);
      setPocketWalletId(editingExpense?.wallet_id ?? "none");
      setSpentOn(editingExpense ? templateExpense.spent_on : todayIsoDate());
      setSplitType(templateExpense.split_type);
      setNote(templateExpense.note ?? "");

      if (templateExpense.foreign_currency && templateExpense.foreign_amount) {
        setUseForeignCurrency(true);
        setForeignCurrency(templateExpense.foreign_currency);
        setForeignAmountInput(String(templateExpense.foreign_amount));
        setExchangeRateInput(String(templateExpense.exchange_rate ?? 1));
      } else {
        setUseForeignCurrency(false);
        setForeignCurrency("INR");
        setForeignAmountInput("");
        setExchangeRateInput("1.42");
      }

      const expShares = editingShares.filter((s) => s.expense_id === templateExpense.id);
      const checkedIds = expShares.map((s) => s.friend_id);
      setSelectedIds(checkedIds.length > 0 ? checkedIds : friends.map((f) => f.id));

      const map: Record<string, string> = {};
      const pctMap: Record<string, string> = {};
      const rMap: Record<string, number> = {};
      const total = Number(templateExpense.amount) || 1;
      for (const f of friends) {
        const match = expShares.find((s) => s.friend_id === f.id);
        const val = match ? Number(match.share_amount) : 0;
        map[f.id] = match ? String(match.share_amount) : "0";
        pctMap[f.id] = String(Math.round((val / total) * 1000) / 10);
        rMap[f.id] = match && val > 0 ? 1 : 0;
      }
      setCustomAmounts(map);
      setPercentValues(pctMap);
      setRatioWeights(rMap);

      setReceiptId(editingExpense?.receipt_id ?? null);
      setReceiptPreview(null);
      if (editingExpense?.receipt_id) {
        void getReceiptImage(editingExpense.receipt_id).then((img) => {
          if (img) setReceiptPreview(img);
        });
      }
    } else {
      setTitle("");
      setPlace("");
      setCategory("food");
      setAmountInput("");
      setPaidBy("fund");
      setSpentOn(todayIsoDate());
      setSplitType("equal");
      setSelectedIds(friends.map((f) => f.id));

      const map: Record<string, string> = {};
      const pctMap: Record<string, string> = {};
      const rMap: Record<string, number> = {};
      const evenPct = friends.length > 0 ? Math.floor((100 / friends.length) * 10) / 10 : 0;
      friends.forEach((f, idx) => {
        map[f.id] = "";
        if (friends.length === 0) {
          pctMap[f.id] = "0";
        } else if (idx === 0) {
          const rem = Math.round((100 - evenPct * (friends.length - 1)) * 10) / 10;
          pctMap[f.id] = String(rem);
        } else {
          pctMap[f.id] = String(evenPct);
        }
        rMap[f.id] = 1;
      });
      setCustomAmounts(map);
      setPercentValues(pctMap);
      setRatioWeights(rMap);
      setNote("");

      setUseForeignCurrency(false);
      setForeignCurrency("INR");
      setForeignAmountInput("");
      setExchangeRateInput("1.42");

      setReceiptId(null);
      setReceiptPreview(null);
    }
  }, [open, editingExpense, duplicatingExpense, editingShares, friends]);

  const parsedAmount = useMemo(() => parsePositiveAmount(amountInput) ?? 0, [amountInput]);

  const percentSum = useMemo(() => {
    return (
      Math.round(
        friends.reduce((sum, f) => sum + (parseNonNegativeAmount(percentValues[f.id] ?? "") ?? 0), 0) *
          100
      ) / 100
    );
  }, [friends, percentValues]);

  const ratioTotal = useMemo(() => {
    return friends.reduce((sum, f) => sum + (ratioWeights[f.id] ?? 0), 0);
  }, [friends, ratioWeights]);

  const computedShares = useMemo(() => {
    if (friends.length === 0 || parsedAmount <= 0) return [];
    if (splitType === "equal") {
      return calculateEqualShares(
        parsedAmount,
        friends.map((f) => f.id)
      );
    }
    if (splitType === "selected") {
      return calculateEqualShares(parsedAmount, selectedIds);
    }
    if (splitType === "percentage") {
      return calculateWeightedShares(
        parsedAmount,
        friends.map((f) => ({
          friend_id: f.id,
          weight: parseNonNegativeAmount(percentValues[f.id] ?? "") ?? 0,
        }))
      );
    }
    if (splitType === "ratio") {
      return calculateWeightedShares(
        parsedAmount,
        friends.map((f) => ({
          friend_id: f.id,
          weight: ratioWeights[f.id] ?? 0,
        }))
      );
    }
    return friends
      .map((f) => {
        const val = parseNonNegativeAmount(customAmounts[f.id] ?? "");
        return {
          friend_id: f.id,
          share_amount: val ?? 0,
        };
      })
      .filter((s) => s.share_amount > 0);
  }, [friends, parsedAmount, splitType, selectedIds, customAmounts, percentValues, ratioWeights]);

  const customSum = useMemo(() => {
    return friends.reduce((acc, f) => {
      const v = parseNonNegativeAmount(customAmounts[f.id] ?? "");
      return acc + (v ?? 0);
    }, 0);
  }, [friends, customAmounts]);

  const customRemaining = Math.round((parsedAmount - customSum) * 100) / 100;

  const toggleFriendSelection = (friendId: string) => {
    setSelectedIds((prev) =>
      prev.includes(friendId) ? prev.filter((id) => id !== friendId) : [...prev, friendId]
    );
  };

  const applyQuickText = (raw: string) => {
    const parsed = parseQuickExpenseText(raw, friends);
    if (parsed.title) setTitle(parsed.title);
    if (parsed.amount !== undefined) setAmountInput(String(parsed.amount));
    if (parsed.category) setCategory(parsed.category);
    if (parsed.paidBy) setPaidBy(parsed.paidBy);
  };

  const handleApplyQuickParse = () => {
    if (!quickInput.trim()) return;
    applyQuickText(quickInput);
    setQuickInput("");
  };

  const handleQuickInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleApplyQuickParse();
    }
  };

  const handleToggleVoice = () => {
    setVoiceNote(null);
    if (listening) {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
      setListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNote(
        "এই ডিভাইস বা ব্রাউজারে সরাসরি বাংলা ভয়েস রেকগনিশন নেই; কীবোর্ডের মাইক বাটন দিয়ে লিখে ফেলুন।"
      );
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = "bn-BD";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript ?? "";
        if (transcript.trim()) {
          setQuickInput(transcript);
          applyQuickText(transcript);
        }
      };
      rec.onerror = () => {
        setVoiceNote("ভয়েস শোনা যায়নি। আবার চেষ্টা করুন বা টাইপ করে লিখুন।");
        setListening(false);
      };
      rec.onend = () => {
        setListening(false);
        recognitionRef.current = null;
      };
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setVoiceNote("ভয়েস চালু করা যায়নি।");
    }
  };

  const updateForeignConversion = (amtRaw: string, rateRaw: string) => {
    const fAmt = parsePositiveAmount(amtRaw);
    const rate = parsePositiveAmount(rateRaw);
    if (fAmt !== null && rate !== null) {
      const bdt = Math.round(fAmt * rate);
      setAmountInput(String(Math.max(1, bdt)));
    }
  };

  const handleCurrencyChange = (nextCode: string) => {
    setForeignCurrency(nextCode);
    const preset = FOREIGN_CURRENCIES.find((c) => c.code === nextCode);
    const nextRate = preset ? preset.defaultRate : exchangeRateInput;
    setExchangeRateInput(nextRate);
    updateForeignConversion(foreignAmountInput, nextRate);
  };

  const handleAddQuickAmount = (delta: number) => {
    const current = parsePositiveAmount(amountInput) ?? 0;
    setAmountInput(String(Math.round((current + delta) * 100) / 100));
  };

  const handleEvenPercentages = () => {
    if (friends.length === 0) return;
    const base = Math.floor((100 / friends.length) * 10) / 10;
    const nextMap: Record<string, string> = {};
    friends.forEach((f, idx) => {
      if (idx === 0) {
        const rem = Math.round((100 - base * (friends.length - 1)) * 10) / 10;
        nextMap[f.id] = String(rem);
      } else {
        nextMap[f.id] = String(base);
      }
    });
    setPercentValues(nextMap);
  };

  const handleDistributeRemaining = () => {
    if (parsedAmount <= 0 || friends.length === 0) return;
    const emptyFriendIds = friends
      .filter((f) => {
        const raw = (customAmounts[f.id] ?? "").trim();
        return raw === "" || (parseNonNegativeAmount(raw) ?? 0) === 0;
      })
      .map((f) => f.id);

    const targets =
      emptyFriendIds.length > 0 && customRemaining > 0
        ? emptyFriendIds
        : friends.map((f) => f.id);
    const amountToSplit =
      emptyFriendIds.length > 0 && customRemaining > 0 ? customRemaining : parsedAmount;
    if (amountToSplit <= 0) return;

    const parts = calculateEqualShares(amountToSplit, targets);
    const nextMap = { ...customAmounts };
    for (const p of parts) {
      nextMap[p.friend_id] = String(p.share_amount);
    }
    setCustomAmounts(nextMap);
  };

  const handleReceiptSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setCompressingImage(true);
    try {
      const compressed = await compressReceiptImage(file);
      const nextId =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? `rcpt_${crypto.randomUUID()}`
          : `rcpt_${Date.now()}`;
      setReceiptId(nextId);
      setReceiptPreview(compressed);
      setReceiptDirty(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "রসিদের ছবি যোগ করা যায়নি।");
    } finally {
      setCompressingImage(false);
    }
  };

  const handleRemoveReceipt = () => {
    setReceiptId(null);
    setReceiptPreview(null);
    setReceiptDirty(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (friends.length === 0) {
      setError("খরচ ভাগ করার জন্য আগে অন্তত একজন বন্ধু যোগ করুন।");
      return;
    }

    if (splitType === "custom") {
      for (const f of friends) {
        const raw = customAmounts[f.id] ?? "";
        if (raw.trim() !== "" && parseNonNegativeAmount(raw) === null) {
          setError(`${f.name}-এর ভাগের পরিমাণ সঠিক নয়।`);
          return;
        }
      }
    }

    if (splitType === "percentage") {
      if (Math.abs(percentSum - 100) > 0.1) {
        setError(`শতাংশের যোগফল ১০০% হতে হবে (এখন আছে ${toBanglaNumber(percentSum)}%)।`);
        return;
      }
    }

    if (splitType === "ratio" && ratioTotal <= 0) {
      setError("অন্তত একজন বন্ধুর অংশ (১x বা বেশি) থাকতে হবে।");
      return;
    }

    const validationError = validateExpenseInput({
      title,
      place,
      category,
      amount: amountInput,
      paid_by: paidBy,
      split_type: splitType,
      spent_on: spentOn,
      note,
      shares: computedShares,
    });

    if (validationError) {
      setError(validationError);
      return;
    }

    const amount = parsePositiveAmount(amountInput)!;
    const fAmt = useForeignCurrency ? parsePositiveAmount(foreignAmountInput) : null;
    const fRate = useForeignCurrency ? parsePositiveAmount(exchangeRateInput) : null;

    setSubmitting(true);
    try {
      if (receiptDirty && receiptId && receiptPreview) {
        await saveReceiptImage(receiptId, receiptPreview);
      }

      await onSave({
        expenseId: editingExpense?.id,
        title: title.trim(),
        place: place.trim() || null,
        category,
        amount,
        paid_by: paidBy,
        split_type: splitType,
        spent_on: spentOn,
        note: note.trim() || null,
        receipt_id: receiptId,
        foreign_amount: fAmt,
        foreign_currency: fAmt ? foreignCurrency : null,
        exchange_rate: fAmt && fRate ? fRate : null,
        wallet_id: pocketWalletId !== "none" ? pocketWalletId : null,
        shares: computedShares,
      });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "খরচ সংরক্ষণ করা যায়নি।");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={editingExpense ? "খরচ সম্পাদনা" : "খরচ যোগ"}
      description="ভ্রমণের খরচ কোথায় হয়েছে এবং কাদের মধ্যে ভাগ হবে তা লিখুন।"
      maxWidthClass="sm:max-w-xl"
    >
      {friends.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)]/60 p-6 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--card)] text-[var(--primary)]">
            <Users className="h-6 w-6" />
          </div>
          <p className="font-semibold">খরচ যোগ করতে আগে বন্ধু যোগ করুন</p>
          <p className="text-sm text-[var(--muted-foreground)]">
            কার কার মধ্যে খরচ ভাগ হবে তা নির্বাচন করতে ভ্রমণে অন্তত ১ জন বন্ধু থাকতে হবে।
          </p>
          <Button
            type="button"
            onClick={() => {
              onOpenChange(false);
              onOpenAddFriend();
            }}
          >
            বন্ধু যোগ করুন
          </Button>
        </div>
      ) : (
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

          {!editingExpense && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--accent)]/45 p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--foreground)]">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--primary)]" />
                  <span>এক লাইনে দ্রুত লিখুন বা মুখে বলুন</span>
                </span>
                {listening && (
                  <span className="text-[11px] font-bold text-[var(--negative)] animate-pulse">
                    শুনছি… বলুন
                  </span>
                )}
              </div>
              <div className="flex gap-1.5">
                <Input
                  placeholder="যেমন: দুপুরের খাবার ২৪০০ রাহিম"
                  value={quickInput}
                  onChange={(e) => setQuickInput(e.target.value)}
                  onKeyDown={handleQuickInputKeyDown}
                  className="h-9 text-xs bg-[var(--card)]"
                />
                <Button
                  type="button"
                  size="sm"
                  variant={listening ? "destructive" : "outline"}
                  className="h-9 px-2.5 shrink-0"
                  title="বাংলায় ভয়েস ইনপুট"
                  aria-label="ভয়েস ইনপুট"
                  onClick={handleToggleVoice}
                >
                  {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="h-9 shrink-0"
                  onClick={handleApplyQuickParse}
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  বসান
                </Button>
              </div>
              {voiceNote && (
                <p className="text-[11px] text-[var(--muted-foreground)]">{voiceNote}</p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="expense-title">খরচের বিবরণ *</Label>
            <Input
              id="expense-title"
              placeholder="যেমন: দুপুরের খাবার"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={140}
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="expense-place">কোথায় (স্থান)</Label>
              <Input
                id="expense-place"
                placeholder="যেমন: সী-পার্ল রেস্টুরেন্ট"
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                maxLength={140}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="expense-amount">টাকার পরিমাণ (৳) *</Label>
                <button
                  type="button"
                  onClick={() => setUseForeignCurrency((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                >
                  <Coins className="h-3 w-3" />
                  {useForeignCurrency ? "সরাসরি ৳" : "বিদেশি মুদ্রা"}
                </button>
              </div>
              <Input
                id="expense-amount"
                inputMode="decimal"
                placeholder="যেমন: ১,২৫০"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                required
              />
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {QUICK_ADD_AMOUNTS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => handleAddQuickAmount(val)}
                    className="rounded-lg border border-[var(--border)] bg-[var(--secondary)]/65 px-2 py-0.5 text-[11px] font-semibold hover:bg-[var(--secondary)] cursor-pointer tabular-nums-bn"
                  >
                    +{formatTaka(val)}
                  </button>
                ))}
                {amountInput && (
                  <button
                    type="button"
                    onClick={() => setAmountInput("")}
                    className="rounded-lg px-2 py-0.5 text-[11px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                  >
                    মুছুন
                  </button>
                )}
              </div>
            </div>
          </div>

          {useForeignCurrency && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)]/45 p-3 space-y-2">
              <p className="text-xs font-semibold text-[var(--foreground)]">
                বিদেশি মুদ্রা থেকে টাকায় (৳) হিসাব করুন
              </p>
              <div className="grid grid-cols-3 gap-2">
                <Select value={foreignCurrency} onValueChange={handleCurrencyChange}>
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
                <Input
                  inputMode="decimal"
                  placeholder="অংক (যেমন: 2000)"
                  className="h-9 text-xs"
                  value={foreignAmountInput}
                  onChange={(e) => {
                    setForeignAmountInput(e.target.value);
                    updateForeignConversion(e.target.value, exchangeRateInput);
                  }}
                />
                <Input
                  inputMode="decimal"
                  placeholder="রেট (৳)"
                  aria-label="বিনিময় হার"
                  className="h-9 text-xs"
                  value={exchangeRateInput}
                  onChange={(e) => {
                    setExchangeRateInput(e.target.value);
                    updateForeignConversion(foreignAmountInput, e.target.value);
                  }}
                />
              </div>
              {parsedAmount > 0 && foreignAmountInput && (
                <p className="text-[11px] font-medium text-[var(--primary)] tabular-nums-bn">
                  {foreignAmountInput} {foreignCurrency} × ৳{exchangeRateInput} ≈{" "}
                  {formatTaka(parsedAmount)}
                </p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label>খরচের ধরন</Label>
            <div className="grid grid-cols-3 gap-2">
              {EXPENSE_CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm"
                        : "border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--secondary)]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="expense-paid-by">কে টাকা দিয়েছে</Label>
              <Select value={paidBy} onValueChange={setPaidBy}>
                <SelectTrigger id="expense-paid-by">
                  <SelectValue placeholder="নির্বাচন করুন" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fund">ট্রিপ ফান্ড থেকে</SelectItem>
                  {friends.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.name} (নিজের পকেট)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="expense-date">তারিখ</Label>
              <Input
                id="expense-date"
                type="date"
                value={spentOn}
                onChange={(e) => setSpentOn(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--background)]/70 p-3.5">
            <Label>কাদের মধ্যে ভাগ হবে (৫টি পদ্ধতি)</Label>
            <div className="flex flex-wrap gap-1.5 rounded-2xl bg-[var(--secondary)] p-1">
              {SPLIT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSplitType(opt.id)}
                  className={`flex-1 min-w-[78px] rounded-xl px-2 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    splitType === opt.id
                      ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                      : "text-[var(--muted-foreground)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {splitType === "equal" && (
              <p className="text-xs text-[var(--muted-foreground)] pt-1">
                সকল {toBanglaNumber(friends.length)} জন বন্ধুর মধ্যে সমান ভাগ হবে
                {parsedAmount > 0 && friends.length > 0
                  ? ` (জনপ্রতি প্রায় ${formatTaka(Math.round(parsedAmount / friends.length))})`
                  : ""}
                ।
              </p>
            )}

            {splitType === "selected" && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--muted-foreground)]">
                    নির্বাচিত: {toBanglaNumber(selectedIds.length)} জন
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedIds(friends.map((f) => f.id))}
                      className="font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                    >
                      সবাই
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedIds([])}
                      className="font-semibold text-[var(--muted-foreground)] hover:underline cursor-pointer"
                    >
                      কেউ না
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {friends.map((f) => {
                    const checked = selectedIds.includes(f.id);
                    return (
                      <label
                        key={f.id}
                        className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm cursor-pointer"
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => toggleFriendSelection(f.id)}
                        />
                        <span className="truncate font-medium">{f.name}</span>
                      </label>
                    );
                  })}
                </div>
                {parsedAmount > 0 && selectedIds.length > 0 && (
                  <p className="text-xs text-[var(--muted-foreground)]">
                    নির্বাচিত {toBanglaNumber(selectedIds.length)} জনে জনপ্রতি প্রায়{" "}
                    {formatTaka(Math.round(parsedAmount / selectedIds.length))}
                  </p>
                )}
              </div>
            )}

            {splitType === "custom" && (
              <div className="space-y-2.5 pt-1">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleDistributeRemaining}
                    disabled={parsedAmount <= 0}
                    className="rounded-xl bg-[var(--secondary)] px-3 py-1 text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--accent)] disabled:opacity-40 cursor-pointer"
                  >
                    বাকিটা সমান ভাগ করুন
                  </button>
                </div>
                <div className="space-y-2">
                  {friends.map((f) => (
                    <div key={f.id} className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium truncate">{f.name}</span>
                      <Input
                        inputMode="decimal"
                        placeholder="০"
                        aria-label={`${f.name}-এর ভাগ`}
                        className="h-9 w-32 text-right tabular-nums-bn"
                        value={customAmounts[f.id] ?? ""}
                        onChange={(e) =>
                          setCustomAmounts((prev) => ({
                            ...prev,
                            [f.id]: e.target.value,
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>
                <div
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold tabular-nums-bn ${
                    Math.abs(customRemaining) < 0.01 && parsedAmount > 0
                      ? "bg-[var(--positive-bg)] text-[var(--positive)]"
                      : "bg-[var(--negative-bg)] text-[var(--negative)]"
                  }`}
                >
                  <span>
                    {Math.abs(customRemaining) < 0.01 && parsedAmount > 0
                      ? "ভাগের যোগফল মিলেছে ✓"
                      : customRemaining > 0
                        ? "আরও ভাগ করতে বাকি আছে"
                        : "মোট খরচের চেয়ে বেশি হয়েছে"}
                  </span>
                  <span>
                    {customRemaining === 0
                      ? formatTaka(0)
                      : formatTaka(Math.abs(customRemaining), { whole: false })}
                  </span>
                </div>
              </div>
            )}

            {splitType === "percentage" && (
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--muted-foreground)]">শতাংশ (%) লিখুন</span>
                  <button
                    type="button"
                    onClick={handleEvenPercentages}
                    className="rounded-xl bg-[var(--secondary)] px-3 py-1 font-semibold hover:bg-[var(--accent)] cursor-pointer"
                  >
                    সমান % করুন
                  </button>
                </div>
                <div className="space-y-2">
                  {friends.map((f) => {
                    const share = computedShares.find((s) => s.friend_id === f.id)?.share_amount ?? 0;
                    return (
                      <div key={f.id} className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-sm font-medium truncate block">{f.name}</span>
                          {parsedAmount > 0 && (
                            <span className="text-[11px] text-[var(--muted-foreground)] tabular-nums-bn">
                              {formatTaka(share, { whole: false })}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Input
                            inputMode="decimal"
                            placeholder="০"
                            aria-label={`${f.name}-এর শতাংশ`}
                            className="h-9 w-24 text-right tabular-nums-bn"
                            value={percentValues[f.id] ?? ""}
                            onChange={(e) =>
                              setPercentValues((prev) => ({
                                ...prev,
                                [f.id]: e.target.value,
                              }))
                            }
                          />
                          <span className="text-xs font-bold text-[var(--muted-foreground)]">%</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold tabular-nums-bn ${
                    Math.abs(percentSum - 100) <= 0.1
                      ? "bg-[var(--positive-bg)] text-[var(--positive)]"
                      : "bg-[var(--negative-bg)] text-[var(--negative)]"
                  }`}
                >
                  <span>মোট শতাংশ</span>
                  <span>
                    {toBanglaNumber(percentSum)}%{" "}
                    {Math.abs(percentSum - 100) <= 0.1 ? "✓" : "(১০০% প্রয়োজন)"}
                  </span>
                </div>
              </div>
            )}

            {splitType === "ratio" && (
              <div className="space-y-2.5 pt-1">
                <p className="text-xs text-[var(--muted-foreground)]">
                  দম্পতি, পরিবার বা অতিরিক্ত ভাগের জন্য অংশ (১x, ২x, ৩x) বাড়ান বা ০x করুন।
                </p>
                <div className="space-y-2">
                  {friends.map((f) => {
                    const weight = ratioWeights[f.id] ?? 1;
                    const share = computedShares.find((s) => s.friend_id === f.id)?.share_amount ?? 0;
                    return (
                      <div
                        key={f.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{f.name}</p>
                          {parsedAmount > 0 && (
                            <p className="text-[11px] text-[var(--muted-foreground)] tabular-nums-bn">
                              {formatTaka(share, { whole: false })}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            aria-label={`${f.name} অংশ কমান`}
                            onClick={() =>
                              setRatioWeights((prev) => ({
                                ...prev,
                                [f.id]: Math.max(0, (prev[f.id] ?? 1) - 1),
                              }))
                            }
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--secondary)]/65 hover:bg-[var(--secondary)] cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-10 text-center text-xs font-bold tabular-nums-bn">
                            {toBanglaNumber(weight)}x
                          </span>
                          <button
                            type="button"
                            aria-label={`${f.name} অংশ বাড়ান`}
                            onClick={() =>
                              setRatioWeights((prev) => ({
                                ...prev,
                                [f.id]: Math.min(10, (prev[f.id] ?? 1) + 1),
                              }))
                            }
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--secondary)]/65 hover:bg-[var(--secondary)] cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Receipt Photo Attachment */}
          <div className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--background)]/65 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="text-xs font-semibold">রসিদ / বিলের ছবি (ঐচ্ছিক, ডিভাইসে সেভ)</Label>
              <div className="flex gap-1.5">
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleReceiptSelected}
                  className="hidden"
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleReceiptSelected}
                  className="hidden"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs"
                  disabled={compressingImage}
                  onClick={() => cameraInputRef.current?.click()}
                >
                  <Camera className="h-3.5 w-3.5" />
                  ক্যামেরা
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs"
                  disabled={compressingImage}
                  onClick={() => galleryInputRef.current?.click()}
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  গ্যালারি
                </Button>
              </div>
            </div>

            {compressingImage && (
              <p className="text-xs text-[var(--muted-foreground)] inline-flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ছবি প্রসেস হচ্ছে…
              </p>
            )}

            {receiptPreview && (
              <div className="relative inline-block overflow-hidden rounded-xl border border-[var(--border)]">
                <img
                  src={receiptPreview}
                  alt="রসিদের ছবি প্রিভিউ"
                  className="max-h-40 w-auto object-contain"
                />
                <button
                  type="button"
                  aria-label="রসিদের ছবি সরান"
                  onClick={handleRemoveReceipt}
                  className="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {wallets.length > 0 && (
            <div className="space-y-1.5">
              <Label>আমার পকেট ওয়ালেট থেকেও কাটুন (ঐচ্ছিক)</Label>
              <Select value={pocketWalletId} onValueChange={setPocketWalletId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">পকেট ওয়ালেটে পরিবর্তন করবেন না</SelectItem>
                  {wallets.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="expense-note">নোট (ঐচ্ছিক)</Label>
            <Textarea
              id="expense-note"
              placeholder="অতিরিক্ত কোনো তথ্য থাকলে লিখুন…"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              বাতিল
            </Button>
            <Button type="submit" disabled={submitting || compressingImage}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingExpense ? "আপডেট করুন" : "খরচ সেভ করুন"}
            </Button>
          </div>
        </form>
      )}
    </ResponsiveSheet>
  );
}
