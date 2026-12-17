import { BudgetDto, CategoryDto, ExpenseDto, GoalDto, IncomeDto } from '../api/dto';

/**
 * The mockup's figures (Alex Morgan, May 2025) exactly as the API would send them for a
 * long-time user. Used as canned responses in tests and to load the demo account; the app itself
 * never imports it.
 *
 * The mockups show six expense rows that sum to $1,684.90 while every total says $3,240.00, so the
 * rest of May's spending is filed as bills dated May 1. December–April are included so the monthly
 * totals equal the Reports table.
 */

export const MOCK_TODAY = '2025-05-24';

const category = (id: string, name: string): CategoryDto => ({ id, name, type: 'EXPENSE' });

export const CATEGORIES: CategoryDto[] = [
  category('cat-housing', 'Housing'),
  category('cat-food', 'Food & groceries'),
  category('cat-transport', 'Transport'),
  category('cat-lifestyle', 'Lifestyle'),
  category('cat-other', 'Other')
];

const CAT = Object.fromEntries(CATEGORIES.map(item => [item.name, item])) as Record<string, CategoryDto>;
const expenseId = (prefix: string, month: string, day: number, name: string) => `exp-${prefix}-${month}-${day}-${name.toLowerCase().replace(/[^a-z]+/g, '')}`;
const expense = (prefix: string, name: string, amount: string, date: string, categoryName: string, frequency: 'WEEKLY' | 'MONTHLY' | 'YEARLY' | null = null): ExpenseDto => ({
  id: expenseId(prefix, date.slice(0, 7), Number(date.slice(8)), name),
  amount,
  categoryId: CAT[categoryName].id,
  date: `${date}T00:00:00.000Z`,
  description: name,
  isRecurring: !!frequency,
  frequency,
  category: CAT[categoryName]
});

const MAY = '2025-05';
const day = (month: string, date: number) => `${month}-${String(date).padStart(2, '0')}`;
const BILLS = day(MAY, 1);

const MAY_EXPENSES: ExpenseDto[] = [
  expense('may', 'Greenmarket', '86.40', day(MAY, 22), 'Food & groceries'),
  expense('may', 'City Transit', '42.00', day(MAY, 21), 'Transport'),
  expense('may', 'Little Italy', '64.50', day(MAY, 16), 'Food & groceries'),
  expense('may', 'Northside Pilates', '60.00', day(MAY, 12), 'Lifestyle', 'MONTHLY'),
  expense('may', 'Read & Co.', '32.00', day(MAY, 9), 'Other'),
  expense('may', 'Apartment rent', '1400.00', BILLS, 'Housing', 'MONTHLY'),
  expense('may', 'Costco stock-up', '286.35', BILLS, 'Food & groceries'),
  expense('may', 'Fresh Direct delivery', '142.60', BILLS, 'Food & groceries'),
  expense('may', 'Vine & Co.', '70.15', BILLS, 'Food & groceries'),
  expense('may', 'Shell gas station', '198.50', BILLS, 'Transport'),
  expense('may', 'Metro card top-up', '95.00', BILLS, 'Transport'),
  expense('may', 'Monthly parking', '84.50', BILLS, 'Transport'),
  expense('may', 'Concert tickets', '165.00', BILLS, 'Lifestyle'),
  expense('may', 'Plant shop', '77.52', BILLS, 'Lifestyle'),
  expense('may', 'Gym & streaming bundle', '62.48', BILLS, 'Lifestyle'),
  expense('may', 'Haircut', '45.00', BILLS, 'Lifestyle'),
  expense('may', 'Utility bill', '171.02', BILLS, 'Other'),
  expense('may', 'Internet + phone bundle', '114.99', BILLS, 'Other'),
  expense('may', 'Renter\'s insurance', '41.99', BILLS, 'Other')
];

/** Rent plus one-off spending per earlier month; the totals match the Reports cash-flow table. */
const HISTORY: Record<string, [string, string, string, number][]> = {
  '2024-12': [['Holiday groceries', '520.00', 'Food & groceries', 20], ['Gift shopping', '385.00', 'Lifestyle', 15], ['Airport parking', '395.00', 'Transport', 18], ['Heating bill', '250.00', 'Other', 3]],
  '2025-01': [['Winter stock-up', '640.00', 'Food & groceries', 21], ['Ski weekend', '480.00', 'Lifestyle', 18], ['New tires', '410.00', 'Transport', 14], ['Heating bill', '270.00', 'Other', 3]],
  '2025-02': [['Fresh Direct delivery', '560.00', 'Food & groceries', 12], ['Valentine\'s dinner', '408.00', 'Lifestyle', 14], ['Car service', '372.00', 'Transport', 8], ['Heating bill', '240.00', 'Other', 3]],
  '2025-03': [['Spring stock-up', '705.00', 'Food & groceries', 19], ['Concert tickets', '520.00', 'Lifestyle', 22], ['Metro card top-up', '455.00', 'Transport', 5], ['Tax prep software', '280.00', 'Other', 9]],
  '2025-04': [['Costco stock-up', '690.00', 'Food & groceries', 18], ['Spa day', '530.00', 'Lifestyle', 13], ['Shell gas station', '462.00', 'Transport', 6], ['Utility bill', '300.00', 'Other', 2]]
};

const HISTORY_EXPENSES: ExpenseDto[] = Object.entries(HISTORY).flatMap(([month, rows]) => [
  expense('hist', 'Apartment rent', '1400.00', day(month, 1), 'Housing', 'MONTHLY'),
  ...rows.map(([name, amount, categoryName, date]) => expense('hist', name, amount, day(month, date), categoryName))
]);

const income = (id: string, source: string, amount: string, date: string): IncomeDto => ({
  id, source, amount, date: `${date}T00:00:00.000Z`, description: null
});

export const EXPENSES: ExpenseDto[] = [...MAY_EXPENSES, ...HISTORY_EXPENSES];

export const INCOMES: IncomeDto[] = [
  income('inc-may-payroll', 'Payroll deposit', '4800.00', day(MAY, 24)),
  income('inc-may-studio', 'Studio North', '800.00', day(MAY, 18)),
  income('inc-may-interest', 'High-yield savings', '200.00', day(MAY, 8)),
  income('inc-dec-payroll', 'Payroll deposit', '4100.00', day('2024-12', 20)),
  income('inc-dec-studio', 'Studio North', '200.00', day('2024-12', 13)),
  income('inc-jan-payroll', 'Payroll deposit', '4800.00', day('2025-01', 24)),
  income('inc-feb-payroll', 'Payroll deposit', '4300.00', day('2025-02', 24)),
  income('inc-feb-interest', 'High-yield savings', '250.00', day('2025-02', 8)),
  income('inc-mar-payroll', 'Payroll deposit', '4800.00', day('2025-03', 24)),
  income('inc-mar-studio', 'Studio North', '300.00', day('2025-03', 15)),
  income('inc-apr-payroll', 'Payroll deposit', '4800.00', day('2025-04', 25)),
  income('inc-apr-studio', 'Studio North', '550.00', day('2025-04', 16))
];

const MONTHS = ['2024-12', '2025-01', '2025-02', '2025-03', '2025-04', '2025-05'];
const LIMITS: [string, string][] = [
  ['Housing', '1500.00'], ['Food & groceries', '600.00'], ['Transport', '500.00'], ['Lifestyle', '450.00'], ['Other', '360.00']
];

export const BUDGETS: BudgetDto[] = MONTHS.map(month => ({
  id: `bud-${month}`,
  month: `${month}-01T00:00:00.000Z`,
  totalLimit: '3410.00',
  categories: LIMITS.map(([name, limit], index) => ({ id: `bl-${month}-${index}`, budgetId: `bud-${month}`, categoryId: CAT[name].id, limit, category: CAT[name] }))
}));

/** Saved so far: Emergency fund 3,250; Japan trip 900; New laptop 600. */
export const GOALS: GoalDto[] = [
  { id: 'goal-emergency', title: 'Emergency fund', targetAmount: '5000.00', currentAmount: '3250.00', deadline: '2025-12-31T00:00:00.000Z', createdAt: '2025-01-05T09:00:00.000Z', updatedAt: '2025-05-20T09:00:00.000Z' },
  { id: 'goal-japan', title: 'Japan trip', targetAmount: '2000.00', currentAmount: '900.00', deadline: '2025-10-15T00:00:00.000Z', createdAt: '2025-02-10T09:00:00.000Z', updatedAt: '2025-05-20T09:00:00.000Z' },
  { id: 'goal-laptop', title: 'New laptop', targetAmount: '2000.00', currentAmount: '600.00', deadline: '2025-11-30T00:00:00.000Z', createdAt: '2025-03-02T09:00:00.000Z', updatedAt: '2025-05-20T09:00:00.000Z' }
];
