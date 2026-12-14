import { useState, type FormEvent } from "react";
import { CheckSquare, ListChecks, Plus, Sparkles, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CHECKLIST_PRESETS, type ChecklistPresetKey } from "@/lib/device-store";
import { toBanglaNumber } from "@/lib/format";
import type { ChecklistCategory, TripChecklistItem } from "@/types/database";

interface ChecklistTabProps {
  items: TripChecklistItem[];
  onAddItem: (title: string, category: ChecklistCategory) => Promise<void>;
  onToggleItem: (itemId: string) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
  onApplyPreset: (presetKey: ChecklistPresetKey) => Promise<void>;
}

const CATEGORY_LABELS: Record<ChecklistCategory, string> = {
  booking: "বুকিং",
  prep: "প্রস্তুতি",
  packing: "প্যাকিং",
  other: "অন্যান্য",
};

export function ChecklistTab({
  items,
  onAddItem,
  onToggleItem,
  onDeleteItem,
  onApplyPreset,
}: ChecklistTabProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ChecklistCategory>("prep");
  const [busy, setBusy] = useState(false);

  const completedCount = items.filter((i) => i.completed).length;
  const pct = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    try {
      await onAddItem(title.trim(), category);
      setTitle("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <ListChecks className="h-4 w-4 text-[var(--primary)]" />
                ভ্রমণ প্রস্তুতি ও প্যাকিং চেকলিস্ট
              </CardTitle>
              <p className="text-xs text-[var(--muted-foreground)] mt-0.5 tabular-nums-bn">
                {items.length > 0
                  ? `${toBanglaNumber(items.length)}টির মধ্যে ${toBanglaNumber(completedCount)}টি সম্পন্ন (${toBanglaNumber(pct)}%)`
                  : "টিকেট, হোটেল ও প্রয়োজনীয় জিনিস গুছিয়ে রাখতে চেকলিস্ট তৈরি করুন"}
              </p>
            </div>
            {items.length > 0 && (
              <Badge variant={pct === 100 ? "positive" : "outline"} className="tabular-nums-bn">
                {toBanglaNumber(pct)}%
              </Badge>
            )}
          </div>
          {items.length > 0 && (
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--secondary)] mt-2">
              <div
                className="h-full rounded-full bg-[var(--primary)] transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          )}
        </CardHeader>

        <CardContent className="space-y-4">
          <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
            <Input
              placeholder="নতুন আইটেম লিখুন (যেমন: এনআইডি কার্ড নেওয়া)…"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              className="h-10 text-sm flex-1"
            />
            <div className="flex gap-2">
              <div className="w-32 shrink-0">
                <Select
                  value={category}
                  onValueChange={(v) => setCategory(v as ChecklistCategory)}
                >
                  <SelectTrigger className="h-10 text-xs font-semibold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(CATEGORY_LABELS) as ChecklistCategory[]).map((key) => (
                      <SelectItem key={key} value={key}>
                        {CATEGORY_LABELS[key]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button type="submit" size="sm" className="h-10 px-4 shrink-0" disabled={busy || !title.trim()}>
                <Plus className="h-4 w-4" />
                যোগ
              </Button>
            </div>
          </form>

          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--muted-foreground)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--primary)]" />
              এক ক্লিকে প্রস্তুত তালিকা যোগ করুন:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(CHECKLIST_PRESETS) as ChecklistPresetKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => void onApplyPreset(key)}
                  className="rounded-full border border-[var(--border)] bg-[var(--secondary)]/65 px-3 py-1 text-xs font-medium hover:bg-[var(--secondary)] cursor-pointer"
                >
                  + {CHECKLIST_PRESETS[key].label}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 px-6 text-center space-y-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--secondary)] text-[var(--primary)]">
              <CheckSquare className="h-6 w-6" />
            </div>
            <p className="font-bold">চেকলিস্ট এখনো খালি</p>
            <p className="text-xs text-[var(--muted-foreground)] max-w-sm">
              উপরের যেকোনো টেমপ্লেটে ট্যাপ করুন অথবা নিজের মতো প্যাকিং ও বুকিং আইটেম যোগ করুন।
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="divide-y divide-[var(--border)]/60 p-0">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5"
              >
                <label className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer">
                  <Checkbox
                    checked={item.completed}
                    onCheckedChange={() => void onToggleItem(item.id)}
                  />
                  <span
                    className={`text-sm font-medium break-words ${
                      item.completed ? "line-through text-[var(--muted-foreground)]" : ""
                    }`}
                  >
                    {item.title}
                  </span>
                </label>

                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant="outline" className="text-[11px] px-2 py-0.5">
                    {CATEGORY_LABELS[item.category]}
                  </Badge>
                  <button
                    type="button"
                    aria-label={`${item.title} মুছুন`}
                    onClick={() => void onDeleteItem(item.id)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--negative-bg)] hover:text-[var(--negative)] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
