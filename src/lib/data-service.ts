import { deviceStore, type ChecklistPresetKey } from "@/lib/device-store";
import type {
  ChecklistCategory,
  ExpenseCategory,
  PublicTripSummary,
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
    shares: Array<{ friend_id: string; share_amount: number }>;
  }): Promise<TripExpense> {
    return deviceStore.saveExpenseWithShares(input);
  },

  async deleteExpense(expenseId: string): Promise<void> {
    deviceStore.deleteExpense(expenseId);
  },

  async saveContribution(input: {
    contributionId?: string;
    tripId: string;
    friend_id: string;
    amount: number;
    received_on: string;
    note: string | null;
  }): Promise<TripContribution> {
    return deviceStore.saveContribution(input);
  },

  async deleteContribution(contributionId: string): Promise<void> {
    deviceStore.deleteContribution(contributionId);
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
};
