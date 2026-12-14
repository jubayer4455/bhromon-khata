import { useState, type ReactNode } from "react";
import { Delete, Lock, ShieldCheck, Wallet } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { toBanglaNumber } from "@/lib/format";
import { isPinLockEnabled, isSessionUnlocked, verifyPin } from "@/lib/pin-lock";

interface PinLockGateProps {
  children: ReactNode;
}

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

export function PinLockGate({ children }: PinLockGateProps) {
  const [locked, setLocked] = useState<boolean>(() => isPinLockEnabled() && !isSessionUnlocked());
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  if (!locked) {
    return <>{children}</>;
  }

  const handleDigit = async (digit: string) => {
    if (checking || pin.length >= 4) return;
    setError(null);
    const next = `${pin}${digit}`;
    setPin(next);

    if (next.length === 4) {
      setChecking(true);
      try {
        const ok = await verifyPin(next);
        if (ok) {
          setLocked(false);
          setPin("");
        } else {
          setError("ভুল পিন দিয়েছেন। আবার চেষ্টা করুন।");
          setPin("");
        }
      } finally {
        setChecking(false);
      }
    }
  };

  const handleBackspace = () => {
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8">
      <Card className="w-full max-w-sm">
        <CardContent className="p-6 sm:p-7 space-y-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm">
            <Wallet className="h-7 w-7" />
          </div>

          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--secondary)] px-3 py-1 text-xs font-semibold text-[var(--primary)]">
              <Lock className="h-3.5 w-3.5" />
              প্রাইভেসি পিন লক
            </div>
            <h1 className="text-xl font-bold pt-1">ভ্রমণ খাতা আনলক করুন</h1>
            <p className="text-xs text-[var(--muted-foreground)]">
              আপনার ডিভাইসের হিসাব দেখতে ৪ সংখ্যার পিন দিন।
            </p>
          </div>

          <div className="flex items-center justify-center gap-3.5" aria-label="পিন ডটস">
            {[0, 1, 2, 3].map((idx) => (
              <span
                key={idx}
                className={`h-3.5 w-3.5 rounded-full border-2 transition-all ${
                  idx < pin.length
                    ? "border-[var(--primary)] bg-[var(--primary)] scale-110"
                    : "border-[var(--border)] bg-[var(--background)]"
                }`}
              />
            ))}
          </div>

          {error && (
            <p role="alert" className="text-xs font-semibold text-[var(--negative)]">
              {error}
            </p>
          )}

          <div className="grid grid-cols-3 gap-2.5 max-w-[260px] mx-auto">
            {DIGITS.map((d) => (
              <button
                key={d}
                type="button"
                disabled={checking}
                onClick={() => handleDigit(d)}
                className="h-14 rounded-2xl border border-[var(--border)] bg-[var(--background)] text-lg font-bold hover:bg-[var(--secondary)] active:scale-95 transition-all cursor-pointer"
              >
                {toBanglaNumber(Number(d))}
              </button>
            ))}
            <div className="flex items-center justify-center text-[var(--muted-foreground)]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <button
              type="button"
              disabled={checking}
              onClick={() => handleDigit("0")}
              className="h-14 rounded-2xl border border-[var(--border)] bg-[var(--background)] text-lg font-bold hover:bg-[var(--secondary)] active:scale-95 transition-all cursor-pointer"
            >
              {toBanglaNumber(0)}
            </button>
            <button
              type="button"
              aria-label="মুছুন"
              disabled={checking || pin.length === 0}
              onClick={handleBackspace}
              className="h-14 flex items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--secondary)]/65 hover:bg-[var(--secondary)] active:scale-95 transition-all disabled:opacity-40 cursor-pointer"
            >
              <Delete className="h-5 w-5" />
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
