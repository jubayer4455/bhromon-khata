import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { validateFriendInput } from "@/lib/validation";
import type { TripFriend } from "@/types/database";

interface FriendFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingFriends: TripFriend[];
  editingFriend?: TripFriend | null;
  onSave: (input: { name: string; phone: string | null }) => Promise<void>;
}

export function FriendFormSheet({
  open,
  onOpenChange,
  existingFriends,
  editingFriend,
  onSave,
}: FriendFormSheetProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingFriend) {
      setName(editingFriend.name);
      setPhone(editingFriend.phone ?? "");
    } else {
      setName("");
      setPhone("");
    }
  }, [open, editingFriend]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const otherNames = existingFriends
      .filter((f) => f.id !== editingFriend?.id)
      .map((f) => f.name);

    const validationError = validateFriendInput(name, phone, otherNames);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      await onSave({
        name: name.trim(),
        phone: phone.trim() || null,
      });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "বন্ধুর তথ্য সংরক্ষণ করা যায়নি।");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={editingFriend ? "বন্ধুর তথ্য সম্পাদনা" : "নতুন বন্ধু যোগ"}
      description="ভ্রমণে অংশ নেওয়া বন্ধুদের নাম একবার যোগ করলেই সব জায়গায় নির্বাচন করতে পারবেন।"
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

        <div className="space-y-1.5">
          <Label htmlFor="friend-name">বন্ধুর নাম *</Label>
          <Input
            id="friend-name"
            placeholder="যেমন: রাহিম"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="friend-phone">ফোন নম্বর (ঐচ্ছিক)</Label>
          <Input
            id="friend-phone"
            placeholder="যেমন: 01711-000000"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            maxLength={30}
          />
        </div>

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
            {editingFriend ? "আপডেট করুন" : "যোগ করুন"}
          </Button>
        </div>
      </form>
    </ResponsiveSheet>
  );
}
