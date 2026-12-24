import { deviceStore, type ChecklistPresetKey, type PersonalBundle } from "@/lib/device-store";
import type {
  ChecklistCategory,
  CustomCategory,
  ExpenseCategory,
  MoneyBreakdownBatch,
  PersonalBudget,
  PersonalCategory,
  PersonalDebt,
  PersonalTransaction,
  PersonalTransactionKind,
  PersonalWallet,
  PersonalWalletType,
  PublicTripSummary,
  RecurringBill,
  SavingsGoal,
  SplitType,
  Trip,
  TripBundle,
  TripChecklistItem,
  TripContribution,
  TripExpense,
  TripFriend,
  TripSettlement,
} from "@/types/database";

export const dataService = {
  async listTrips(): Promise<Trip[]> {
    return deviceStore.listTrips();
  },

  async listAllTripExpenses(): Promise<TripExpense[]> {
    return deviceStore.listAllTripExpenses();
  },

  async getTripBundle(tripId: string): Promise<TripBundle | null> {
    return deviceStore.getTripBundle(tripId);
  },

  async listUserFriendNames(): Promise<string[]> {
    return deviceStore.listUserFriendNames();
  },

  async createTripWithFriends(input: {
    title: string;
    destination: string | null;
    start_date: string | null;
    end_date: string | null;
    budget?: number | null;
    friendNames: string[];
  }): Promise<Trip> {
    return deviceStore.createTripWithFriends(input);
  },

  async updateTrip(
    tripId: string,
    patch: Partial<Pick<Trip, "title" | "destination" | "start_date" | "end_date" | "budget">>
  ): Promise<Trip> {
    return deviceStore.updateTrip(tripId, patch);
  },

  async deleteTrip(tripId: string): Promise<void> {
    deviceStore.deleteTrip(tripId);
  },

  async addFriend(tripId: string, name: string, phone: string | null): Promise<TripFriend> {
    return deviceStore.addFriend(tripId, name, phone);
  },

  async updateFriend(friendId: string, name: string, phone: string | null): Promise<TripFriend> {
    return deviceStore.updateFriend(friendId, name, phone);
  },

  async deleteFriendSafely(friendId: string): Promise<void> {
    deviceStore.deleteFriendSafely(friendId);
  },

  async saveExpenseWithShares(input: {
    expenseId?: string;
    tripId: string;
    title: string;
    place: string | null;
    category: ExpenseCategory;
    amount: number;
    paid_by: string;
    split_type: SplitType;
    spent_on: string;
    note: string | null;
    receipt_id?: string | null;
    foreign_amount?: number | null;
    foreign_currency?: string | null;
    exchange_rate?: number | null;
    wallet_id?: string | null;
    shares: Array<{ friend_id: string; share_amount: number }>;
  }): Promise<TripExpense> {
    return deviceStore.saveExpenseWithShares(input);
  },

  async deleteExpense(expenseId: string) {
    return deviceStore.deleteExpense(expenseId);
  },

  async restoreExpense(snap: NonNullable<ReturnType<typeof deviceStore.deleteExpense>>): Promise<void> {
    deviceStore.restoreExpense(snap);
  },

  async saveContribution(input: {
    contributionId?: string;
    tripId: string;
    friend_id: string;
    amount: number;
    received_on: string;
    note: string | null;
    wallet_id?: string | null;
  }): Promise<TripContribution> {
    return deviceStore.saveContribution(input);
  },

  async deleteContribution(contributionId: string) {
    return deviceStore.deleteContribution(contributionId);
  },

  async restoreContribution(snap: NonNullable<ReturnType<typeof deviceStore.deleteContribution>>): Promise<void> {
    deviceStore.restoreContribution(snap);
  },

  async createSettlement(input: {
    tripId: string;
    from_friend_id: string | null;
    to_friend_id: string | null;
    amount: number;
    settled_on: string;
  }): Promise<TripSettlement> {
    return deviceStore.createSettlement(input);
  },

  async deleteSettlement(settlementId: string): Promise<void> {
    deviceStore.deleteSettlement(settlementId);
  },

  async addChecklistItem(
    tripId: string,
    title: string,
    category: ChecklistCategory = "prep"
  ): Promise<TripChecklistItem> {
    return deviceStore.addChecklistItem(tripId, title, category);
  },

  async toggleChecklistItem(itemId: string): Promise<TripChecklistItem> {
    return deviceStore.toggleChecklistItem(itemId);
  },

  async deleteChecklistItem(itemId: string): Promise<void> {
    deviceStore.deleteChecklistItem(itemId);
  },

  async applyChecklistPreset(tripId: string, presetKey: ChecklistPresetKey): Promise<number> {
    return deviceStore.applyChecklistPreset(tripId, presetKey);
  },

  async importPublicSummary(summary: PublicTripSummary): Promise<Trip> {
    return deviceStore.importPublicSummaryAsNewTrip(summary);
  },

  async loadSampleTrip(): Promise<Trip> {
    return deviceStore.loadSampleTrip();
  },

  async getPersonalBundle(): Promise<PersonalBundle> {
    return deviceStore.getPersonalBundle();
  },

  async saveWallet(input: {
    walletId?: string;
    name: string;
    type: PersonalWalletType;
    opening_balance: number;
  }): Promise<PersonalWallet> {
    return deviceStore.saveWallet(input);
  },

  async deleteWallet(walletId: string): Promise<void> {
    deviceStore.deleteWallet(walletId);
  },

  async reconcileWalletWithCount(
    walletId: string,
    countedTotal: number,
    currentBalance: number,
    occurredOn: string
  ): Promise<PersonalTransaction | null> {
    return deviceStore.reconcileWalletWithCount(walletId, countedTotal, currentBalance, occurredOn);
  },

  async savePersonalTransaction(input: {
    txId?: string;
    kind: PersonalTransactionKind;
    title: string;
    purpose?: string | null;
    category: PersonalCategory;
    amount: number;
    fee_amount?: number;
    wallet_id: string;
    to_wallet_id?: string | null;
    breakdown_id?: string | null;
    occurred_on: string;
    note?: string | null;
    receipt_id?: string | null;
    foreign_amount?: number | null;
    foreign_currency?: string | null;
    exchange_rate?: number | null;
  }): Promise<PersonalTransaction> {
    return deviceStore.savePersonalTransaction(input);
  },

  async deletePersonalTransaction(txId: string) {
    return deviceStore.deletePersonalTransaction(txId);
  },

  async restorePersonalTransaction(
    snap: NonNullable<ReturnType<typeof deviceStore.deletePersonalTransaction>>
  ): Promise<void> {
    deviceStore.restorePersonalTransaction(snap);
  },

  async bulkAddPersonalTransactions(
    rows: Array<Omit<PersonalTransaction, "id" | "created_at">>
  ): Promise<number> {
    return deviceStore.bulkAddPersonalTransactions(rows);
  },

  async saveCustomCategory(input: {
    label: string;
    kind: "expense" | "income";
    color: string;
  }): Promise<CustomCategory> {
    return deviceStore.saveCustomCategory(input);
  },

  async deleteCustomCategory(categoryId: string): Promise<void> {
    deviceStore.deleteCustomCategory(categoryId);
  },

  async createBreakdownBatch(input: {
    title: string;
    source_wallet_id?: string | null;
    target_wallet_id: string;
    initial_amount: number;
    fee_amount?: number;
    created_on: string;
    note?: string | null;
  }): Promise<MoneyBreakdownBatch> {
    return deviceStore.createBreakdownBatch(input);
  },

  async updateBreakdownBatch(
    batchId: string,
    input: {
      title: string;
      source_wallet_id?: string | null;
      target_wallet_id: string;
      initial_amount: number;
      fee_amount?: number;
      created_on: string;
      note?: string | null;
    }
  ): Promise<MoneyBreakdownBatch> {
    return deviceStore.updateBreakdownBatch(batchId, input);
  },

  async toggleBreakdownBatchStatus(batchId: string): Promise<MoneyBreakdownBatch> {
    return deviceStore.toggleBreakdownBatchStatus(batchId);
  },

  async deleteBreakdownBatch(batchId: string, deleteLinkedTransfer = false): Promise<void> {
    deviceStore.deleteBreakdownBatch(batchId, deleteLinkedTransfer);
  },

  async savePersonalBudget(
    category: "all" | PersonalCategory,
    monthlyLimit: number
  ): Promise<PersonalBudget> {
    return deviceStore.savePersonalBudget(category, monthlyLimit);
  },

  async deletePersonalBudget(budgetId: string): Promise<void> {
    deviceStore.deletePersonalBudget(budgetId);
  },

  async savePersonalDebt(input: {
    debtId?: string;
    direction: "lent" | "borrowed";
    person_name: string;
    person_phone?: string | null;
    amount: number;
    wallet_id?: string | null;
    due_date?: string | null;
    occurred_on: string;
    note?: string | null;
    syncWallet?: boolean;
  }): Promise<PersonalDebt> {
    return deviceStore.savePersonalDebt(input);
  },

  async addDebtPayment(
    debtId: string,
    input: { amount: number; paid_on: string; note?: string | null; syncWalletId?: string | null }
  ): Promise<PersonalDebt> {
    return deviceStore.addDebtPayment(debtId, input);
  },

  async deletePersonalDebt(debtId: string): Promise<void> {
    deviceStore.deletePersonalDebt(debtId);
  },

  async saveRecurringBill(input: {
    billId?: string;
    title: string;
    category: PersonalCategory;
    amount: number;
    wallet_id: string;
    frequency: "monthly" | "weekly";
    next_due_on: string;
    active?: boolean;
    bill_type?: "bill" | "emi" | "card";
    total_installments?: number | null;
    paid_installments?: number;
    card_limit?: number | null;
  }): Promise<RecurringBill> {
    return deviceStore.saveRecurringBill(input);
  },

  async markRecurringBillPaid(
    billId: string,
    paidOn: string
  ): Promise<{ bill: RecurringBill; tx: PersonalTransaction }> {
    return deviceStore.markRecurringBillPaid(billId, paidOn);
  },

  async deleteRecurringBill(billId: string): Promise<void> {
    deviceStore.deleteRecurringBill(billId);
  },

  async saveSavingsGoal(input: {
    goalId?: string;
    title: string;
    target_amount: number;
    saved_amount?: number;
    target_date?: string | null;
    wallet_id?: string | null;
    note?: string | null;
  }): Promise<SavingsGoal> {
    return deviceStore.saveSavingsGoal(input);
  },

  async contributeSavingsGoal(
    goalId: string,
    amountDelta: number,
    syncWalletId?: string | null,
    occurredOn?: string
  ): Promise<SavingsGoal> {
    return deviceStore.contributeSavingsGoal(goalId, amountDelta, syncWalletId, occurredOn);
  },

  async deleteSavingsGoal(goalId: string): Promise<void> {
    deviceStore.deleteSavingsGoal(goalId);
  },

  async loadSamplePersonalData(): Promise<void> {
    deviceStore.loadSamplePersonalData();
  },
};
