import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { FinanceStore } from '../../core/finance-store.service';
import { Expense, ExpenseInput } from '../../core/models';
import { money, monthCompactLabel, monthRangeLabel, parseDate, signedMoney } from '../../core/money';
import { PageHeader } from '../../shared/page-header/page-header';
import { saveWithDialog } from '../../shared/dialog-save';
import { StatCard } from '../../shared/stat-card/stat-card';
import { TableFooter } from '../../shared/table-footer/table-footer';
import { DeleteExpenseDialog } from './delete-expense-dialog/delete-expense-dialog';
import { ExpenseDialog } from './expense-dialog/expense-dialog';

const ALL = 'all';

@Component({
  selector: 'app-expenses',
  standalone: true,
  imports: [DatePipe, FormsModule, InputTextModule, SelectModule, PageHeader, StatCard, TableFooter, ExpenseDialog, DeleteExpenseDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './expenses.html',
  styleUrl: './expenses.css'
})
export class Expenses {
  protected readonly store = inject(FinanceStore);
  private readonly messages = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly PAGE_SIZE = 6;
  protected readonly money = money;
  protected readonly signedMoney = signedMoney;
  protected readonly parseDate = parseDate;
  protected readonly monthCompact = monthCompactLabel;
  protected readonly stats = this.store.expenseStats;
  protected readonly monthOptions = computed(() => this.store.months().map(month => ({ label: monthRangeLabel(month), value: month })));
  protected readonly categoryOptions = computed(() => [
    { label: 'All categories', value: ALL },
    ...this.store.expenseCategories().map(category => ({ label: category.name, value: category.id }))
  ]);

  protected readonly search = signal('');
  protected readonly category = signal(ALL);
  protected readonly page = signal(1);

  protected readonly filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    const category = this.category();
    return this.store.monthExpenses().filter(expense =>
      (!term || expense.name.toLowerCase().includes(term)) && (category === ALL || expense.categoryId === category)
    );
  });
  protected readonly paged = computed(() => this.filtered().slice((this.page() - 1) * this.PAGE_SIZE, this.page() * this.PAGE_SIZE));
  /** Nothing recorded in this month and nothing being filtered: invite the first expense. */
  protected readonly untouched = computed(() => !this.store.monthExpenses().length && !this.search().trim() && this.category() === ALL);

  /** undefined = closed, null = add, otherwise the record being edited. */
  protected readonly editor = signal<Expense | null | undefined>(undefined);
  protected readonly deleting = signal<Expense | null>(null);
  protected readonly saving = signal(false);
  protected readonly saveError = signal('');

  constructor() {
    // Keep the page in range when filters or deletions shrink the list.
    effect(() => {
      const pages = Math.max(1, Math.ceil(this.filtered().length / this.PAGE_SIZE));
      if (this.page() > pages) this.page.set(pages);
    });
  }

  protected setSearch(value: string) {
    this.search.set(value);
    this.page.set(1);
  }

  protected setCategory(value: string) {
    this.category.set(value);
    this.page.set(1);
  }

  protected setMonth(value: string) {
    this.store.setMonth(value);
    this.page.set(1);
  }

  protected clearFilters() {
    this.search.set('');
    this.category.set(ALL);
    this.page.set(1);
  }

  protected save(input: ExpenseInput) {
    const current = this.editor();
    saveWithDialog(
      current ? this.store.updateExpense(current.id, input) : this.store.addExpense(input),
      { saving: this.saving, error: this.saveError },
      () => {
        this.messages.add({ severity: 'success', summary: current ? 'Expense updated.' : 'Expense added.' });
        this.editor.set(undefined);
      },
      this.destroyRef
    );
  }

  protected remove() {
    const expense = this.deleting();
    if (!expense) return;
    saveWithDialog(
      this.store.removeExpense(expense.id),
      { saving: this.saving, error: this.saveError },
      () => {
        this.messages.add({ severity: 'success', summary: 'Expense deleted.' });
        this.deleting.set(null);
      },
      this.destroyRef
    );
  }
}
