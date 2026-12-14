import {
  BedDouble,
  Car,
  Package,
  ShoppingBag,
  Ticket,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import type { ExpenseCategory } from "@/types/database";

export interface CategoryMeta {
  id: ExpenseCategory;
  label: string;
  icon: LucideIcon;
  chartColor: string;
  badgeBg: string;
  badgeText: string;
}

export const EXPENSE_CATEGORIES: CategoryMeta[] = [
  {
    id: "food",
    label: "খাবার",
    icon: Utensils,
    chartColor: "#2F6F4E",
    badgeBg: "bg-emerald-100/80",
    badgeText: "text-emerald-900",
  },
  {
    id: "transport",
    label: "যাতায়াত",
    icon: Car,
    chartColor: "#D97736",
    badgeBg: "bg-amber-100/80",
    badgeText: "text-amber-900",
  },
  {
    id: "hotel",
    label: "হোটেল",
    icon: BedDouble,
    chartColor: "#3B7A8C",
    badgeBg: "bg-sky-100/80",
    badgeText: "text-sky-900",
  },
  {
    id: "tickets",
    label: "টিকিট",
    icon: Ticket,
    chartColor: "#8C5E3C",
    badgeBg: "bg-orange-100/80",
    badgeText: "text-orange-950",
  },
  {
    id: "shopping",
    label: "কেনাকাটা",
    icon: ShoppingBag,
    chartColor: "#9A4C62",
    badgeBg: "bg-rose-100/80",
    badgeText: "text-rose-900",
  },
  {
    id: "other",
    label: "অন্যান্য",
    icon: Package,
    chartColor: "#6B7B6E",
    badgeBg: "bg-stone-200/80",
    badgeText: "text-stone-800",
  },
];

export const CATEGORY_MAP: Record<ExpenseCategory, CategoryMeta> = Object.fromEntries(
  EXPENSE_CATEGORIES.map((c) => [c.id, c])
) as Record<ExpenseCategory, CategoryMeta>;

export function getCategoryMeta(category: string): CategoryMeta {
  return CATEGORY_MAP[category as ExpenseCategory] ?? CATEGORY_MAP.other;
}
