export type Frequency = 'One-time' | 'Daily' | 'Weekly' | 'Monthly' | 'Yearly';
export type Tone = 'teal' | 'red' | 'blue' | 'amber' | 'green';

/** A category owned by the signed-in user, created through the API. */
export interface Category {
  id: string;
  name: string;
  type: 'INCOME' | 'EXPENSE';
}

export interface CategoryMeta {
  icon: string;
  tone: Tone;
  /** Series colour used by the charts. */
  color: string;
}

export interface Expense {
  id: string;
  /** The API calls this `description`. */
  name: string;
  amount: number;
  /** ISO date (yyyy-MM-dd). */
  date: string;
  categoryId: string;
  /** Category name, for display. */
  category: string;
  recurring: boolean;
  frequency: Frequency;
}

export type ExpenseInput = Omit<Expense, 'id' | 'category'>;

/** Frequencies a recurring expense can be given in the app. */
export const FREQUENCIES: Frequency[] = ['Weekly', 'Monthly', 'Yearly'];

export interface Income {
  id: string;
  /** The API calls this `source`. */
  name: string;
  amount: number;
  /** ISO date (yyyy-MM-dd). */
  date: string;
}

export type IncomeInput = Omit<Income, 'id'>;

export interface BudgetLimit {
  categoryId: string;
  category: string;
  limit: number;
}

/** One budget per month, as the API stores it: an overall limit plus a limit per category. */
export interface Budget {
  id: string;
  /** Month key (yyyy-MM). */
  month: string;
  totalLimit: number;
  limits: BudgetLimit[];
}

export interface GoalRecord {
  id: string;
  title: string;
  /** The API calls this `targetAmount`. */
  target: number;
  /** The API calls this `currentAmount`. */
  saved: number;
  /** ISO date (yyyy-MM-dd) or null when the goal has no deadline. */
  targetDate: string | null;
  /** When the goal was created; goals are listed oldest first. */
  createdAt: string;
}

export type GoalInput = Omit<GoalRecord, 'id' | 'createdAt'>;

export type BudgetStatus = 'On track' | 'Near limit' | 'At limit' | 'Over budget';

export interface BudgetRow {
  categoryId: string;
  category: string;
  limit: number;
  spent: number;
  remaining: number;
  /** Percentage of the limit used, 0–999. */
  used: number;
  status: BudgetStatus;
  bar: string;
  pill: string;
}
