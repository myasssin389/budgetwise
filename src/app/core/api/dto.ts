import { Budget, Expense, ExpenseInput, Frequency, GoalInput, GoalRecord, Income, IncomeInput } from '../models';
import { round2 } from '../money';

/* Shapes exactly as the API sends and takes them. Money arrives as decimal strings and dates as
   UTC-midnight timestamps; the functions below turn them into the app's models and back. */

export interface CategoryDto {
  id: string;
  name: string;
  type: 'INCOME' | 'EXPENSE';
}

type ApiFrequency = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export interface ExpenseDto {
  id: string;
  amount: string | number;
  categoryId: string;
  date: string;
  description: string | null;
  isRecurring: boolean;
  frequency: ApiFrequency | null;
  category?: CategoryDto;
}

export interface ExpenseInputDto {
  amount: number;
  categoryId: string;
  date: string;
  description: string;
  isRecurring: boolean;
  frequency: ApiFrequency | null;
}

export interface IncomeDto {
  id: string;
  source: string;
  amount: string | number;
  date: string;
  description: string | null;
}

export interface IncomeInputDto {
  source: string;
  amount: number;
  date: string;
}

export interface BudgetCategoryDto {
  categoryId: string;
  limit: string | number;
  /** Included by GET /budgets but not by the write endpoints. */
  category?: CategoryDto;
}

export interface BudgetDto {
  id: string;
  month: string;
  totalLimit: string | number;
  categories: BudgetCategoryDto[];
}

export interface BudgetInputDto {
  month: string;
  totalLimit: number;
  categories: { categoryId: string; limit: number }[];
}

export interface GoalDto {
  id: string;
  title: string;
  targetAmount: string | number;
  currentAmount: string | number;
  deadline: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GoalInputDto {
  title: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string | null;
}

export interface AuthResponseDto {
  token: string;
  user: { id: string; name: string; email: string };
}

const amount = (value: string | number) => round2(Number(value));
/** The calendar day of a UTC-midnight timestamp, avoiding any timezone shift. */
const day = (timestamp: string) => timestamp.slice(0, 10);

const TO_APP: Record<ApiFrequency, Exclude<Frequency, 'One-time'>> = {
  DAILY: 'Daily', WEEKLY: 'Weekly', MONTHLY: 'Monthly', YEARLY: 'Yearly'
};
const TO_API: Partial<Record<Frequency, ApiFrequency>> = {
  Daily: 'DAILY', Weekly: 'WEEKLY', Monthly: 'MONTHLY', Yearly: 'YEARLY'
};

export function toExpense(dto: ExpenseDto): Expense {
  return {
    id: dto.id,
    name: dto.description ?? '',
    amount: amount(dto.amount),
    date: day(dto.date),
    categoryId: dto.categoryId,
    category: dto.category?.name ?? '',
    recurring: dto.isRecurring,
    frequency: dto.frequency ? TO_APP[dto.frequency] : 'One-time'
  };
}

export function toExpenseInput(input: ExpenseInput): ExpenseInputDto {
  return {
    amount: input.amount,
    categoryId: input.categoryId,
    date: input.date,
    description: input.name,
    isRecurring: input.recurring,
    // The API wants a frequency exactly when the expense is recurring.
    frequency: input.recurring ? TO_API[input.frequency] ?? null : null
  };
}

export function toIncome(dto: IncomeDto): Income {
  return { id: dto.id, name: dto.source, amount: amount(dto.amount), date: day(dto.date) };
}

export function toIncomeInput(input: IncomeInput): IncomeInputDto {
  return { source: input.name, amount: input.amount, date: input.date };
}

/** `categoryName` fills in names the write endpoints leave out. */
export function toBudget(dto: BudgetDto, categoryName: (id: string) => string): Budget {
  return {
    id: dto.id,
    month: day(dto.month).slice(0, 7),
    totalLimit: amount(dto.totalLimit),
    limits: dto.categories.map(limit => ({
      categoryId: limit.categoryId,
      category: limit.category?.name ?? categoryName(limit.categoryId),
      limit: amount(limit.limit)
    }))
  };
}

export function toGoal(dto: GoalDto): GoalRecord {
  return {
    id: dto.id,
    title: dto.title,
    target: amount(dto.targetAmount),
    saved: amount(dto.currentAmount),
    targetDate: dto.deadline ? day(dto.deadline) : null,
    createdAt: dto.createdAt
  };
}

export function toGoalInput(input: GoalInput): GoalInputDto {
  return { title: input.title, targetAmount: input.target, currentAmount: input.saved, deadline: input.targetDate };
}
