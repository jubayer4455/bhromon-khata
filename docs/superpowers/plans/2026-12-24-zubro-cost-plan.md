# Zubro Cost (`v2.0.0`) Implementation Plan

> **For agentic workers:** Follow TDD (`test-driven-development`), React performance practices (`react-best-practices`), accessibility (`a11y-debugging`), and fresh verification (`verification-before-completion`).

**Goal:** Transform ভ্রমণ খাতা into **Zubro Cost (`v2.0.0`)** — adding a complete Personal Wallet, Income/Expense, Cash-Out & Money Breakdown ("কত আছে, কত ভাঙলাম, কিসের জন্য ভাঙলাম"), Budgets, Lend/Borrow, Recurring Bills, Savings Goals, Calendar & Analytics system alongside the Group Trip system inside a unified mobile-first App Shell with custom logo/launcher icons.

**Architecture:** Deterministic TypeScript pure logic modules (`src/lib/personal-ledger.ts`, `src/lib/personal-categories.ts`, `src/lib/validation.ts`) tested with Vitest before UI wiring, backed by schema v3 in `deviceStore` (`LocalStorage` + `IndexedDB`) with backward-compatible migration from v1/v2 data. UI organized cleanly into an `AppShell` navigation layout (`পকেট`, `ট্যুর`, Quick `+`, `বাজেট ও দেনা`, `রিপোর্ট`) with lazy-loaded charts/heavy modals.

**Tech Stack:** React 19, TypeScript 7, Tailwind CSS v4, Radix UI, Lucide React, TanStack Query v5, Recharts v3, Vite PWA, Capacitor Android 9, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-24-zubro-cost-design.md`

---

### Task 1: Domain Types, Validation & Personal Ledger Pure Engine (TDD)
- **Files:** `src/types/database.ts`, `src/lib/personal-categories.ts`, `src/lib/personal-ledger.ts`, `src/lib/validation.ts`, `src/lib/personal-ledger.test.ts`
- **Steps:**
  1. Write failing Vitest unit tests covering: wallet current balance calculation (`opening_balance + incomes - expenses - transfers_out - fees + transfers_in`), Money Breakdown Batch remaining balance + per-item list + percentage used, Category Budgets & daily burn rate forecast, Denomination note counter (`৳১,০০০..৳১`), Debt remaining balance + partial repayments + WhatsApp reminder text formatting, Monthly calendar aggregation.
  2. Run `npx vitest run src/lib/personal-ledger.test.ts` -> verify FAIL.
  3. Implement types, categories, validation rules, and pure calculation helpers in `personal-ledger.ts` & `personal-categories.ts`.
  4. Re-run tests -> verify PASS.

### Task 2: Storage Schema v3 (`deviceStore` + `dataService` + `csv` + Migration) (TDD)
- **Files:** `src/lib/device-store.ts`, `src/lib/data-service.ts`, `src/lib/csv.ts`, `src/lib/device-store.test.ts`
- **Steps:**
  1. Extend `device-store.test.ts` with failing tests for: v2->v3 auto-migration preserving old trips, default wallet creation (`মানিব্যাগ`, `বিকাশ`, `নগদ`, `ব্যাংক`), creating a Money Breakdown Batch (`৳৫,০০০`) from bKash -> মানিব্যাগ with `1.85%` fee and logging linked expenses, partial debt payment & recurring bill mark-paid advancing next due date, savings goal deposit & full backup export/merge import.
  2. Run tests -> verify FAIL.
  3. Implement CRUD methods on `deviceStore` & `dataService`, safe defaults, personal CSV export, and sample personal finance dataset generator (`loadSamplePersonalData`).
  4. Re-run tests -> verify PASS.

### Task 3: Unified Zubro Cost Brand Identity, Logo & Launcher Icons
- **Files:** `src/lib/app-info.ts`, `src/components/ZubroLogo.tsx`, `index.html`, `vite.config.ts`, `capacitor.config.ts`, `android/app/src/main/res/values/strings.xml`, `android/app/build.gradle`, `public/favicon.svg`, `public/icons/*.png`, `android/app/src/main/res/mipmap-*`, `vercel.json`
- **Steps:**
  1. Update version to `2.0.0` (`versionCode 3`), update app name & manifests to **Zubro Cost**.
  2. Design crisp custom **Zubro Cost** vector emblem (`ZubroLogo.tsx`, `favicon.svg`) and render sharp raster PNGs for PWA (`192`, `512`, `apple-touch-icon`) and Android adaptive icons (`mipmap-mdpi`..`xxxhdpi` foreground/launcher/round).
  3. Update `PinLockGate.tsx` & `BackupSheet.tsx` copy to **Zubro Cost**.

### Task 4: Personal Ledger Views & Sheets (`পকেট`, `বাজেট ও দেনা`, `রিপোর্ট`, Quick `+`)
- **Files:**
  - `src/components/personal/WalletManagementSheet.tsx`
  - `src/components/personal/PersonalTransactionSheet.tsx` (Expense / Income / Transfer with 1.85% Cash-out charge toggle, Breakdown Batch link, Voice input, Quick Parse, Foreign Currency, Receipt photo)
  - `src/components/personal/BreakdownBatchSheet.tsx` (Start new "নোট/টাকা ভাঙানো" batch & inspect itemized spent vs remaining)
  - `src/components/personal/DenominationModal.tsx` (Bangladeshi note counter + reconcile wallet cash)
  - `src/components/personal/PersonalHomeView.tsx` (`পকেট` main view: Net Cash Hero, Wallet carousel/cards, Active Breakdown Batches, Search/Category/Wallet filters, Timeline grouped by date, Duplicate action, Receipt preview)
  - `src/components/personal/PlannerView.tsx` (`বাজেট ও দেনা` main view: Budgets with burn-rate prediction, Lend/Borrow IOUs with partial payment & WhatsApp reminder, Recurring Bills with 1-tap pay, Savings Goals)
  - `src/components/personal/ReportsOverviewView.tsx` (`রিপোর্ট` main view: Interactive Month Calendar grid, Monthly Bar + Category Donut charts, Lifetime Personal + All Trips summary, CSV/JSON Export)

### Task 5: Native App Shell Navigation + Enhanced Tour View + Showcase Landing Page
- **Files:**
  - `src/components/AppNavigation.tsx` (Bottom nav bar on mobile + left nav rail on desktop + centered Quick `+` action sheet)
  - `src/pages/DashboardPage.tsx` (Integrates Personal/Planner/Trips/Reports inside unified Zubro Cost App Shell)
  - `src/components/dashboard/tabs/BalancesTab.tsx` & `src/components/dashboard/tabs/ExpensesTab.tsx` (Add WhatsApp settle-up reminder + partial payment + duplicate expense shortcut on Trips too)
  - `src/pages/LandingPage.tsx` (Zubro Cost Showcase page highlighting both Personal Wallet/Breakdown + Group Tours, interactive preview mockup, v2.0.0 APK download)
  - `src/App.tsx`, `src/App.test.tsx`, `src/lib/quick-parse.ts` (Add wallet/breakdown keyword smart parsing + tests)

### Task 6: Verification, Signed Android APK v2.0.0, GitHub Release & Vercel Production Deployment
- Run `npm run typecheck`, full `npm run test`, `npm run build`, and `npm run build:android`.
- Sync Capacitor Android, assemble signed release APK (`assembleRelease`), verify via `apksigner` and `aapt2`.
- Commit & push to GitHub `main`, tag `v2.0.0`, publish GitHub Release with APK asset.
- Deploy to Vercel production, verify HTTP headers/redirects and test every flow live across desktop & mobile (`375x812`) via browser subagent.
