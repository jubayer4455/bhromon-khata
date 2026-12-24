import {
  Banknote,
  Briefcase,
  Car,
  Coffee,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  Landmark,
  Package,
  PiggyBank,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  Tag,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { CustomCategory, PersonalCategory, PersonalWalletType } from "@/types/database";

export interface PersonalCategoryMeta {
  id: PersonalCategory;
  label: string;
  kind: "expense" | "income" | "both";
  icon: LucideIcon;
  chartColor: string;
  badgeBg: string;
  badgeText: string;
}

export const PERSONAL_CATEGORIES: PersonalCategoryMeta[] = [
  {
    id: "food",
    label: "খাবার ও নাস্তা",
    kind: "expense",
    icon: Coffee,
    chartColor: "#2F6F4E",
    badgeBg: "bg-emerald-100/80",
    badgeText: "text-emerald-900",
  },
  {
    id: "groceries",
    label: "বাজার-সদাই",
    kind: "expense",
    icon: ShoppingBasket,
    chartColor: "#40826D",
    badgeBg: "bg-teal-100/80",
    badgeText: "text-teal-900",
  },
  {
    id: "transport",
    label: "যাতায়াত ও ভাড়া",
    kind: "expense",
    icon: Car,
    chartColor: "#D97736",
    badgeBg: "bg-amber-100/80",
    badgeText: "text-amber-900",
  },
  {
    id: "bills",
    label: "বিল ও রিচার্জ",
    kind: "expense",
    icon: Zap,
    chartColor: "#3B7A8C",
    badgeBg: "bg-sky-100/80",
    badgeText: "text-sky-900",
  },
  {
    id: "health",
    label: "স্বাস্থ্য ও ওষুধ",
    kind: "expense",
    icon: HeartPulse,
    chartColor: "#C84B59",
    badgeBg: "bg-rose-100/80",
    badgeText: "text-rose-900",
  },
  {
    id: "shopping",
    label: "কেনাকাটা",
    kind: "expense",
    icon: ShoppingBag,
    chartColor: "#9A4C62",
    badgeBg: "bg-pink-100/80",
    badgeText: "text-pink-900",
  },
  {
    id: "family",
    label: "বাসা ও পরিবার",
    kind: "expense",
    icon: Home,
    chartColor: "#8C5E3C",
    badgeBg: "bg-orange-100/80",
    badgeText: "text-orange-950",
  },
  {
    id: "education",
    label: "শিক্ষা ও বই",
    kind: "expense",
    icon: GraduationCap,
    chartColor: "#536895",
    badgeBg: "bg-indigo-100/80",
    badgeText: "text-indigo-900",
  },
  {
    id: "entertainment",
    label: "বিনোদন ও আড্ডা",
    kind: "expense",
    icon: Sparkles,
    chartColor: "#8E5E93",
    badgeBg: "bg-purple-100/80",
    badgeText: "text-purple-900",
  },
  {
    id: "cashout",
    label: "ক্যাশ-আউট / ভাঙা",
    kind: "both",
    icon: Banknote,
    chartColor: "#B3742B",
    badgeBg: "bg-yellow-100/80",
    badgeText: "text-yellow-950",
  },
  {
    id: "salary",
    label: "বেতন / মাসিক আয়",
    kind: "income",
    icon: Briefcase,
    chartColor: "#256D4A",
    badgeBg: "bg-emerald-100/80",
    badgeText: "text-emerald-900",
  },
  {
    id: "freelance",
    label: "ফ্রিল্যান্সিং / ব্যবসা",
    kind: "income",
    icon: Laptop,
    chartColor: "#2C7A7B",
    badgeBg: "bg-cyan-100/80",
    badgeText: "text-cyan-900",
  },
  {
    id: "gift",
    label: "উপহার / বাড়ি থেকে",
    kind: "both",
    icon: Gift,
    chartColor: "#B76E79",
    badgeBg: "bg-rose-100/80",
    badgeText: "text-rose-900",
  },
  {
    id: "other",
    label: "অন্যান্য",
    kind: "both",
    icon: Package,
    chartColor: "#6B7B6E",
    badgeBg: "bg-stone-200/80",
    badgeText: "text-stone-800",
  },
];

export const PERSONAL_EXPENSE_CATEGORIES = PERSONAL_CATEGORIES.filter(
  (c) => c.kind === "expense" || c.kind === "both"
);

export const PERSONAL_INCOME_CATEGORIES = PERSONAL_CATEGORIES.filter(
  (c) => c.kind === "income" || c.kind === "both"
);

const PERSONAL_CAT_MAP = Object.fromEntries(
  PERSONAL_CATEGORIES.map((c) => [c.id, c])
) as Record<PersonalCategory, PersonalCategoryMeta>;

export const CUSTOM_CATEGORY_COLORS = [
  "#2F6F4E",
  "#3B7A8C",
  "#D97736",
  "#C84B59",
  "#8E5E93",
  "#536895",
  "#8C5E3C",
  "#2C7A7B",
] as const;

export function getPersonalCategoryMeta(
  category: string,
  customCategories?: CustomCategory[]
): PersonalCategoryMeta {
  const builtin = PERSONAL_CAT_MAP[category as PersonalCategory];
  if (builtin) return builtin;
  const custom = customCategories?.find((c) => c.id === category);
  if (custom) {
    return {
      id: custom.id,
      label: custom.label,
      kind: custom.kind,
      icon: Tag,
      chartColor: custom.color || "#6B7B6E",
      badgeBg: "bg-[var(--secondary)]",
      badgeText: "text-[var(--foreground)]",
    };
  }
  return PERSONAL_CAT_MAP.other;
}

export function getAllPersonalCategories(
  kind: "expense" | "income",
  customCategories: CustomCategory[] = []
): PersonalCategoryMeta[] {
  const base = kind === "income" ? PERSONAL_INCOME_CATEGORIES : PERSONAL_EXPENSE_CATEGORIES;
  const extras: PersonalCategoryMeta[] = customCategories
    .filter((c) => c.kind === kind)
    .map((c) => ({
      id: c.id,
      label: c.label,
      kind: c.kind,
      icon: Tag,
      chartColor: c.color || "#6B7B6E",
      badgeBg: "bg-[var(--secondary)]",
      badgeText: "text-[var(--foreground)]",
    }));
  return [...base, ...extras];
}

export interface WalletTypeMeta {
  id: PersonalWalletType;
  label: string;
  icon: LucideIcon;
  accentBg: string;
  accentText: string;
  dotColor: string;
}

export const WALLET_TYPES: WalletTypeMeta[] = [
  {
    id: "cash",
    label: "ক্যাশ / মানিব্যাগ",
    icon: Wallet,
    accentBg: "bg-emerald-100/80",
    accentText: "text-emerald-900",
    dotColor: "#2E6B4E",
  },
  {
    id: "bkash",
    label: "বিকাশ (bKash)",
    icon: Smartphone,
    accentBg: "bg-pink-100/85",
    accentText: "text-pink-900",
    dotColor: "#D12053",
  },
  {
    id: "nagad",
    label: "নগদ (Nagad)",
    icon: Smartphone,
    accentBg: "bg-orange-100/85",
    accentText: "text-orange-950",
    dotColor: "#EA580C",
  },
  {
    id: "bank",
    label: "ব্যাংক / কার্ড",
    icon: Landmark,
    accentBg: "bg-sky-100/85",
    accentText: "text-sky-900",
    dotColor: "#2563EB",
  },
  {
    id: "savings",
    label: "সঞ্চয় / ডিপিএস",
    icon: PiggyBank,
    accentBg: "bg-amber-100/85",
    accentText: "text-amber-950",
    dotColor: "#D97706",
  },
];

const WALLET_TYPE_MAP = Object.fromEntries(
  WALLET_TYPES.map((w) => [w.id, w])
) as Record<PersonalWalletType, WalletTypeMeta>;

export function getWalletTypeMeta(type: string): WalletTypeMeta {
  return WALLET_TYPE_MAP[type as PersonalWalletType] ?? WALLET_TYPE_MAP.cash;
}
