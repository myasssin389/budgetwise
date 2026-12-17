import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { FinanceStore } from '../../../core/finance-store.service';
import { Expense, ExpenseInput, FREQUENCIES, Frequency } from '../../../core/models';
import { parseDate, toISODate } from '../../../core/money';
import { DialogBase } from '../../../shared/dialog-base';

/** Add / edit expense dialog (Add expense.png, Edit expense · Expense 1–6.png). */
@Component({
  selector: 'app-expense-dialog',
  standalone: true,
  imports: [ReactiveFormsModule, DialogModule, InputTextModule, SelectModule, DatePickerModule, ToggleSwitchModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './expense-dialog.html'
})
export class ExpenseDialog extends DialogBase {
  /** The record to edit, or null to add a new one. */
  readonly expense = input<Expense | null>(null);
  readonly saved = output<ExpenseInput>();

  private readonly submitted = signal(false);
  private readonly store = inject(FinanceStore);
  protected readonly frequencies = FREQUENCIES;
  /** The user's expense categories, as id-valued options. */
  protected readonly categories = computed(() => this.store.expenseCategories().map(category => ({ label: category.name, value: category.id })));

  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    amount: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^\d+(\.\d{1,2})?$/)] }),
    date: new FormControl<Date>(parseDate(this.store.today), { nonNullable: true, validators: [Validators.required] }),
    category: new FormControl<string | null>(null, { validators: [Validators.required] }),
    recurring: new FormControl(false, { nonNullable: true }),
    frequency: new FormControl<Frequency>('Monthly', { nonNullable: true })
  });

  protected readonly pickerMonth = signal(parseDate(this.store.today));
  protected readonly recurring = toSignal(this.form.controls.recurring.valueChanges, { initialValue: false });

  constructor() {
    super();
  }

  protected override onOpen() {
    const expense = this.expense();
    this.submitted.set(false);
    this.form.reset({
      name: expense?.name ?? '',
      amount: expense ? expense.amount.toFixed(2) : '',
      date: expense ? parseDate(expense.date) : parseDate(this.store.defaultDate()),
      category: expense?.categoryId ?? null,
      recurring: expense?.recurring ?? false,
      frequency: expense?.recurring ? expense.frequency : 'Monthly'
    });
    // The date picker opens on the month a new record will be dated in.
    this.pickerMonth.set(expense ? parseDate(expense.date) : parseDate(this.store.defaultDate()));
  }

  /** Field messages appear after a save attempt, so the form stays quiet while it is being filled in. */
  protected error(name: 'name' | 'amount' | 'date' | 'category'): string | null {
    const control = this.form.controls[name];
    if (control.valid || !this.submitted()) return null;
    switch (name) {
      case 'name': return 'Enter an expense name.';
      case 'amount': return 'Enter an amount greater than zero.';
      case 'date': return 'Choose a date.';
      default: return 'Choose a category.';
    }
  }

  /** Hands the values to the page; the page closes the dialog once the API has saved them. */
  protected submit() {
    this.submitted.set(true);
    if (this.form.invalid) return;
    const value = this.form.getRawValue();
    this.saved.emit({
      name: value.name.trim(),
      amount: Number(value.amount),
      date: toISODate(value.date),
      categoryId: value.category as string,
      recurring: value.recurring,
      frequency: value.recurring ? value.frequency : 'One-time'
    });
  }
}
