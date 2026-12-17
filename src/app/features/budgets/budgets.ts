import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { SelectModule } from 'primeng/select';
import { categoryMeta } from '../../core/categories';
import { FinanceStore } from '../../core/finance-store.service';
import { BudgetStatus } from '../../core/models';
import { money, monthLabel, shortMonthLabel } from '../../core/money';
import { saveWithDialog } from '../../shared/dialog-save';
import { PageHeader } from '../../shared/page-header/page-header';
import { StatCard } from '../../shared/stat-card/stat-card';
import { BudgetDialog } from './budget-dialog/budget-dialog';

@Component({
  selector: 'app-budgets',
  standalone: true,
  imports: [FormsModule, SelectModule, PageHeader, StatCard, BudgetDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './budgets.html',
  styleUrl: './budgets.css'
})
export class Budgets {
  protected readonly store = inject(FinanceStore);
  private readonly messages = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly money = money;
  protected readonly monthShort = computed(() => shortMonthLabel(this.store.activeMonth()));
  protected readonly meta = categoryMeta;
  protected readonly stats = this.store.budgetStats;
  protected readonly rows = this.store.budgetRows;
  protected readonly unbudgeted = this.store.unbudgetedCategories;
  protected readonly month = computed(() => ({
    index: this.store.months().indexOf(this.store.activeMonth()),
    options: this.store.months().map(key => ({ label: monthLabel(key), value: key }))
  }));
  protected readonly creating = signal(false);
  protected readonly saving = signal(false);
  protected readonly saveError = signal('');

  protected shiftMonth(delta: number) {
    const target = this.store.months()[this.month().index + delta];
    if (target) this.store.setMonth(target);
  }

  protected usedTone(status: BudgetStatus) {
    if (status === 'Over budget') return 'text-red';
    return status === 'On track' ? 'text-good' : 'text-amber';
  }

  protected create(input: { categoryId: string; limit: number }) {
    saveWithDialog(
      this.store.setCategoryLimit(input.categoryId, input.limit, this.store.activeMonth()),
      { saving: this.saving, error: this.saveError },
      () => {
        this.messages.add({ severity: 'success', summary: 'Budget created.' });
        this.creating.set(false);
      },
      this.destroyRef
    );
  }
}
