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
  wallet_id?: string | null;
  linked_personal_tx_id?: string | null;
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
  wallet_id?: string | null;
  linked_personal_tx_id?: string | null;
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

// ============================================================
// Zubro Cost — Personal Wallet, Cash-Breakdown & Finance Types
// ============================================================

export type PersonalWalletType = "cash" | "bkash" | "nagad" | "bank" | "savings";

export type PersonalTransactionKind = "expense" | "income" | "transfer";

export type PersonalCategory =
  | "food"
  | "groceries"
  | "transport"
  | "bills"
  | "health"
  | "shopping"
  | "family"
  | "education"
  | "entertainment"
  | "salary"
  | "freelance"
  | "gift"
  | "cashout"
  | "other"
  | (string & {});

export interface CustomCategory {
  id: string;
  label: string;
  kind: "expense" | "income";
  color: string;
  created_at: string;
}

export interface PersonalWallet {
  id: string;
  name: string;
  type: PersonalWalletType;
  opening_balance: number;
  created_at: string;
}

export interface MoneyBreakdownBatch {
  id: string;
  title: string;
  source_wallet_id: string | null;
  target_wallet_id: string;
  initial_amount: number;
  fee_amount: number;
  created_on: string;
  status: "active" | "closed";
  note: string | null;
  transfer_tx_id?: string | null;
  created_at: string;
}

export interface PersonalTransaction {
  id: string;
  kind: PersonalTransactionKind;
  title: string;
  purpose: string | null;
  category: PersonalCategory;
  amount: number;
  fee_amount: number;
  wallet_id: string;
  to_wallet_id?: string | null;
  breakdown_id?: string | null;
  occurred_on: string;
  note: string | null;
  receipt_id?: string | null;
  foreign_amount?: number | null;
  foreign_currency?: string | null;
  exchange_rate?: number | null;
  linked_trip_ref?: {
    kind: "expense" | "contribution";
    id: string;
    tripId: string;
  } | null;
  created_at: string;
}

export interface PersonalBudget {
  id: string;
  category: "all" | PersonalCategory;
  monthly_limit: number;
  created_at: string;
}

export interface DebtRepayment {
  id: string;
  amount: number;
  paid_on: string;
  note: string | null;
}

export interface PersonalDebt {
  id: string;
  direction: "lent" | "borrowed";
  person_name: string;
  person_phone: string | null;
  amount: number;
  paid_amount: number;
  wallet_id: string | null;
  due_date: string | null;
  occurred_on: string;
  note: string | null;
  payments: DebtRepayment[];
  created_at: string;
}

export interface RecurringBill {
  id: string;
  title: string;
  category: PersonalCategory;
  amount: number;
  wallet_id: string;
  frequency: "monthly" | "weekly";
  next_due_on: string;
  last_paid_on: string | null;
  active: boolean;
  bill_type?: "bill" | "emi" | "card";
  total_installments?: number | null;
  paid_installments?: number;
  card_limit?: number | null;
  created_at: string;
}

export interface SavingsGoal {
  id: string;
  title: string;
  target_amount: number;
  saved_amount: number;
  target_date: string | null;
  wallet_id: string | null;
  note: string | null;
  created_at: string;
}
