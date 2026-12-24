import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export type ToastVariant = "success" | "error" | "info";

export interface ToastAction {
  label: string;
  onClick: () => void | Promise<void>;
}

export interface ToastOptions {
  variant?: ToastVariant;
  action?: ToastAction;
  durationMs?: number;
}

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
  action?: ToastAction;
}

interface ToastContextValue {
  showToast: (message: string, variantOrOptions?: ToastVariant | ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

let nextToastId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, variantOrOptions: ToastVariant | ToastOptions = "success") => {
      const opts: ToastOptions =
        typeof variantOrOptions === "string" ? { variant: variantOrOptions } : variantOrOptions;
      const variant = opts.variant ?? "success";
      const durationMs = opts.durationMs ?? (opts.action ? 5500 : 3200);
      const id = nextToastId++;
      setToasts((prev) => [...prev.slice(-2), { id, message, variant, action: opts.action }]);
      window.setTimeout(() => {
        dismiss(id);
      }, durationMs);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-[90] flex flex-col items-center gap-2 px-4 md:inset-x-auto md:right-6 md:bottom-6 md:items-end no-print"
      >
        {toasts.map((toast) => {
          const Icon =
            toast.variant === "error"
              ? AlertCircle
              : toast.variant === "info"
                ? Info
                : CheckCircle2;
          const colors =
            toast.variant === "error"
              ? "border-rose-200 bg-[var(--negative-bg)] text-[var(--negative)]"
              : toast.variant === "info"
                ? "border-[var(--border)] bg-[var(--card)] text-[var(--foreground)]"
                : "border-emerald-200 bg-[var(--card)] text-[var(--positive)]";

          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto flex w-full max-w-sm items-center justify-between gap-2.5 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-lg ${colors}`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="text-[var(--foreground)] break-words">{toast.message}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {toast.action && (
                  <button
                    type="button"
                    onClick={() => {
                      void toast.action?.onClick();
                      dismiss(toast.id);
                    }}
                    className="rounded-lg bg-[var(--primary)] px-2.5 py-1 text-xs font-bold text-[var(--primary-foreground)] hover:opacity-90 cursor-pointer"
                  >
                    {toast.action.label}
                  </button>
                )}
                <button
                  type="button"
                  aria-label="বিজ্ঞপ্তি বন্ধ করুন"
                  onClick={() => dismiss(toast.id)}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[var(--muted-foreground)] hover:bg-[var(--secondary)] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return { showToast: () => {} };
  }
  return ctx;
}
