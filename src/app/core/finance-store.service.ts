import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import { Observable, catchError, finalize, forkJoin, map, of, shareReplay, switchMap, tap } from 'rxjs';
import { ApiClient } from './api/api.service';
import {
  BudgetDto, CategoryDto, ExpenseDto, GoalDto, IncomeDto,
  toBudget, toExpense, toExpenseInput, toGoal, toGoalInput, toIncome, toIncomeInput
} from './api/dto';
import { DEFAULT_EXPENSE_CATEGORIES, isExpenseCategory, sortCategories } from './categories';
import { Budget, BudgetRow, BudgetStatus, Category, Expense, ExpenseInput, GoalInput, GoalRecord, Income, IncomeInput, Tone } from './models';
import { addMonths, money, monthEnd, monthNameLabel, monthOf, monthsBetween, percent, round2, toISODate } from './money';

/** The app's "today" as an ISO date, from the real clock; a token so tests can pin it. */
export const NOW = new InjectionToken<string>('budgetwise.today', { providedIn: 'root', factory: () => toISODate(new Date()) });

const sum = (values: number[]) => values.reduce((total, value) => round2(total + value), 0);
const shortMonth = new Intl.DateTimeFormat('en-US', { month: 'short' });
/** Newest first; same-day records fall back to the larger amount so "Apartment rent" leads the bills on the 1st. */
const newestFirst = <T extends { date: string; amount: number; name: string }>(a: T, b: T) =>
  b.date.localeCompare(a.date) || b.amount - a.amount || a.name.localeCompare(b.name);

export interface TransactionView {
  id: string;
  name: string;
  detail: string;
  amount: number;
  date: string;
  kind: 'income' | 'expense';
  category: string;
}

export interface GoalView extends GoalRecord {
  /** Percentage of the target saved, rounded. */
  pct: number;
  tone: Tone;
  icon: string;
}

export interface MonthSeries {
  month: string;
  income: number;
  expenses: number;
  net: number;
  /** Income left after expenses; the API keeps no contribution history. */
  savings: number;
}

interface Workspace {
  categories: Category[];
  expenses: Expense[];
  incomes: Income[];
  budgets: Budget[];
  goals: GoalRecord[];
}

/** Icon and colour per goal, in the order the goals were created. The API stores neither. */
const GOAL_STYLES: { tone: Tone; icon: string }[] = [
  { tone: 'teal', icon: 'pi pi-bullseye' },
  { tone: 'blue', icon: 'pi pi-sparkles' },
  { tone: 'amber', icon: 'pi pi-box' }
];

/**
 * Source of truth for the workspace pages: the signed-in user's records, loaded from the API and
 * kept in signals. Every figure on screen derives from these signals, so a saved change shows up
 * everywhere at once.
 */
@Injectable({ providedIn: 'root' })
export class FinanceStore {
  private readonly api = inject(ApiClient);
  /** The app's "today" (yyyy-MM-dd). */
  readonly today = inject(NOW);

  private readonly _categories = signal<Category[]>([]);
  private readonly _expenses = signal<Expense[]>([]);
  private readonly _incomes = signal<Income[]>([]);
  private readonly _budgets = signal<Budget[]>([]);
  private readonly _goals = signal<GoalRecord[]>([]);

  /** 'ready' once the workspace is loaded, 'error' when that failed (retry() starts over). */
  readonly status = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  /** The month the workspace is looking at (yyyy-MM). */
  readonly activeMonth = signal<string>(monthOf(this.today));
  private inflight: Observable<true> | null = null;
  /** Bumped by reset(), so a load that was under way for a previous session is discarded. */
  private generation = 0;

  readonly categories = this._categories.asReadonly();
  readonly expenses = this._expenses.asReadonly();
  readonly incomes = this._incomes.asReadonly();
  readonly budgets = this._budgets.asReadonly();
  readonly goals = this._goals.asReadonly();

  /** Where a new record is dated: today in the current month, otherwise the last day of the month on screen. */
  readonly defaultDate = computed(() => {
    const month = this.activeMonth();
    return month === monthOf(this.today) ? this.today : monthEnd(month);
  });

  readonly expenseCategories = computed(() => sortCategories(this._categories().filter(isExpenseCategory)));
  private readonly categoryNames = computed(() => new Map(this._categories().map(category => [category.id, category.name])));
  private readonly nameOf = (id: string) => this.categoryNames().get(id) ?? '';

  /** Months with at least one record, plus the current one so there is always somewhere to add. */
  readonly months = computed(() => [...new Set([...this.dataMonths(), monthOf(this.today)])].sort());
  private readonly dataMonths = computed(() => [
    ...new Set([
      ...this._expenses().map(row => monthOf(row.date)),
      ...this._incomes().map(row => monthOf(row.date)),
      ...this._budgets().map(row => row.month)
    ])
  ].sort());
  /** The latest month that has records; the current month when there are none. */
  readonly latestMonth = computed(() => this.dataMonths().at(-1) ?? monthOf(this.today));

  readonly monthExpenses = computed(() =>
    this._expenses().filter(row => monthOf(row.date) === this.activeMonth()).sort(newestFirst));

  readonly monthIncomes = computed(() =>
    this._incomes().filter(row => monthOf(row.date) === this.activeMonth()).sort(newestFirst));

  readonly expenseStats = computed(() => {
    const rows = this.monthExpenses();
    const total = sum(rows.map(row => row.amount));
    const recurringRows = rows.filter(row => row.recurring);
    const byCategory = this.expenseCategories().map(category => ({
      category: category.name,
      categoryId: category.id,
      amount: sum(rows.filter(row => row.categoryId === category.id).map(row => row.amount))
    }));
    const largest = byCategory.reduce((top, row) => (row.amount > top.amount ? row : top), byCategory[0] ?? { category: '', categoryId: '', amount: 0 });
    return {
      total,
      recurring: sum(recurringRows.map(row => row.amount)),
      recurringCount: recurringRows.length,
      byCategory,
      largest: largest.category,
      largestShare: percent(largest.amount, total, 1)
    };
  });

  readonly incomeStats = computed(() => {
    const rows = this.monthIncomes();
    const total = sum(rows.map(row => row.amount));
    const previous = addMonths(this.activeMonth(), -1);
    const previousTotal = this.totalIn(previous);
    const bySource = new Map<string, number>();
    rows.forEach(row => bySource.set(row.name, round2((bySource.get(row.name) ?? 0) + row.amount)));
    const largest = [...bySource].reduce((top, [name, value]) => (value > top[1] ? [name, value] : top), ['', 0] as [string, number]);
    const tracked = this.monthlySeries().filter(row => row.month <= this.activeMonth() && row.income > 0).slice(-6);
    return {
      total,
      previousTotal,
      previousLabel: monthNameLabel(previous),
      trendUp: total >= previousTotal,
      trend: previousTotal ? percent(Math.abs(total - previousTotal), previousTotal, 1) : '\u2014',
      largestSource: largest[0],
      largestShare: percent(largest[1], total, 1),
      /** Monthly average over the months (up to six) that have income. */
      average: tracked.length ? round2(sum(tracked.map(row => row.income)) / tracked.length) : 0,
      averageMonths: tracked.length
    };
  });

  /** Expense categories of the active month that have no limit yet. */
  readonly unbudgetedCategories = computed(() => {
    const limited = new Set(this.limitsFor(this.activeMonth()).map(limit => limit.categoryId));
    return this.expenseCategories().filter(category => !limited.has(category.id));
  });

  readonly budgetRows = computed<BudgetRow[]>(() => {
    const spentByCategory = this.expenseStats().byCategory;
    const order = new Map(this.expenseCategories().map((category, index) => [category.id, index]));
    return [...this.limitsFor(this.activeMonth())]
      .sort((a, b) => (order.get(a.categoryId) ?? Infinity) - (order.get(b.categoryId) ?? Infinity))
      .map(limit => {
        const spent = spentByCategory.find(entry => entry.categoryId === limit.categoryId)?.amount ?? 0;
        const remaining = round2(limit.limit - spent);
        const used = limit.limit ? spent / limit.limit * 100 : 0;
        const status = this.budgetStatus(used);
        return {
          categoryId: limit.categoryId,
          category: limit.category,
          limit: limit.limit,
          spent,
          remaining,
          used: Math.round(used),
          status,
          bar: status === 'Over budget' ? 'red-progress' : status === 'On track' ? 'green-progress' : 'amber-progress',
          pill: status === 'Over budget' ? 'pill-red' : status === 'On track' ? 'pill-mint' : 'pill-amber'
        };
      });
  });

  readonly budgetStats = computed(() => {
    const rows = this.budgetRows();
    const total = sum(rows.map(row => row.limit));
    const spent = sum(rows.map(row => row.spent));
    return { total, spent, remaining: round2(total - spent), categories: rows.length, used: percent(spent, total) };
  });

  /** Oldest goal first, the order the mockups list them in. */
  readonly goalRows = computed<GoalView[]>(() =>
    [...this._goals()]
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((goal, index) => ({
        ...goal,
        pct: goal.target ? Math.round(goal.saved / goal.target * 100) : 0,
        ...GOAL_STYLES[index % GOAL_STYLES.length]
      }))
  );

  readonly goalStats = computed(() => {
    const goals = this._goals();
    const totalSaved = sum(goals.map(goal => goal.saved));
    const target = sum(goals.map(goal => goal.target));
    const next = goals.filter(goal => goal.targetDate).sort((a, b) => a.targetDate!.localeCompare(b.targetDate!))[0];
    return {
      totalSaved,
      target,
      goals: goals.length,
      funded: percent(totalSaved, target),
      nextDeadline: next?.targetDate ? { title: next.title, date: next.targetDate } : null
    };
  });

  private readonly seriesByMonth = computed(() => {
    const series = new Map<string, MonthSeries>();
    this.months().forEach(month => {
      const income = this.totalIn(month);
      const expenses = this.totalOut(month);
      const savings = round2(income - expenses);
      series.set(month, { month, income, expenses, net: savings, savings });
    });
    return series;
  });

  /** Every month with records plus the current one, ascending. */
  readonly monthlySeries = computed<MonthSeries[]>(() => [...this.seriesByMonth().values()]);

  /** Monthly totals for a range of months, e.g. a Reports period; months without records count as zero. */
  totalsFor(from: string, to: string): MonthSeries[] {
    const series = this.seriesByMonth();
    return monthsBetween(from, to).map(month => series.get(month) ?? { month, income: 0, expenses: 0, net: 0, savings: 0 });
  }

  /** The four most recent income and expense records overall. */
  readonly recentTransactions = computed<TransactionView[]>(() => {
    const rows: TransactionView[] = [
      ...this._expenses().map(row => ({ id: row.id, name: row.name, detail: `${row.category} \u00b7 ${this.shortDate(row.date)}`, amount: -row.amount, date: row.date, kind: 'expense' as const, category: row.category })),
      ...this._incomes().map(row => ({ id: row.id, name: row.name, detail: `Income \u00b7 ${this.shortDate(row.date)}`, amount: row.amount, date: row.date, kind: 'income' as const, category: '' }))
    ];
    return rows.sort(newestFirst).slice(0, 4);
  });

  readonly dashboard = computed(() => {
    const month = this.activeMonth();
    const previous = addMonths(month, -1);
    const income = this.totalIn(month);
    const expenses = this.totalOut(month);
    const previousIncome = this.totalIn(previous);
    const previousExpenses = this.totalOut(previous);
    const balance = round2(income - expenses);
    const previousBalance = round2(previousIncome - previousExpenses);
    const goals = this.goalStats();
    return {
      income,
      expenses,
      balance,
      /** Total saved across all goals. */
      savings: goals.totalSaved,
      shareOfTarget: percent(goals.totalSaved, goals.target, 1),
      incomeTrend: { up: income >= previousIncome, text: previousIncome ? percent(Math.abs(income - previousIncome), previousIncome, 1) : '\u2014' },
      expensesTrend: { up: expenses >= previousExpenses, text: previousExpenses ? percent(Math.abs(expenses - previousExpenses), previousExpenses, 1) : '\u2014' },
      balanceTrend: { up: balance >= previousBalance, text: money(Math.abs(balance - previousBalance), false) }
    };
  });

  /** Loads the workspace once per sign-in. Resolves to true even when loading fails, so navigation continues. */
  ensureLoaded(): Observable<true> {
    if (this.status() === 'ready') return of(true);
    this.status.set('loading');
    const generation = this.generation;
    this.inflight ??= this.fetchWorkspace().pipe(
      tap(data => {
        if (generation !== this.generation) return;
        this._categories.set(data.categories);
        this._expenses.set(data.expenses);
        this._incomes.set(data.incomes);
        this._budgets.set(data.budgets);
        this._goals.set(data.goals);
        this.activeMonth.set(this.openingMonth(data));
        this.status.set('ready');
      }),
      catchError(() => {
        if (generation === this.generation) this.status.set('error');
        return of(undefined);
      }),
      finalize(() => {
        this.inflight = null;
        // Abandoned before it finished (the navigation was dropped while the requests were out):
        // don't leave the workspace "loading" for good.
        if (generation === this.generation && this.status() === 'loading') this.status.set('idle');
      }),
      map(() => true as const),
      // One set of requests for everyone waiting on this load; a cold HTTP observable would send them again per subscriber.
      shareReplay({ bufferSize: 1, refCount: true })
    );
    return this.inflight;
  }

  /** Starts the load over after a failure. */
  retry(): Observable<true> {
    this.status.set('idle');
    return this.ensureLoaded();
  }

  /** Forgets everything, so the next sign-in starts clean. */
  reset() {
    this.generation++;
    this.inflight = null;
    this._categories.set([]);
    this._expenses.set([]);
    this._incomes.set([]);
    this._budgets.set([]);
    this._goals.set([]);
    this.activeMonth.set(monthOf(this.today));
    this.status.set('idle');
  }

  setMonth(month: string) {
    this.activeMonth.set(month);
  }

  addExpense(input: ExpenseInput): Observable<Expense> {
    return this.api.post<ExpenseDto>('/expenses', toExpenseInput(input)).pipe(
      map(toExpense),
      tap(record => this._expenses.update(rows => [...rows, record]))
    );
  }

  updateExpense(id: string, input: ExpenseInput): Observable<Expense> {
    return this.api.put<ExpenseDto>(`/expenses/${id}`, toExpenseInput(input)).pipe(
      map(toExpense),
      tap(record => this._expenses.update(rows => rows.map(row => (row.id === record.id ? record : row))))
    );
  }

  removeExpense(id: string): Observable<void> {
    return this.api.delete(`/expenses/${id}`).pipe(tap(() => this._expenses.update(rows => rows.filter(row => row.id !== id))));
  }

  addIncome(input: IncomeInput): Observable<Income> {
    return this.api.post<IncomeDto>('/income', toIncomeInput(input)).pipe(
      map(toIncome),
      tap(record => this._incomes.update(rows => [...rows, record]))
    );
  }

  updateIncome(id: string, input: IncomeInput): Observable<Income> {
    return this.api.put<IncomeDto>(`/income/${id}`, toIncomeInput(input)).pipe(
      map(toIncome),
      tap(record => this._incomes.update(rows => rows.map(row => (row.id === record.id ? record : row))))
    );
  }

  /**
   * Sets the monthly limit for one category. The API keeps a single budget per month, so an existing
   * budget gains the limit and its overall limit stays the sum of the category limits.
   */
  setCategoryLimit(categoryId: string, limit: number, month: string): Observable<Budget> {
    const existing = this._budgets().find(row => row.month === month);
    // Only ids and limits go to the API; the names on file are for display.
    const categories = [
      ...(existing?.limits ?? []).filter(row => row.categoryId !== categoryId).map(({ categoryId, limit }) => ({ categoryId, limit })),
      { categoryId, limit }
    ];
    const body = { month, totalLimit: sum(categories.map(row => row.limit)), categories };
    const request = existing
      ? this.api.put<BudgetDto>(`/budgets/${existing.id}`, { totalLimit: body.totalLimit, categories })
      : this.api.post<BudgetDto>('/budgets', body);
    return request.pipe(
      map(dto => toBudget(dto, this.nameOf)),
      tap(budget => this._budgets.update(rows => [...rows.filter(row => row.id !== budget.id), budget]))
    );
  }

  addGoal(input: GoalInput): Observable<GoalRecord> {
    return this.api.post<GoalDto>('/goals', toGoalInput(input)).pipe(
      map(toGoal),
      tap(record => this._goals.update(rows => [...rows, record]))
    );
  }

  /** Adds to a goal's saved amount. The API refuses an amount that passes the target. */
  addContribution(goalId: string, amount: number): Observable<GoalRecord> {
    const goal = this._goals().find(row => row.id === goalId);
    return this.api.put<GoalDto>(`/goals/${goalId}`, { currentAmount: round2((goal?.saved ?? 0) + amount) }).pipe(
      map(toGoal),
      tap(record => this._goals.update(rows => rows.map(row => (row.id === record.id ? record : row))))
    );
  }

  private fetchWorkspace(): Observable<Workspace> {
    return this.api.get<CategoryDto[]>('/categories').pipe(
      // An account with no expense categories gets the defaults, since every expense needs one.
      switchMap(categories => (categories.some(isExpenseCategory) ? of(categories) : this.createDefaultCategories().pipe(map(created => [...categories, ...created])))),
      switchMap(categories => forkJoin({
        expenses: this.api.get<ExpenseDto[]>('/expenses'),
        incomes: this.api.get<IncomeDto[]>('/income'),
        budgets: this.api.get<BudgetDto[]>('/budgets'),
        goals: this.api.get<GoalDto[]>('/goals')
      }).pipe(map(data => ({
        categories,
        expenses: data.expenses.map(toExpense),
        incomes: data.incomes.map(toIncome),
        budgets: data.budgets.map(dto => toBudget(dto, this.nameOf)),
        goals: data.goals.map(toGoal)
      }))))
    );
  }

  private createDefaultCategories() {
    return forkJoin(DEFAULT_EXPENSE_CATEGORIES.map(name => this.api.post<CategoryDto>('/categories', { name, type: 'EXPENSE' })));
  }

  /** Opens on the current month when it has records, otherwise on the latest month that does. */
  private openingMonth(data: Workspace): string {
    const current = monthOf(this.today);
    const months = new Set([
      ...data.expenses.map(row => monthOf(row.date)),
      ...data.incomes.map(row => monthOf(row.date)),
      ...data.budgets.map(row => row.month)
    ]);
    return months.has(current) ? current : [...months].sort().at(-1) ?? current;
  }

  private limitsFor(month: string) {
    return this._budgets().find(row => row.month === month)?.limits ?? [];
  }

  private totalIn(month: string) {
    return sum(this._incomes().filter(row => monthOf(row.date) === month).map(row => row.amount));
  }

  private totalOut(month: string) {
    return sum(this._expenses().filter(row => monthOf(row.date) === month).map(row => row.amount));
  }

  private budgetStatus(used: number): BudgetStatus {
    if (used >= 105) return 'Over budget';
    if (used >= 100) return 'At limit';
    if (used >= 90) return 'Near limit';
    return 'On track';
  }

  private shortDate(iso: string) {
    const [, month, day] = iso.split('-').map(Number);
    return `${shortMonth.format(new Date(2000, month - 1, 1))} ${day}`;
  }
}
