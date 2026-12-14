export type ExpenseCategory =
  | "food"
  | "transport"
  | "hotel"
  | "tickets"
  | "shopping"
  | "other";

export type SplitType = "equal" | "selected" | "custom" | "percentage" | "ratio";

export type ChecklistCategory = "prep" | "packing" | "booking" | "other";

export interface Trip {
  id: string;
  user_id: string;
  title: string;
  destination: string | null;
  start_date: string | null;
  end_date: string | null;
  currency: string;
  budget?: number | null;
  share_token: string | null;
  is_public: boolean;
  created_at: string;
}

export interface TripFriend {
  id: string;
  user_id: string;
  trip_id: string;
  name: string;
  phone: string | null;
  created_at: string;
}

export interface TripExpense {
  id: string;
  user_id: string;
  trip_id: string;
  title: string;
  place: string | null;
  category: ExpenseCategory;
  amount: number;
  paid_by: string; // 'fund' or trip_friends.id
  split_type: SplitType;
  spent_on: string;
  note: string | null;
  receipt_id?: string | null;
  foreign_amount?: number | null;
  foreign_currency?: string | null;
  exchange_rate?: number | null;
  created_at: string;
}

export interface TripExpenseShare {
  id: string;
  user_id: string;
  expense_id: string;
  friend_id: string;
  share_amount: number;
  created_at: string;
}

export interface TripContribution {
  id: string;
  user_id: string;
  trip_id: string;
  friend_id: string;
  amount: number;
  received_on: string;
  note: string | null;
  created_at: string;
}

export interface TripSettlement {
  id: string;
  user_id: string;
  trip_id: string;
  from_friend_id: string | null; // null = organizer / trip fund
  to_friend_id: string | null; // null = organizer / trip fund
  amount: number;
  settled_on: string;
  created_at: string;
}

export interface TripChecklistItem {
  id: string;
  user_id: string;
  trip_id: string;
  title: string;
  category: ChecklistCategory;
  completed: boolean;
  created_at: string;
}

export interface TripBundle {
  trip: Trip;
  friends: TripFriend[];
  expenses: TripExpense[];
  shares: TripExpenseShare[];
  contributions: TripContribution[];
  settlements: TripSettlement[];
  checklist: TripChecklistItem[];
}

export interface PublicTripSummary {
  trip: Pick<Trip, "id" | "title" | "destination" | "start_date" | "end_date" | "currency" | "budget">;
  friends: Array<Pick<TripFriend, "id" | "name">>;
  expenses: Array<
    Pick<
      TripExpense,
      "id" | "title" | "place" | "category" | "amount" | "paid_by" | "split_type" | "spent_on"
    >
  >;
  shares: Array<Pick<TripExpenseShare, "id" | "expense_id" | "friend_id" | "share_amount">>;
  contributions: Array<Pick<TripContribution, "id" | "friend_id" | "amount" | "received_on">>;
  settlements: Array<
    Pick<TripSettlement, "id" | "from_friend_id" | "to_friend_id" | "amount" | "settled_on">
  >;
}
