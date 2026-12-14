import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import { AlertCircle, Compass, Loader2, Plus, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { parsePositiveAmount } from "@/lib/format";
import { validateTripInput } from "@/lib/validation";
import type { Trip } from "@/types/database";

const TRIP_TEMPLATES = [
  { label: "কক্সবাজার", title: "কক্সবাজার ট্রিপ", destination: "কক্সবাজার ও ইনানী", budget: "25000" },
  { label: "সাজেক ভ্যালি", title: "সাজেক ভ্রমণ", destination: "সাজেক, রাঙামাটি", budget: "18000" },
  { label: "সিলেট ও জাফলং", title: "সিলেট ট্যুর", destination: "জাফলং ও রাতারগুল", budget: "16000" },
  { label: "সেন্টমার্টিন", title: "সেন্টমার্টিন ভ্রমণ", destination: "সেন্টমার্টিন দ্বীপ", budget: "30000" },
] as const;

interface TripFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingTrip?: Trip | null;
  suggestedFriendNames?: string[];
  onSave: (values: {
    title: string;
    destination: string | null;
    start_date: string | null;
    end_date: string | null;
    budget: number | null;
    friendNames: string[];
  }) => Promise<void>;
}

export function TripFormSheet({
  open,
  onOpenChange,
  editingTrip,
  suggestedFriendNames = [],
  onSave,
}: TripFormSheetProps) {
  const [title, setTitle] = useState("");
  const [destination, setDestination] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [budgetInput, setBudgetInput] = useState("");
  const [friendDraft, setFriendDraft] = useState("");
  const [friendChips, setFriendChips] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingTrip) {
      setTitle(editingTrip.title);
      setDestination(editingTrip.destination ?? "");
      setStartDate(editingTrip.start_date ?? "");
      setEndDate(editingTrip.end_date ?? "");
      setBudgetInput(editingTrip.budget ? String(editingTrip.budget) : "");
      setFriendChips([]);
      setFriendDraft("");
    } else {
      setTitle("");
      setDestination("");
      setStartDate("");
      setEndDate("");
      setBudgetInput("");
      setFriendChips([]);
      setFriendDraft("");
    }
  }, [open, editingTrip]);

  const addFriendNamesFromText = (raw: string) => {
    const parts = raw
      .split(/[,،\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    setFriendChips((prev) => {
      const next = [...prev];
      const existing = new Set(prev.map((x) => x.toLowerCase()));
      for (const p of parts) {
        if (!existing.has(p.toLowerCase()) && p.length <= 60) {
          existing.add(p.toLowerCase());
          next.push(p);
        }
      }
      return next;
    });
    setFriendDraft("");
  };

  const addSuggestedFriend = (name: string) => {
    setFriendChips((prev) => {
      if (prev.some((x) => x.toLowerCase() === name.toLowerCase())) return prev;
      return [...prev, name];
    });
  };

  const addAllSuggested = () => {
    setFriendChips((prev) => {
      const next = [...prev];
      const seen = new Set(prev.map((x) => x.toLowerCase()));
      for (const name of suggestedFriendNames) {
        if (!seen.has(name.toLowerCase())) {
          seen.add(name.toLowerCase());
          next.push(name);
        }
      }
      return next;
    });
  };

  const handleChipKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addFriendNamesFromText(friendDraft);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    let finalChips = [...friendChips];
    if (!editingTrip && friendDraft.trim()) {
      const extra = friendDraft
        .split(/[,،\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const seen = new Set(finalChips.map((c) => c.toLowerCase()));
      for (const name of extra) {
        if (!seen.has(name.toLowerCase())) {
          seen.add(name.toLowerCase());
          finalChips.push(name);
        }
      }
    }

    const validationError = validateTripInput({
      title,
      destination,
      start_date: startDate || null,
      end_date: endDate || null,
      budget: budgetInput || null,
      friendNames: finalChips,
    });

    if (validationError) {
      setError(validationError);
      return;
    }

    const parsedBudget = budgetInput.trim() ? parsePositiveAmount(budgetInput) : null;

    setSubmitting(true);
    try {
      await onSave({
        title: title.trim(),
        destination: destination.trim() || null,
        start_date: startDate || null,
        end_date: endDate || null,
        budget: parsedBudget,
        friendNames: finalChips,
      });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ভ্রমণ সংরক্ষণ করা যায়নি।");
    } finally {
      setSubmitting(false);
    }
  };

  const availableSuggestions = suggestedFriendNames.filter(
    (name) => !friendChips.some((c) => c.toLowerCase() === name.toLowerCase())
  );

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={editingTrip ? "ভ্রমণের তথ্য সম্পাদনা" : "নতুন ভ্রমণ"}
      description={
        editingTrip
          ? "ভ্রমণের নাম, গন্তব্য, তারিখ বা বাজেট পরিবর্তন করুন।"
          : "ভ্রমণের বিবরণ দিন এবং সাথে থাকা বন্ধুদের নাম যোগ করুন।"
      }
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

        {!editingTrip && (
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--muted-foreground)]">
              <Compass className="h-3.5 w-3.5 text-[var(--primary)]" />
              দ্রুত টেমপ্লেট (ঐচ্ছিক)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {TRIP_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => {
                    setTitle(tpl.title);
                    setDestination(tpl.destination);
                    setBudgetInput(tpl.budget);
                  }}
                  className="rounded-full border border-[var(--border)] bg-[var(--secondary)]/65 px-3 py-1 text-xs font-medium hover:bg-[var(--secondary)] cursor-pointer"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="trip-title">ভ্রমণের নাম *</Label>
          <Input
            id="trip-title"
            placeholder="যেমন: কক্সবাজার ট্রিপ"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="trip-destination">গন্তব্য</Label>
            <Input
              id="trip-destination"
              placeholder="যেমন: কক্সবাজার ও ইনানী"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              maxLength={120}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="trip-budget">মোট বাজেট (৳, ঐচ্ছিক)</Label>
            <Input
              id="trip-budget"
              inputMode="decimal"
              placeholder="যেমন: ২০,০০০"
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="trip-start">শুরুর তারিখ</Label>
            <Input
              id="trip-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="trip-end">শেষের তারিখ</Label>
            <Input
              id="trip-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
        </div>

        {!editingTrip && (
          <div className="space-y-2.5">
            <Label htmlFor="trip-friends-input">বন্ধুদের নাম (একসাথে কমা দিয়ে লিখুন)</Label>
            <div className="flex gap-2">
              <Input
                id="trip-friends-input"
                placeholder="যেমন: রাহিম, করিম, সাকিব"
                value={friendDraft}
                onChange={(e) => setFriendDraft(e.target.value)}
                onKeyDown={handleChipKeyDown}
              />
              <Button
                type="button"
                variant="secondary"
                className="shrink-0 px-3.5"
                onClick={() => addFriendNamesFromText(friendDraft)}
              >
                <Plus className="h-4 w-4" />
                যোগ
              </Button>
            </div>

            {availableSuggestions.length > 0 && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)]/75 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--muted-foreground)]">
                    <Users className="h-3.5 w-3.5 text-[var(--primary)]" />
                    আগের ট্রিপের বন্ধু (ট্যাপ করে যোগ করুন)
                  </span>
                  <button
                    type="button"
                    onClick={addAllSuggested}
                    className="text-xs font-bold text-[var(--primary)] hover:underline cursor-pointer"
                  >
                    সব যোগ করুন
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {availableSuggestions.slice(0, 12).map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => addSuggestedFriend(name)}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--card)] px-2.5 py-1 text-xs font-medium hover:bg-[var(--secondary)] cursor-pointer"
                    >
                      <Plus className="h-3 w-3 text-[var(--primary)]" />
                      {name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {friendChips.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-0.5">
                {friendChips.map((chip) => (
                  <span
                    key={chip}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--primary)]/12 border border-[var(--primary)]/20 px-3 py-1 text-xs font-semibold text-[var(--foreground)]"
                  >
                    {chip}
                    <button
                      type="button"
                      aria-label={`${chip} বাদ দিন`}
                      onClick={() =>
                        setFriendChips((prev) => prev.filter((item) => item !== chip))
                      }
                      className="rounded-full p-0.5 hover:bg-[var(--border)] cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            বাতিল
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {editingTrip ? "আপডেট করুন" : "ভ্রমণ তৈরি করুন"}
          </Button>
        </div>
      </form>
    </ResponsiveSheet>
  );
}
