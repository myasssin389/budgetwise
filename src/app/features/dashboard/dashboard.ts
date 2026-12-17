import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { UpperCasePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ChartModule } from 'primeng/chart';
import { categoryMeta } from '../../core/categories';
import { AuthService } from '../../core/auth.service';
import { FinanceStore, TransactionView } from '../../core/finance-store.service';
import { addMonths, money, monthLabel, shortMonthLabel, signedMoney } from '../../core/money';
import { ThemeService } from '../../core/theme.service';
import { BAR_DATASET_STYLE, CHART_COLORS, barOptions, doughnutOptions, niceScale } from '../../shared/charts';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [UpperCasePipe, RouterLink, ChartModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard {
  protected readonly store = inject(FinanceStore);
  private readonly auth = inject(AuthService);
  private readonly theme = inject(ThemeService);

  protected readonly money = money;
  protected readonly signed = signedMoney;
  protected readonly summary = this.store.dashboard;
  protected readonly monthLabel = monthLabel;
  protected readonly monthName = computed(() => monthLabel(this.store.activeMonth()));
  protected readonly monthShort = computed(() => shortMonthLabel(this.store.activeMonth()));
  protected readonly firstName = computed(() => (this.auth.currentUser()?.name ?? 'there').split(/\s+/)[0]);

  /** Only categories with spending, so an empty month doesn't list a row of zeros. */
  protected readonly categories = computed(() => this.store.expenseStats().byCategory.filter(row => row.amount > 0));
  protected readonly goals = computed(() => this.store.goalRows().slice(0, 2));
  protected readonly transactions = this.store.recentTransactions;

  /** The six calendar months up to the selected one, with months that have no records at zero. */
  protected readonly cashFlow = computed(() => this.store.totalsFor(addMonths(this.store.activeMonth(), -5), this.store.activeMonth()));
  protected readonly cashFlowData = computed(() => ({
    labels: this.cashFlow().map(row => shortMonthLabel(row.month)),
    datasets: [
      { label: 'Income', data: this.cashFlow().map(row => row.income), backgroundColor: CHART_COLORS.income, ...BAR_DATASET_STYLE },
      { label: 'Expenses', data: this.cashFlow().map(row => row.expenses), backgroundColor: CHART_COLORS.expenses, ...BAR_DATASET_STYLE }
    ]
  }));
  protected readonly cashFlowOptions = computed(() =>
    barOptions(this.theme.darkMode(), niceScale(Math.max(0, ...this.cashFlow().flatMap(row => [row.income, row.expenses]))), { fontSize: 10 })
  );

  protected readonly categoryData = computed(() => ({
    labels: this.categories().map(row => row.category),
    datasets: [{
      data: this.categories().map(row => row.amount),
      backgroundColor: this.categories().map(row => categoryMeta(row.category).color),
      borderColor: this.theme.darkMode() ? '#173b36' : '#fff',
      borderWidth: 3,
      hoverOffset: 5
    }]
  }));
  protected readonly categoryOptions = doughnutOptions();

  protected categoryColor(category: string) {
    return categoryMeta(category).color;
  }

  protected transactionTone(transaction: TransactionView) {
    if (transaction.kind === 'income') return 'tone-teal';
    if (transaction.category === 'Transport') return 'transport';
    return `tone-${categoryMeta(transaction.category).tone}`;
  }

  setMonth(event: Event) {
    this.store.setMonth((event.target as HTMLSelectElement).value);
  }
}
