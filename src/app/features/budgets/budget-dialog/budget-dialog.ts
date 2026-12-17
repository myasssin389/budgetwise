import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { FinanceStore } from '../../../core/finance-store.service';
import { Category } from '../../../core/models';
import { monthLabel } from '../../../core/money';
import { DialogBase } from '../../../shared/dialog-base';

/** Create budget dialog (Create budget.png). */
@Component({
  selector: 'app-budget-dialog',
  standalone: true,
  imports: [ReactiveFormsModule, DialogModule, InputTextModule, SelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p-dialog [(visible)]="show" (visibleChange)="onVisibleChange($event)" [modal]="true" [draggable]="false" [resizable]="false" [closeOnEscape]="!saving()" [closable]="!saving()" styleClass="app-dialog" maskStyleClass="app-dialog-mask" [breakpoints]="{ '640px': '100vw' }">
      <ng-template #header>
        <div>
          <h2 class="dialog-title">Create budget</h2>
          <p class="dialog-subtitle">Set a spending limit for a category in {{ month() }}.</p>
        </div>
      </ng-template>

      <form class="form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        @if (options().length) {
          <div class="field">
            <label for="budget-category">Category</label>
            <p-select inputId="budget-category" formControlName="category" [options]="options()" optionLabel="label" optionValue="value" placeholder="Choose a category" appendTo="body" panelStyleClass="select-overlay" />
            @if (error('category'); as message) {
              <span class="field-error">{{ message }}</span>
            }
          </div>
          <div class="field">
            <label for="budget-limit">Monthly limit (USD)</label>
            <div class="affix-field">
              <span class="prefix">$</span>
              <input pInputText id="budget-limit" formControlName="limit" placeholder="0.00" inputmode="decimal" autocomplete="off" />
            </div>
            @if (error('limit'); as message) {
              <span class="field-error">{{ message }}</span>
            }
          </div>
        } @else {
          <div class="alert alert-info"><i class="pi pi-info-circle"></i><span>Every category already has a limit for {{ month() }}.</span></div>
        }

        @if (serverError()) {
          <div class="alert alert-error" role="alert"><i class="pi pi-exclamation-triangle"></i><span>{{ serverError() }}</span></div>
        }
      </form>

      <ng-template #footer>
        <button type="button" class="btn btn-outline btn-sm" (click)="close()" [disabled]="saving()">Cancel</button>
        <button type="button" class="btn btn-primary btn-sm" (click)="submit()" [disabled]="saving() || !options().length">Create budget</button>
      </ng-template>
    </p-dialog>
  `
})
export class BudgetDialog extends DialogBase {
  /** Expense categories that have no limit in the active month. */
  readonly categories = input<Category[]>([]);
  readonly created = output<{ categoryId: string; limit: number }>();

  private readonly submitted = signal(false);
  private readonly store = inject(FinanceStore);
  protected readonly month = computed(() => monthLabel(this.store.activeMonth()));
  protected readonly options = computed(() => this.categories().map(category => ({ label: category.name, value: category.id })));

  protected readonly form = new FormGroup({
    category: new FormControl<string | null>(null, { validators: [Validators.required] }),
    limit: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^\d+(\.\d{1,2})?$/)] })
  });

  protected override onOpen() {
    this.submitted.set(false);
    this.form.reset({ category: null, limit: '' });
  }

  /** Field messages appear after a save attempt, so the form stays quiet while it is being filled in. */
  protected error(name: 'category' | 'limit'): string | null {
    const control = this.form.controls[name];
    if (!this.submitted() || (control.valid && !(name === 'limit' && Number(control.value) <= 0))) return null;
    return name === 'category' ? 'Choose a category.' : Number(control.value) > 0 ? 'Enter a valid amount.' : 'Enter a limit greater than zero.';
  }

  /** Hands the values to the page; the page closes the dialog once the API has saved them. */
  protected submit() {
    this.submitted.set(true);
    const value = this.form.getRawValue();
    if (this.form.invalid || Number(value.limit) <= 0) return;
    this.created.emit({ categoryId: value.category as string, limit: Number(value.limit) });
  }
}
