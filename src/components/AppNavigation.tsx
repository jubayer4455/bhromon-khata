import {
  Banknote,
  Compass,
  HandCoins,
  PieChart,
  Plus,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { usePreferences } from "@/contexts/PreferencesContext";
import { cn } from "@/lib/utils";

export type AppSection = "personal" | "trips" | "planner" | "reports";

interface NavItem {
  id: AppSection;
  label: string;
  subLabel: string;
  icon: typeof Wallet;
}

export const APP_NAV_ITEMS: NavItem[] = [
  { id: "personal", label: "পকেট", subLabel: "ওয়ালেট ও ভাঙানো", icon: Wallet },
  { id: "trips", label: "ট্যুর", subLabel: "ভ্রমণ হিসাব", icon: Compass },
  { id: "planner", label: "বাজেট ও দেনা", subLabel: "পাওনা, বিল ও সঞ্চয়", icon: HandCoins },
  { id: "reports", label: "রিপোর্ট", subLabel: "ক্যালেন্ডার ও চার্ট", icon: PieChart },
];

interface DesktopAppRailProps {
  activeSection: AppSection;
  onChangeSection: (section: AppSection) => void;
  onOpenQuickAdd: () => void;
}

export function DesktopAppRail({
  activeSection,
  onChangeSection,
  onOpenQuickAdd,
}: DesktopAppRailProps) {
  const { t } = usePreferences();
  return (
    <aside
      aria-label={t("মূল নেভিগেশন", "Main navigation")}
      className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col lg:gap-2 lg:sticky lg:top-20"
    >
      <div className="rounded-[1.75rem] border border-[var(--border)] bg-[var(--card)] p-3 shadow-sm space-y-2">
        <button
          type="button"
          onClick={onOpenQuickAdd}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] px-4 py-3 text-sm font-bold text-[var(--primary-foreground)] shadow-sm transition hover:opacity-95 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          {t("দ্রুত হিসাব যোগ", "Quick Add")}
        </button>

        <nav className="space-y-1 pt-1">
          {APP_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => onChangeSection(item.id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-all cursor-pointer",
                  active
                    ? "bg-[var(--secondary)] text-[var(--foreground)] font-bold shadow-xs"
                    : "text-[var(--muted-foreground)] hover:bg-[var(--secondary)]/55 hover:text-[var(--foreground)]"
                )}
              >
                <span
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                    active
                      ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                      : "bg-[var(--background)] text-[var(--primary)]"
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm leading-tight truncate">{item.label}</span>
                  <span className="block text-[11px] font-normal text-[var(--muted-foreground)] truncate">
                    {item.subLabel}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}

interface MobileBottomNavProps {
  activeSection: AppSection;
  onChangeSection: (section: AppSection) => void;
  onOpenQuickAdd: () => void;
}

export function MobileBottomNav({
  activeSection,
  onChangeSection,
  onOpenQuickAdd,
}: MobileBottomNavProps) {
  const leftItems = APP_NAV_ITEMS.slice(0, 2);
  const rightItems = APP_NAV_ITEMS.slice(2, 4);

  const renderBtn = (item: NavItem) => {
    const Icon = item.icon;
    const active = activeSection === item.id;
    return (
      <button
        key={item.id}
        type="button"
        aria-current={active ? "page" : undefined}
        onClick={() => onChangeSection(item.id)}
        className={cn(
          "flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer min-h-[48px]",
          active ? "text-[var(--primary)] font-bold" : "text-[var(--muted-foreground)]"
        )}
      >
        <span
          className={cn(
            "flex h-7 w-11 items-center justify-center rounded-full transition-colors",
            active ? "bg-[var(--primary)]/14 text-[var(--primary)]" : ""
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
        <span className="truncate max-w-[74px]">{item.label}</span>
      </button>
    );
  };

  return (
    <nav
      aria-label="মোবাইল অ্যাপ নেভিগেশন"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)]/90 bg-[var(--card)]/95 backdrop-blur-md lg:hidden no-print pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto flex max-w-lg items-center justify-between px-2 py-1">
        {leftItems.map(renderBtn)}

        <div className="flex shrink-0 items-center justify-center px-1.5">
          <button
            type="button"
            aria-label="দ্রুত এন্ট্রি"
            onClick={onOpenQuickAdd}
            className="-mt-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--primary)] text-[var(--primary-foreground)] shadow-lg ring-4 ring-[var(--card)] active:scale-95 transition-transform cursor-pointer"
          >
            <Plus className="h-6 w-6" />
          </button>
        </div>

        {rightItems.map(renderBtn)}
      </div>
    </nav>
  );
}

interface QuickAddMenuSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hasActiveTrip: boolean;
  onSelectPersonalExpense: () => void;
  onSelectPersonalIncome: () => void;
  onSelectNewBreakdown: () => void;
  onSelectTripExpense: () => void;
  onSelectDenomination: () => void;
}

export function QuickAddMenuSheet({
  open,
  onOpenChange,
  hasActiveTrip,
  onSelectPersonalExpense,
  onSelectPersonalIncome,
  onSelectNewBreakdown,
  onSelectTripExpense,
  onSelectDenomination,
}: QuickAddMenuSheetProps) {
  const actions = [
    {
      icon: TrendingDown,
      label: "ব্যক্তিগত খরচ / ভাঙা লিখুন",
      desc: "কোন ওয়ালেট থেকে কোন কাজের জন্য খরচ হলো",
      bg: "bg-rose-100/80 text-rose-900",
      onClick: onSelectPersonalExpense,
    },
    {
      icon: TrendingUp,
      label: "আয় বা টাকা জমা যোগ করুন",
      desc: "বেতন, ফ্রিল্যান্সিং বা হাতে আসা টাকা",
      bg: "bg-emerald-100/80 text-emerald-900",
      onClick: onSelectPersonalIncome,
    },
    {
      icon: Banknote,
      label: "টাকা / নোট ভাঙা শুরু করুন",
      desc: "বিকাশ ক্যাশ-আউট বা ৫,০০০/১,০০০ নোট ভাঙার ট্র্যাক",
      bg: "bg-amber-100/80 text-amber-900",
      onClick: onSelectNewBreakdown,
    },
    {
      icon: Compass,
      label: hasActiveTrip ? "চলমান ট্যুরের খরচ লিখুন" : "নতুন ট্যুর তৈরি করুন",
      desc: hasActiveTrip
        ? "বন্ধুদের ভ্রমণ খাতায় খরচ যোগ করুন"
        : "বন্ধুদের সাথে ভ্রমণ হিসাব শুরু করুন",
      bg: "bg-sky-100/80 text-sky-900",
      onClick: onSelectTripExpense,
    },
    {
      icon: Wallet,
      label: "মোট ব্যালেন্স মেলান",
      desc: "আলাদা নোট নয় — হাতে মোট কত টাকা আছে সরাসরি লিখুন",
      bg: "bg-stone-200/80 text-stone-800",
      onClick: onSelectDenomination,
    },
  ];

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title="দ্রুত হিসাব যোগ করুন"
      description="Zubro Cost — কী ধরনের এন্ট্রি করতে চান তা বেছে নিন।"
    >
      <div className="space-y-2.5">
        {actions.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                onOpenChange(false);
                item.onClick();
              }}
              className="flex w-full items-center gap-3.5 rounded-2xl border border-[var(--border)] bg-[var(--background)]/75 p-3.5 text-left transition hover:bg-[var(--secondary)] cursor-pointer"
            >
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${item.bg}`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block font-bold text-sm">{item.label}</span>
                <span className="block text-xs text-[var(--muted-foreground)]">{item.desc}</span>
              </span>
            </button>
          );
        })}
      </div>
    </ResponsiveSheet>
  );
}
