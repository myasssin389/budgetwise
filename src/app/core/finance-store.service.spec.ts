import { provideZonelessChangeDetection } from '@angular/core';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { apiMessage } from './api/api.error';
import { DEFAULT_EXPENSE_CATEGORIES } from './categories';
import { NOW, FinanceStore } from './finance-store.service';
import { CATEGORIES, GOALS, MOCK_TODAY } from './testing/mock-workspace';
import { API, flushRecords, flushWorkspace } from './testing/load-workspace';

describe('FinanceStore', () => {
  /** Injected on first use, so a nested describe can still pin "today" before the store exists. */
  const store = () => TestBed.inject(FinanceStore);
  let http: HttpTestingController;
  /** The app's "today" for the test about to run. */
  let today = MOCK_TODAY;

  /** The named mockup category, as the API sends it in an expense. */
  const category = (name: string) => CATEGORIES.find(item => item.name === name)!;
  const japanGoal = GOALS.find(goal => goal.id === 'goal-japan')!;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(), { provide: NOW, useFactory: () => today }]
    });
    today = MOCK_TODAY;
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const load = () => {
    store().ensureLoaded().subscribe();
    flushWorkspace(http);
    expect(store().status()).toBe('ready');
  };

  describe('the mockup figures, as the API serves them', () => {
    beforeEach(load);

    it('opens on the current month when it has records', () => {
      expect(store().activeMonth()).toBe('2025-05');
      expect(store().latestMonth()).toBe('2025-05');
      expect(store().defaultDate()).toBe(MOCK_TODAY);
    });

    it('turns the API records into app records', () => {
      expect(store().expenses()).toHaveSize(44);
      expect(store().expenses()[0]).toEqual({
        id: 'exp-may-2025-05-22-greenmarket', name: 'Greenmarket', amount: 86.4, date: '2025-05-22', categoryId: 'cat-food', category: 'Food & groceries',
        recurring: false, frequency: 'One-time'
      });
      expect(store().expenseCategories().map(row => row.name)).toEqual(DEFAULT_EXPENSE_CATEGORIES);
      expect(store().budgets()[0]).toEqual({
        id: 'bud-2024-12', month: '2024-12', totalLimit: 3410,
        limits: jasmine.arrayContaining([jasmine.objectContaining({ categoryId: 'cat-housing', category: 'Housing', limit: 1500 })])
      });
      expect(store().goals()[1]).toEqual({ id: 'goal-japan', title: 'Japan trip', target: 2000, saved: 900, targetDate: '2025-10-15', createdAt: '2025-02-10T09:00:00.000Z' });
    });

    it('sums May expenses to $3,240 with $1,460 recurring', () => {
      const stats = store().expenseStats();
      expect(stats.total).toBe(3240);
      expect(stats.recurring).toBe(1460);
      expect(stats.recurringCount).toBe(2);
      expect(stats.largest).toBe('Housing');
      expect(stats.largestShare).toBe('43.2%');
      expect(stats.byCategory.map(row => row.amount)).toEqual([1400, 650, 420, 410, 360]);
    });

    it('lists the newest expenses first, rent leading the bills on the 1st', () => {
      const rows = store().monthExpenses();
      expect(rows).toHaveSize(19);
      expect(rows.slice(0, 6).map(row => row.name)).toEqual(['Greenmarket', 'City Transit', 'Little Italy', 'Northside Pilates', 'Read & Co.', 'Apartment rent']);
    });

    it('derives the income card figures', () => {
      const stats = store().incomeStats();
      expect(stats.total).toBe(5800);
      expect(stats.previousTotal).toBe(5350);
      expect(stats.previousLabel).toBe('April');
      expect(stats.trendUp).toBeTrue();
      expect(stats.trend).toBe('8.4%');
      expect(stats.largestSource).toBe('Payroll deposit');
      expect(stats.largestShare).toBe('82.8%');
      // $4,300 + $4,800 + $4,550 + $5,100 + $5,350 + $5,800 over the six months with income.
      expect(stats.average).toBe(4983.33);
      expect(stats.averageMonths).toBe(6);
    });

    it('applies the budget status rules', () => {
      const rows = store().budgetRows();
      expect(rows.map(row => [row.category, row.used, row.status])).toEqual([
        ['Housing', 93, 'Near limit'],
        ['Food & groceries', 108, 'Over budget'],
        ['Transport', 84, 'On track'],
        ['Lifestyle', 91, 'Near limit'],
        ['Other', 100, 'At limit']
      ]);
      expect(rows.map(row => row.remaining)).toEqual([100, -50, 80, 40, 0]);
      const stats = store().budgetStats();
      expect(stats.total).toBe(3410);
      expect(stats.spent).toBe(3240);
      expect(stats.remaining).toBe(170);
      expect(stats.categories).toBe(5);
      expect(stats.used).toBe('95%');
      // Every category has a limit in May, so the budget dialog has nothing left to offer.
      expect(store().unbudgetedCategories()).toEqual([]);
    });

    it('tracks goal progress', () => {
      expect(store().goalRows().map(goal => [goal.title, goal.saved, goal.pct, goal.tone])).toEqual([
        ['Emergency fund', 3250, 65, 'teal'],
        ['Japan trip', 900, 45, 'blue'],
        ['New laptop', 600, 30, 'amber']
      ]);
      const stats = store().goalStats();
      expect(stats.totalSaved).toBe(4750);
      expect(stats.target).toBe(9000);
      expect(stats.goals).toBe(3);
      expect(stats.funded).toBe('53%');
      expect(stats.nextDeadline).toEqual({ title: 'Japan trip', date: '2025-10-15' });
    });

    it('builds the monthly series used by Reports', () => {
      const series = store().monthlySeries();
      expect(series.map(row => row.month)).toEqual(['2024-12', '2025-01', '2025-02', '2025-03', '2025-04', '2025-05']);
      expect(series.map(row => row.income)).toEqual([4300, 4800, 4550, 5100, 5350, 5800]);
      expect(series.map(row => row.expenses)).toEqual([2950, 3200, 2980, 3360, 3382, 3240]);
      expect(series.map(row => row.net)).toEqual([1350, 1600, 1570, 1740, 1968, 2560]);
      // With no contribution history from the API, savings are what is left after expenses.
      expect(series.map(row => row.savings)).toEqual([1350, 1600, 1570, 1740, 1968, 2560]);
      expect(store().totalsFor('2025-03', '2025-05').map(row => row.expenses)).toEqual([3360, 3382, 3240]);
    });

    it('derives the dashboard summary', () => {
      const dashboard = store().dashboard();
      expect(dashboard.income).toBe(5800);
      expect(dashboard.expenses).toBe(3240);
      expect(dashboard.balance).toBe(2560);
      // Savings are everything put aside across the goals.
      expect(dashboard.savings).toBe(4750);
      expect(dashboard.shareOfTarget).toBe('52.8%');
      expect(dashboard.incomeTrend).toEqual({ up: true, text: '8.4%' });
      // Spending fell from $3,382, so this arrow points down.
      expect(dashboard.expensesTrend).toEqual({ up: false, text: '4.2%' });
      expect(dashboard.balanceTrend).toEqual({ up: true, text: '$592' });
    });

    it('shows the four most recent transactions', () => {
      expect(store().recentTransactions().map(row => [row.name, row.amount])).toEqual([
        ['Payroll deposit', 4800],
        ['Greenmarket', -86.4],
        ['City Transit', -42],
        ['Studio North', 800]
      ]);
    });

    it('switches the active month', () => {
      store().setMonth('2025-04');
      expect(store().expenseStats().total).toBe(3382);
      expect(store().incomeStats()).toEqual(jasmine.objectContaining({ total: 5350, previousLabel: 'March', trendUp: true, trend: '4.9%' }));
      expect(store().dashboard()).toEqual(jasmine.objectContaining({ income: 5350, expenses: 3382, balance: 1968, balanceTrend: { up: true, text: '$228' } }));
      // The following month has no records, so new ones are dated on its last day.
      store().setMonth('2025-06');
      expect(store().defaultDate()).toBe('2025-06-30');
      expect(store().expenseStats()).toEqual(jasmine.objectContaining({ total: 0, largestShare: '0%' }));
      // Nothing came in, which against May is a fall of everything May brought.
      expect(store().incomeStats()).toEqual(jasmine.objectContaining({ total: 0, trendUp: false, trend: '100.0%', average: 4983.33 }));
      expect(store().budgetRows()).toEqual([]);
      expect(store().budgetStats().used).toBe('0%');
      expect(store().unbudgetedCategories().map(row => row.name)).toEqual(DEFAULT_EXPENSE_CATEGORIES);
      expect(store().dashboard().shareOfTarget).toBe('52.8%');
    });
  });

  describe('a new account', () => {
    it('gets the default categories created, since every expense needs one', () => {
      store().ensureLoaded().subscribe();
      http.expectOne(`${API}/categories`).flush([]);

      const requests = http.match({ method: 'POST', url: `${API}/categories` });
      expect(requests.map(request => request.request.body)).toEqual(DEFAULT_EXPENSE_CATEGORIES.map(name => ({ name, type: 'EXPENSE' })));
      requests.forEach((request, index) =>
        request.flush({ id: `cat-new-${index}`, name: request.request.body.name, type: 'EXPENSE' })
      );

      http.expectOne(`${API}/expenses`).flush([]);
      http.expectOne(`${API}/income`).flush([]);
      http.expectOne(`${API}/budgets`).flush([]);
      http.expectOne(`${API}/goals`).flush([]);

      expect(store().status()).toBe('ready');
      expect(store().expenseCategories().map(row => [row.id, row.name])).toEqual(DEFAULT_EXPENSE_CATEGORIES.map((name, index) => [`cat-new-${index}`, name]));
      expect(store().activeMonth()).toBe('2025-05');
      expect(store().monthlySeries()).toEqual([{ month: '2025-05', income: 0, expenses: 0, net: 0, savings: 0 }]);
    });

    it('is left alone once it has any expense category', () => {
      store().ensureLoaded().subscribe();
      http.expectOne(`${API}/categories`).flush([{ id: 'cat-rent', name: 'Rent', type: 'EXPENSE' }]);
      http.expectOne(`${API}/expenses`).flush([]);
      http.expectOne(`${API}/income`).flush([]);
      http.expectOne(`${API}/budgets`).flush([]);
      http.expectOne(`${API}/goals`).flush([]);
      expect(store().expenseCategories().map(row => row.name)).toEqual(['Rent']);
      expect(http.match({ method: 'POST', url: `${API}/categories` })).toEqual([]);
    });
  });

  describe('when today is past the records', () => {
    beforeEach(() => (today = '2025-08-10'));

    it('opens on the latest month with records and dates new records there', () => {
      load();
      expect(store().activeMonth()).toBe('2025-05');
      expect(store().latestMonth()).toBe('2025-05');
      expect(store().defaultDate()).toBe('2025-05-31');
      // The current month is always on the list, so there is somewhere to add records.
      expect(store().months()).toEqual(['2024-12', '2025-01', '2025-02', '2025-03', '2025-04', '2025-05', '2025-08']);

      store().setMonth('2025-08');
      expect(store().defaultDate()).toBe('2025-08-10');
      expect(store().expenseStats().total).toBe(0);
      expect(store().unbudgetedCategories().map(row => row.name)).toEqual(DEFAULT_EXPENSE_CATEGORIES);
      // A report period runs over the calendar and counts empty months as zero.
      expect(store().totalsFor('2025-04', '2025-08').map(row => [row.month, row.expenses])).toEqual([
        ['2025-04', 3382], ['2025-05', 3240], ['2025-06', 0], ['2025-07', 0], ['2025-08', 0]
      ]);
    });
  });

  describe('saving through the API', () => {
    beforeEach(load);

    it('adds an expense and slots it by date', () => {
      let created: unknown;
      store().addExpense({ name: 'Coffee', amount: 4.5, date: '2025-05-23', categoryId: 'cat-transport', recurring: false, frequency: 'One-time' }).subscribe(row => (created = row));

      const request = http.expectOne({ method: 'POST', url: `${API}/expenses` });
      expect(request.request.body).toEqual({ amount: 4.5, categoryId: 'cat-transport', date: '2025-05-23', description: 'Coffee', isRecurring: false, frequency: null });
      // Nothing shows up before the API confirms the record.
      expect(store().monthExpenses().map(row => row.name).slice(0, 2)).toEqual(['Greenmarket', 'City Transit']);
      request.flush({
        id: 'exp-coffee', amount: '4.50', categoryId: 'cat-transport', date: '2025-05-23T00:00:00.000Z', description: 'Coffee',
        isRecurring: false, frequency: null, category: category('Transport')
      });

      expect(created).toEqual(jasmine.objectContaining({ id: 'exp-coffee', name: 'Coffee', amount: 4.5, category: 'Transport' }));
      expect(store().monthExpenses().map(row => row.name).slice(0, 3)).toEqual(['Coffee', 'Greenmarket', 'City Transit']);
      expect(store().expenseStats().total).toBe(3244.5);
      expect(store().expenseStats().largestShare).toBe('43.1%');
      expect(store().expenseStats().byCategory.find(row => row.categoryId === 'cat-transport')?.amount).toBe(424.5);
    });

    it('edits and deletes an expense, sending the frequency only for recurring ones', () => {
      store().addExpense({ name: 'Coffee', amount: 4.5, date: '2025-05-23', categoryId: 'cat-transport', recurring: false, frequency: 'One-time' }).subscribe();
      http.expectOne({ method: 'POST', url: `${API}/expenses` }).flush({
        id: 'exp-coffee', amount: '4.50', categoryId: 'cat-transport', date: '2025-05-23T00:00:00.000Z', description: 'Coffee',
        isRecurring: false, frequency: null, category: category('Transport')
      });

      store().updateExpense('exp-coffee', { name: 'Coffee beans', amount: 12, date: '2025-05-23', categoryId: 'cat-food', recurring: true, frequency: 'Weekly' }).subscribe();
      const request = http.expectOne({ method: 'PUT', url: `${API}/expenses/exp-coffee` });
      expect(request.request.body).toEqual({ amount: 12, categoryId: 'cat-food', date: '2025-05-23', description: 'Coffee beans', isRecurring: true, frequency: 'WEEKLY' });
      request.flush({
        id: 'exp-coffee', amount: '12', categoryId: 'cat-food', date: '2025-05-23T00:00:00.000Z', description: 'Coffee beans',
        isRecurring: true, frequency: 'WEEKLY', category: category('Food & groceries')
      });
      const row = store().monthExpenses().find(row => row.id === 'exp-coffee');
      expect(row).toEqual(jasmine.objectContaining({ name: 'Coffee beans', amount: 12, category: 'Food & groceries', recurring: true, frequency: 'Weekly' }));

      // Switching the expense back to one-time drops the frequency.
      store().updateExpense('exp-coffee', { name: 'Coffee beans', amount: 12, date: '2025-05-23', categoryId: 'cat-food', recurring: false, frequency: 'Weekly' }).subscribe();
      const edit = http.expectOne({ method: 'PUT', url: `${API}/expenses/exp-coffee` });
      expect(edit.request.body).toEqual(jasmine.objectContaining({ isRecurring: false, frequency: null }));
      edit.flush({ ...edit.request.body, id: 'exp-coffee', date: '2025-05-23T00:00:00.000Z' });
      expect(store().monthExpenses().find(row => row.id === 'exp-coffee')).toEqual(jasmine.objectContaining({ recurring: false, frequency: 'One-time' }));

      store().removeExpense('exp-coffee').subscribe();
      http.expectOne({ method: 'DELETE', url: `${API}/expenses/exp-coffee` }).flush(null);
      expect(store().expenses()).toHaveSize(44);
      expect(store().expenseStats().total).toBe(3240);
    });

    it('adds and edits income', () => {
      store().addIncome({ name: 'Bonus', amount: 100, date: '2025-05-20' }).subscribe();
      const request = http.expectOne({ method: 'POST', url: `${API}/income` });
      expect(request.request.body).toEqual({ source: 'Bonus', amount: 100, date: '2025-05-20' });
      request.flush({ id: 'inc-bonus', source: 'Bonus', amount: '100', date: '2025-05-20T00:00:00.000Z', description: null });
      expect(store().monthIncomes().find(row => row.id === 'inc-bonus')).toEqual({ id: 'inc-bonus', name: 'Bonus', amount: 100, date: '2025-05-20' });
      expect(store().incomeStats()).toEqual(jasmine.objectContaining({ total: 5900, largestShare: '81.4%', average: 5000 }));

      store().updateIncome('inc-bonus', { name: 'Annual bonus', amount: 150, date: '2025-05-20' }).subscribe();
      const edit = http.expectOne({ method: 'PUT', url: `${API}/income/inc-bonus` });
      expect(edit.request.body).toEqual({ source: 'Annual bonus', amount: 150, date: '2025-05-20' });
      edit.flush({ id: 'inc-bonus', source: 'Annual bonus', amount: '150.00', date: '2025-05-20T00:00:00.000Z', description: null });
      expect(store().monthIncomes().find(row => row.id === 'inc-bonus')).toEqual(jasmine.objectContaining({ name: 'Annual bonus', amount: 150 }));
      expect(store().incomeStats().total).toBe(5950);
    });

    it('creates a month’s budget with its first category limit', () => {
      store().setCategoryLimit('cat-lifestyle', 450, '2025-06').subscribe();
      const request = http.expectOne({ method: 'POST', url: `${API}/budgets` });
      // The overall limit is the sum of the category limits.
      expect(request.request.body).toEqual({ month: '2025-06', totalLimit: 450, categories: [{ categoryId: 'cat-lifestyle', limit: 450 }] });
      // The write endpoints leave the category name out.
      request.flush({
        id: 'bud-2025-06', month: '2025-06-01T00:00:00.000Z', totalLimit: '450',
        categories: [{ id: 'bl-2025-06-0', budgetId: 'bud-2025-06', categoryId: 'cat-lifestyle', limit: '450' }]
      });
      expect(store().budgets()).toHaveSize(7);
      store().setMonth('2025-06');
      expect(store().budgetRows()).toEqual([jasmine.objectContaining({ category: 'Lifestyle', limit: 450, spent: 0, status: 'On track' })]);
      expect(store().unbudgetedCategories().map(row => row.name)).toEqual(['Housing', 'Food & groceries', 'Transport', 'Other']);
    });

    it('adds a category limit to a month that already has a budget', () => {
      store().setCategoryLimit('cat-lifestyle', 520, '2025-05').subscribe();
      const request = http.expectOne({ method: 'PUT', url: `${API}/budgets/bud-2025-05` });
      // The other limits go back as the API gave them: ids and limits, no names.
      expect(request.request.body).toEqual({
        totalLimit: 3480,
        categories: [
          { categoryId: 'cat-housing', limit: 1500 }, { categoryId: 'cat-food', limit: 600 }, { categoryId: 'cat-transport', limit: 500 },
          { categoryId: 'cat-other', limit: 360 }, { categoryId: 'cat-lifestyle', limit: 520 }
        ]
      });
      request.flush({
        id: 'bud-2025-05', month: '2025-05-01T00:00:00.000Z', totalLimit: '3480',
        categories: (request.request.body as { categories: { categoryId: string; limit: number }[] }).categories.map((limit, index) => ({ ...limit, id: `bl-2025-05-${index}`, budgetId: 'bud-2025-05' }))
      });
      const lifestyle = store().budgetRows().find(row => row.categoryId === 'cat-lifestyle');
      expect(lifestyle).toEqual(jasmine.objectContaining({ limit: 520, spent: 410, used: 79, status: 'On track', bar: 'green-progress', pill: 'pill-mint' }));
      expect(store().budgetRows()).toHaveSize(5);
      expect(store().budgetStats().total).toBe(3480);
      // Other months keep their limit.
      store().setMonth('2025-04');
      expect(store().budgetRows().find(row => row.categoryId === 'cat-lifestyle')?.limit).toBe(450);
    });

    it('adds a goal', () => {
      store().addGoal({ title: 'Wedding fund', target: 3000, saved: 250, targetDate: '2026-05-01' }).subscribe();
      const request = http.expectOne({ method: 'POST', url: `${API}/goals` });
      expect(request.request.body).toEqual({ title: 'Wedding fund', targetAmount: 3000, currentAmount: 250, deadline: '2026-05-01' });
      request.flush({
        id: 'goal-wedding', title: 'Wedding fund', targetAmount: '3000', currentAmount: '250', deadline: '2026-05-01T00:00:00.000Z',
        createdAt: '2025-05-24T09:00:00.000Z', updatedAt: '2025-05-24T09:00:00.000Z'
      });
      expect(store().goalRows().at(-1)).toEqual(jasmine.objectContaining({ id: 'goal-wedding', title: 'Wedding fund', saved: 250, pct: 8, targetDate: '2026-05-01' }));
      expect(store().goalStats()).toEqual(jasmine.objectContaining({ goals: 4, totalSaved: 5000 }));
      // The next deadline is still the Japan trip's.
      expect(store().goalStats().nextDeadline).toEqual({ title: 'Japan trip', date: '2025-10-15' });
    });

    it('adds a contribution to the goal’s saved amount', () => {
      store().addContribution('goal-japan', 750).subscribe();
      const request = http.expectOne({ method: 'PUT', url: `${API}/goals/goal-japan` });
      expect(request.request.body).toEqual({ currentAmount: 1650 });
      request.flush({ ...japanGoal, currentAmount: '1650.00' });
      expect(store().goalRows().find(row => row.id === 'goal-japan')).toEqual(jasmine.objectContaining({ saved: 1650, pct: 83 }));
      expect(store().goalStats().totalSaved).toBe(5500);
      expect(store().dashboard().savings).toBe(5500);
    });

    it('keeps the records as they were when the API refuses a change', () => {
      let failure: unknown;
      store().addContribution('goal-japan', 500).subscribe({ error: (error: unknown) => (failure = error) });
      http.expectOne({ method: 'PUT', url: `${API}/goals/goal-japan` }).flush({ error: 'currentAmount cannot exceed targetAmount' }, { status: 400, statusText: 'Bad Request' });
      expect(failure).toEqual(jasmine.objectContaining({ status: 400, reason: 'currentAmount cannot exceed targetAmount' }));
      expect(apiMessage(failure)).toBe('That’s more than this goal has left to save.');
      expect(store().goalRows().find(row => row.id === 'goal-japan')?.saved).toBe(900);
    });
  });

  describe('loading', () => {
    it('loads once per sign-in', () => {
      let first: boolean | undefined;
      let second: boolean | undefined;
      store().ensureLoaded().subscribe(value => (first = value));
      expect(store().status()).toBe('loading');
      // A second caller (another guard run) shares the load under way.
      store().ensureLoaded().subscribe(value => (second = value));
      flushWorkspace(http);
      expect([first, second]).toEqual([true, true]);
      store().ensureLoaded().subscribe(value => (first = value));
      expect(first).toBeTrue();
      expect(store().status()).toBe('ready');
    });

    it('shows the failure and starts over on retry', () => {
      let outcome: unknown = 'pending';
      store().ensureLoaded().subscribe({ next: () => (outcome = 'loaded'), error: (error: unknown) => (outcome = error) });
      http.expectOne(`${API}/categories`).flush(new ProgressEvent('error'), { status: 0, statusText: 'Network error' });
      expect(store().status()).toBe('error');
      // Guards still resolve, so the page can show the error and a retry.
      expect(outcome).toBe('loaded');
      expect(store().expenses()).toEqual([]);

      store().retry().subscribe();
      expect(store().status()).toBe('loading');
      flushWorkspace(http);
      expect(store().status()).toBe('ready');
      expect(store().expenses()).toHaveSize(44);
    });

    it('forgets everything on sign-out and discards a load that was under way', () => {
      store().ensureLoaded().subscribe();
      flushWorkspace(http);
      expect(store().expenses()).toHaveSize(44);

      store().setMonth('2025-02');
      store().reset();
      expect(store().status()).toBe('idle');
      expect(store().expenses()).toEqual([]);
      expect(store().categories()).toEqual([]);
      expect(store().activeMonth()).toBe('2025-05');

      // The old session's answer arrives late; it must not fill the store().
      store().ensureLoaded().subscribe();
      http.expectOne(`${API}/categories`).flush(CATEGORIES);
      store().reset();
      http.expectOne(`${API}/expenses`).flush([]);
      http.expectOne(`${API}/income`).flush([]);
      http.expectOne(`${API}/budgets`).flush([]);
      http.expectOne(`${API}/goals`).flush([]);
      expect(store().status()).toBe('idle');
      expect(store().categories()).toEqual([]);
    });

    it('stops showing "loading" when the load is abandoned, and loads again when asked', () => {
      const subscription = store().ensureLoaded().subscribe();
      expect(store().status()).toBe('loading');
      subscription.unsubscribe();
      expect(store().status()).toBe('idle');
      // The request that was out is cancelled with it.
      expect(http.match(`${API}/categories`).map(request => request.cancelled)).toEqual([true]);

      store().ensureLoaded().subscribe();
      expect(store().status()).toBe('loading');
      http.match(`${API}/categories`).at(-1)!.flush(CATEGORIES);
      flushRecords(http);
      expect(store().status()).toBe('ready');
    });
  });
});
