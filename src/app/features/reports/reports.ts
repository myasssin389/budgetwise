import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ChartModule } from 'primeng/chart';
import { SelectModule } from 'primeng/select';
import { FinanceStore } from '../../core/finance-store.service';
import { addMonths, money, monthLabel, monthOf, monthRangeLabel, monthsBetween, round2, shortMonthLabel, signedMoney, spanLabel } from '../../core/money';
import { ThemeService } from '../../core/theme.service';
import { BAR_DATASET_STYLE, CHART_COLORS, BarScale, barOptions, niceScale } from '../../shared/charts';
import { PageHeader } from '../../shared/page-header/page-header';
import { TableFooter } from '../../shared/table-footer/table-footer';

type ReportTab = 'cashflow' | 'variance' | 'savings';

interface ReportRange {
  label: string;
  from: string;
  to: string;
}

/** Narrower bars than the dashboard charts, as in the Reports mockups. */
const REPORT_BAR_STYLE = { borderRadius: 4, barPercentage: .9, categoryPercentage: .32 };

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [FormsModule, ChartModule, SelectModule, PageHeader, TableFooter],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reports.html',
  styleUrl: './reports.css'
})
export class Reports {
  private readonly store = inject(FinanceStore);
  private readonly messages = inject(MessageService);
  private readonly theme = inject(ThemeService);

  protected readonly money = money;
  protected readonly signedMoney = signedMoney;
  protected readonly PAGE_SIZE = 6;
  protected readonly tab = signal<ReportTab>('cashflow');
  /** Selected range per tab; the mockups open on six months, the current month, and six months. */
  private readonly rangeChoice = signal<Record<ReportTab, number>>({ cashflow: 0, variance: 2, savings: 0 });
  private readonly pageChoice = signal<Record<ReportTab, number>>({ cashflow: 1, variance: 1, savings: 1 });

  /** The month the report period ends on: the latest month with records until the user picks another. */
  private readonly endChoice = signal<string | null>(null);
  protected readonly endMonth = computed(() => this.endChoice() ?? this.store.latestMonth());
  protected readonly endOptions = computed(() => [...this.store.months()].reverse().map(month => ({ label: monthLabel(month), value: month })));

  /** Presets are the six, three and one months up to the ending month. */
  protected readonly ranges = computed<ReportRange[]>(() => {
    const last = this.endMonth();
    const six = addMonths(last, -5);
    const three = addMonths(last, -2);
    return [
      { label: spanLabel(six, last), from: six, to: last },
      { label: spanLabel(three, last), from: three, to: last },
      { label: `${monthRangeLabel(last)}, ${last.slice(0, 4)}`, from: last, to: last }
    ];
  });
  protected readonly rangeOptions = computed(() => this.ranges().map((range, index) => ({ label: range.label, value: index })));
  protected readonly rangeIndex = computed(() => this.rangeChoice()[this.tab()]);
  protected readonly range = computed(() => this.ranges()[this.rangeIndex()] ?? this.ranges()[0]);
  protected readonly page = computed(() => this.pageChoice()[this.tab()]);

  private readonly series = computed(() => this.store.totalsFor(this.range().from, this.range().to));

  protected readonly cashFlowRows = computed(() =>
    [...this.series()].reverse().map(row => ({ ...row, label: monthLabel(row.month) }))
  );
  protected readonly cashFlowData = computed(() => {
    const rows = this.series();
    return {
      labels: rows.map(row => shortMonthLabel(row.month)),
      datasets: [
        { label: 'Income', data: rows.map(row => row.income), backgroundColor: CHART_COLORS.income, ...BAR_DATASET_STYLE },
        { label: 'Expenses', data: rows.map(row => row.expenses), backgroundColor: CHART_COLORS.expenses, ...BAR_DATASET_STYLE }
      ]
    };
  });
  protected readonly cashFlowScale = computed<BarScale>(() =>
    niceScale(Math.max(0, ...this.series().flatMap(row => [row.income, row.expenses])))
  );
  protected readonly cashFlowOptions = computed(() => barOptions(this.theme.darkMode(), this.cashFlowScale(), { legend: true }));

  /** Limits and spending per category across the months of the range. */
  protected readonly varianceRows = computed(() => {
    const { from, to } = this.range();
    const months = new Set(monthsBetween(from, to));
    const rows = new Map<string, { category: string; limit: number; spent: number }>();
    this.store.budgets().filter(budget => months.has(budget.month)).forEach(budget => budget.limits.forEach(limit => {
      const row = rows.get(limit.categoryId) ?? { category: limit.category, limit: 0, spent: 0 };
      rows.set(limit.categoryId, { ...row, limit: round2(row.limit + limit.limit) });
    }));
    this.store.expenses().filter(expense => months.has(monthOf(expense.date)) && rows.has(expense.categoryId)).forEach(expense => {
      const row = rows.get(expense.categoryId)!;
      row.spent = round2(row.spent + expense.amount);
    });
    return [...rows.values()].map(row => ({ ...row, remaining: round2(row.limit - row.spent) }));
  });
  protected readonly varianceData = computed(() => ({
    labels: this.varianceRows().map(row => row.category),
    datasets: [
      { label: 'Budget', data: this.varianceRows().map(row => row.limit), backgroundColor: CHART_COLORS.expenses, ...REPORT_BAR_STYLE },
      { label: 'Actual', data: this.varianceRows().map(row => row.spent), backgroundColor: CHART_COLORS.income, ...REPORT_BAR_STYLE }
    ]
  }));
  protected readonly varianceScale = computed<BarScale>(() =>
    niceScale(Math.max(0, ...this.varianceRows().flatMap(row => [row.limit, row.spent])))
  );
  protected readonly varianceOptions = computed(() => barOptions(this.theme.darkMode(), this.varianceScale(), { legend: true }));

  protected readonly savingsRows = this.store.goalRows;
  protected readonly savingsData = computed(() => ({
    labels: this.series().map(row => shortMonthLabel(row.month)),
    datasets: [{ label: 'Monthly savings', data: this.series().map(row => row.savings), backgroundColor: CHART_COLORS.savings, ...REPORT_BAR_STYLE }]
  }));
  protected readonly savingsScale = computed<BarScale>(() => niceScale(Math.max(0, ...this.series().map(row => row.savings))));
  protected readonly savingsOptions = computed(() => barOptions(this.theme.darkMode(), this.savingsScale(), { legend: true }));

  protected setEnd(month: string) {
    this.endChoice.set(month);
    this.pageChoice.update(choices => ({ ...choices, [this.tab()]: 1 }));
  }

  protected setRange(index: number) {
    this.rangeChoice.update(choices => ({ ...choices, [this.tab()]: index }));
    this.pageChoice.update(choices => ({ ...choices, [this.tab()]: 1 }));
  }

  protected setPage(page: number) {
    this.pageChoice.update(choices => ({ ...choices, [this.tab()]: page }));
  }

  protected export() {
    this.messages.add({ severity: 'success', summary: 'Export requested', detail: 'Your report is ready to download in the live app.' });
  }
}
