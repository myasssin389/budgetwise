import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { FinanceStore } from '../../core/finance-store.service';
import { Income as IncomeRecord, IncomeInput } from '../../core/models';
import { money, monthRangeLabel, parseDate, signedMoney } from '../../core/money';
import { saveWithDialog } from '../../shared/dialog-save';
import { PageHeader } from '../../shared/page-header/page-header';
import { StatCard } from '../../shared/stat-card/stat-card';
import { TableFooter } from '../../shared/table-footer/table-footer';
import { IncomeDialog } from './income-dialog/income-dialog';

@Component({
  selector: 'app-income',
  standalone: true,
  imports: [DatePipe, FormsModule, InputTextModule, SelectModule, PageHeader, StatCard, TableFooter, IncomeDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './income.html',
  styleUrl: './income.css'
})
export class Income {
  protected readonly store = inject(FinanceStore);
  private readonly messages = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly PAGE_SIZE = 6;
  protected readonly money = money;
  protected readonly signedMoney = signedMoney;
  protected readonly parseDate = parseDate;
  protected readonly stats = this.store.incomeStats;
  protected readonly monthOptions = computed(() => this.store.months().map(month => ({ label: monthRangeLabel(month), value: month })));
  protected readonly averageHint = computed(() => {
    const months = this.stats().averageMonths;
    return months ? `Over ${months} ${months === 1 ? 'month' : 'months'} with income` : 'No months with income yet';
  });

  protected readonly search = signal('');
  protected readonly page = signal(1);
  protected readonly filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    return this.store.monthIncomes().filter(income => !term || income.name.toLowerCase().includes(term));
  });
  protected readonly paged = computed(() => this.filtered().slice((this.page() - 1) * this.PAGE_SIZE, this.page() * this.PAGE_SIZE));
  /** Nothing recorded in this month and nothing being searched: invite the first income. */
  protected readonly untouched = computed(() => !this.store.monthIncomes().length && !this.search().trim());

  /** undefined = closed, null = add, otherwise the record being edited. */
  protected readonly editor = signal<IncomeRecord | null | undefined>(undefined);
  protected readonly saving = signal(false);
  protected readonly saveError = signal('');

  constructor() {
    // Keep the page in range when filters shrink the list.
    effect(() => {
      const pages = Math.max(1, Math.ceil(this.filtered().length / this.PAGE_SIZE));
      if (this.page() > pages) this.page.set(pages);
    });
  }

  protected setSearch(value: string) {
    this.search.set(value);
    this.page.set(1);
  }

  protected setMonth(value: string) {
    this.store.setMonth(value);
    this.page.set(1);
  }

  protected clearFilters() {
    this.search.set('');
    this.page.set(1);
  }

  protected save(input: IncomeInput) {
    const current = this.editor();
    saveWithDialog(
      current ? this.store.updateIncome(current.id, input) : this.store.addIncome(input),
      { saving: this.saving, error: this.saveError },
      () => {
        this.messages.add({ severity: 'success', summary: current ? 'Income updated.' : 'Income added.' });
        this.editor.set(undefined);
      },
      this.destroyRef
    );
  }
}
