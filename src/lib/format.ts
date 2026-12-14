const BANGLA_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export function normalizeDigits(input: string): string {
  return input
    .replace(/[০-৯]/g, (ch) => String(BANGLA_DIGITS.indexOf(ch)))
    .replace(/[,\s৳]/g, "");
}

export function parsePositiveAmount(input: string | number): number | null {
  if (typeof input === "number") {
    return Number.isFinite(input) && input > 0 ? Math.round(input * 100) / 100 : null;
  }
  const normalized = normalizeDigits(input.trim());
  if (!normalized || !/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }
  return Math.round(parsed * 100) / 100;
}

export function parseNonNegativeAmount(input: string | number): number | null {
  if (typeof input === "number") {
    return Number.isFinite(input) && input >= 0 ? Math.round(input * 100) / 100 : null;
  }
  const normalized = normalizeDigits(input.trim());
  if (normalized === "") return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return Math.round(parsed * 100) / 100;
}

export function toBanglaNumber(value: number, options?: Intl.NumberFormatOptions): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toLocaleString("bn-BD", options);
}

export function formatTaka(
  amount: number,
  options?: { whole?: boolean; showPlus?: boolean }
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const whole = options?.whole ?? true;
  const rounded = whole ? Math.round(safe) : Math.round(safe * 100) / 100;
  const absVal = Math.abs(rounded);
  const formatted = absVal.toLocaleString("bn-BD", {
    minimumFractionDigits: 0,
    maximumFractionDigits: whole ? 0 : 2,
  });

  if (rounded < 0) {
    return `-৳${formatted}`;
  }
  if (options?.showPlus && rounded > 0) {
    return `+৳${formatted}`;
  }
  return `৳${formatted}`;
}

export function parseLocalIsoDate(isoDate: string): Date | null {
  const trimmed = isoDate.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(year, month - 1, day);
  if (Number.isNaN(dt.getTime())) return null;
  return dt;
}

export function formatBanglaDate(
  isoDate: string | null | undefined,
  style: "short" | "long" = "short"
): string {
  if (!isoDate) return "";
  const dt = parseLocalIsoDate(isoDate);
  if (!dt) return isoDate;
  return new Intl.DateTimeFormat("bn-BD", {
    day: "numeric",
    month: style === "long" ? "long" : "short",
    year: "numeric",
  }).format(dt);
}

export function formatBanglaDateRange(
  startDate: string | null | undefined,
  endDate: string | null | undefined
): string {
  if (!startDate && !endDate) return "তারিখ নির্ধারিত নয়";
  if (startDate && !endDate) return formatBanglaDate(startDate, "short");
  if (!startDate && endDate) return formatBanglaDate(endDate, "short");
  if (startDate === endDate) return formatBanglaDate(startDate, "short");
  return `${formatBanglaDate(startDate, "short")} — ${formatBanglaDate(endDate, "short")}`;
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getInitialChar(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "ব";
  return Array.from(trimmed)[0] ?? "ব";
}
