# Zubro Cost (`v2.0.0`) — Architecture & Feature Design Specification

**Date:** 2026-12-24  
**Brand Name:** **Zubro Cost** (বাংলা সাবটাইটেল: *দৈনিক পকেট, টাকা ভাঙানো ও ভ্রমণ হিসাব*)  
**Platform Targets:** Mobile-first PWA + Web (`https://bhromon-khata.vercel.app`) & Signed Android APK (`com.bhromonkhata.app`, `versionName "2.0.0"`, `versionCode 3`)  
**Storage Privacy Model:** 100% On-Device (`LocalStorage` + `IndexedDB`), Offline-First Bangla Fonts (`@fontsource/hind-siliguri`, `@fontsource/noto-sans-bengali`), Zero Server Database.

---

## 1. Why This Upgrade Exists
Previously (`v1.1.0`), the app focused exclusively on group trips ("ভ্রমণ খাতা"). Because group trips happen occasionally, daily engagement was low. **Zubro Cost** unifies two full-featured systems inside one cohesive native-style mobile app:

1. **পকেট ও দৈনিক হিসাব (Personal Wallet, Income/Expense & Note Breakdown Ledger)** — answers every day:
   - *“আমার কাছে মোট কত আছে?”* (Cash/মানিব্যাগ, bKash, Nagad, Bank/Card, Savings)
   - *“কত ভাঙলাম এবং ঠিক কোন কাজের জন্য ভাঙলাম?”* (Direct expenses, Wallet Cash-out/Transfers with optional 1.85% fee, and tracked **নোট/বান্ডিল ভাঙানো (Money Breakdown Batches)** + Bangladeshi note denomination counter)
   - *Complete personal toolkit:* Monthly/Category Budgets with daily burn-rate forecast, Lend/Borrow ("ধার-দেনা ও পাওনা") with partial payments + WhatsApp reminder, Recurring Bills & Subscriptions ("নিয়মিত বিল"), Savings Goals ("জমানোর লক্ষ্য"), Financial Calendar, Charts & CSV/JSON Backup.
2. **ট্যুর / ভ্রমণ খাতা (Group Trip Expense & Split Ledger)** — retains all existing trip features plus quick WhatsApp settle-up reminders, partial settlements, and duplicate-expense shortcuts.

---

## 2. Backward Compatibility & Data Migration Guarantee
- Preserve Android `applicationId` `"com.bhromonkhata.app"` so existing APK users upgrade cleanly without uninstalling.
- Keep `STORAGE_KEY = "bhromon_khata_device_v1"` (or hydrate seamlessly from `v1`/`v2` snapshot keys in `LocalStorage` and `IndexedDB`) and extend `DeviceDatabase` schema to **version `3`** via additive `normalizeDb()`, guaranteeing 0% data loss for existing trips, friends, shares, receipts, checklists, PIN hash, and theme preference.
- Keep `/downloads/bhromon-khata.apk` redirect in `vercel.json` pointing to Release `v2.0.0`, while also aliasing `/downloads/zubro-cost.apk`.

---

## 3. Navigation & Native App Shell Design
- **Top App Bar (`max-w-[1440px]`):** Custom **Zubro Cost** SVG emblem (`Z` monogram + wallet-route fold in forest green & gold), subtitle `"দৈনিক ও ভ্রমণ হিসাব · অফলাইন"`, quick APK download link (web only), Theme Toggle, and Backup/Security (`PIN` + `JSON`) button.
- **Persistent Mobile Bottom Navigation (`< lg`) & Desktop Left Navigation Rail (`>= lg`):**
  1. **পকেট** (`personal`) — Default view on app launch: Net Balance across Wallets, Wallet filter chips, Quick Actions (খরচ/ভাঙা, আয়/জমা, ক্যাশ-আউট/ট্রান্সফার, বড় নোট ভাঙা), Active Breakdown Batches ("কোন কাজে কত ভাঙলাম"), Denomination Reconciler toggle, Today/Month Ledger with search/filter, duplicate, receipt photo & edit/delete.
  2. **ট্যুর** (`trips`) — Existing full Group Trip tracker with Trip Switcher, 4 Summary Cards, Budget Bar, 6 Tabs (`খরচ`, `জমা`, `বন্ধুরা`, `হিসাব`, `চেকলিস্ট`, `রিপোর্ট`), QR Sync & CSV/PNG Share.
  3. **দ্রুত এন্ট্রি (`+` Elevated Center Action)** — Context-aware Quick Action Sheet allowing 1-tap launch of Personal Expense, Personal Income, Wallet Transfer / Breakdown, or Active Trip Expense.
  4. **বাজেট ও দেনা** (`planner`) — Category Budgets + Monthly Spend Alert, Lend/Borrow IOU Ledger with partial repayment & WhatsApp reminder, Recurring Bills with 1-tap pay, and Savings Goals.
  5. **রিপোর্ট** (`reports`) — Interactive Month Calendar view (daily income/expense per date cell), Cashflow & Category Analytics Charts (`recharts`), Wallet distribution, All-Time Personal + Trip Lifetime Summary card, and CSV/JSON export.

---

## 4. Data Model Additions (`src/types/database.ts`)
Additive fields on `DeviceDatabase` (`version: 3`):
- `wallets: PersonalWallet[]` (`id`, `name`, `type`: `'cash' | 'bkash' | 'nagad' | 'bank' | 'savings'`, `balance`, `color`, `created_at`) — auto-seeded cleanly on fresh init with `মানিব্যাগ (ক্যাশ)`, `বিকাশ`, `নগদ`, `ব্যাংক` (`৳০` starting balances, editable anytime).
- `personal_breakdowns: MoneyBreakdownBatch[]` (`id`, `title`, `source_wallet_id`, `target_wallet_id`, `initial_amount`, `fee_amount`, `created_on`, `status`: `'active' | 'closed'`, `note`, `created_at`) — links any expense via `breakdown_id` to see exactly how a withdrawn/broken lump sum (`৳৫,০০০`) was spent piece by piece and how much remains!
- `personal_transactions: PersonalTransaction[]` (`id`, `kind`: `'expense' | 'income' | 'transfer'`, `title`, `purpose`, `category`, `amount`, `fee_amount`, `wallet_id`, `to_wallet_id`, `breakdown_id`, `occurred_on`, `note`, `receipt_id`, `foreign_amount`, `foreign_currency`, `exchange_rate`, `created_at`).
- `personal_budgets: PersonalBudget[]` (`id`, `category`: `'all' | PersonalExpenseCategory`, `monthly_limit`, `month`: `'YYYY-MM' | 'default'`, `created_at`).
- `personal_debts: PersonalDebt[]` (`id`, `direction`: `'lent' | 'borrowed'`, `person_name`, `person_phone`, `amount`, `paid_amount`, `wallet_id`, `due_date`, `note`, `occurred_on`, `settled`, `created_at`) + `debt_payments?: Array<{ id, amount, paid_on, note? }>`.
- `recurring_bills: RecurringBill[]` (`id`, `title`, `category`, `amount`, `wallet_id`, `frequency`: `'monthly' | 'weekly'`, `next_due_on`, `last_paid_on`, `active`, `created_at`).
- `savings_goals: SavingsGoal[]` (`id`, `title`, `target_amount`, `saved_amount`, `target_date`, `wallet_id`, `note`, `created_at`).

Wallet Balance Rules (`computePersonalBalances` pure helper):
- Opening wallet balances are tracked cleanly OR stored via `opening_balance` + computed delta (`income` to wallet `+`, `expense` from wallet `-`, `transfer` from `wallet_id` `-(amount + fee_amount)` and to `to_wallet_id` `+amount`, debt/goal optional wallet adjustments). Keeping `opening_balance` explicit + derived current balance guarantees historical edits/deletes ALWAYS keep exact mathematical consistency with zero drift!

---

## 5. Brand Assets & Visual Identity
- Vector Emblem (`ZubroLogo.tsx`) + `public/favicon.svg` + generated `public/icons/pwa-192x192.png`, `pwa-512x512.png`, `apple-touch-icon.png` + Android `mipmap-*` & adaptive `ic_launcher_foreground.png`.
- All UI strictly Bangla (`<html lang="bn">`), `৳` with `toLocaleString("bn-BD")`, responsive 360px–1440px, light cream + deep forest green palette plus warm dark mode (`html.dark`), WCAG-compliant contrast & `>= 44px` tap targets.
