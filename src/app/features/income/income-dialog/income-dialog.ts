import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { FinanceStore } from '../../../core/finance-store.service';
import { Income, IncomeInput } from '../../../core/models';
import { parseDate, toISODate } from '../../../core/money';
import { DialogBase } from '../../../shared/dialog-base';

/** Add / edit income dialog (Add income.png, Edit income · Income 1–3.png). */
@Component({
  selector: 'app-income-dialog',
  standalone: true,
  imports: [ReactiveFormsModule, DialogModule, InputTextModule, DatePickerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './income-dialog.html'
})
export class IncomeDialog extends DialogBase {
  /** The record to edit, or null to add a new one. */
  readonly income = input<Income | null>(null);
  readonly saved = output<IncomeInput>();

  private readonly submitted = signal(false);
  private readonly store = inject(FinanceStore);
  protected readonly pickerMonth = signal(parseDate(this.store.today));

  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    amount: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^\d+(\.\d{1,2})?$/)] }),
    date: new FormControl<Date>(parseDate(this.store.today), { nonNullable: true, validators: [Validators.required] })
  });

  constructor() {
    super();
  }

  protected override onOpen() {
    const income = this.income();
    this.submitted.set(false);
    this.form.reset({
      name: income?.name ?? '',
      amount: income ? income.amount.toFixed(2) : '',
      date: income ? parseDate(income.date) : parseDate(this.store.defaultDate())
    });
    // The date picker opens on the month a new record will be dated in.
    this.pickerMonth.set(income ? parseDate(income.date) : parseDate(this.store.defaultDate()));
  }

  /** Field messages appear after a save attempt, so the form stays quiet while it is being filled in. */
  protected error(name: 'name' | 'amount' | 'date'): string | null {
    const control = this.form.controls[name];
    if (control.valid || !this.submitted()) return null;
    switch (name) {
      case 'name': return 'Enter an income source.';
      case 'amount': return 'Enter an amount greater than zero.';
      default: return 'Choose a date.';
    }
  }

  /** Hands the values to the page; the page closes the dialog once the API has saved them. */
  protected submit() {
    this.submitted.set(true);
    if (this.form.invalid) return;
    const value = this.form.getRawValue();
    this.saved.emit({ name: value.name.trim(), amount: Number(value.amount), date: toISODate(value.date) });
  }
}
