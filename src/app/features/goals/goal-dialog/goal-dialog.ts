import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { FinanceStore } from '../../../core/finance-store.service';
import { GoalInput } from '../../../core/models';
import { parseDate, toISODate } from '../../../core/money';
import { DialogBase } from '../../../shared/dialog-base';

/** Add goal dialog (Add goal.png). */
@Component({
  selector: 'app-goal-dialog',
  standalone: true,
  imports: [ReactiveFormsModule, DialogModule, InputTextModule, DatePickerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p-dialog [(visible)]="show" (visibleChange)="onVisibleChange($event)" [modal]="true" [draggable]="false" [resizable]="false" [closeOnEscape]="!saving()" [closable]="!saving()" styleClass="app-dialog" maskStyleClass="app-dialog-mask" [breakpoints]="{ '640px': '100vw' }">
      <ng-template #header>
        <div>
          <h2 class="dialog-title">Add goal</h2>
          <p class="dialog-subtitle">Give your savings a target and a deadline.</p>
        </div>
      </ng-template>

      <form class="form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="field">
          <label for="goal-title">Goal title</label>
          <input pInputText id="goal-title" formControlName="title" placeholder="e.g. Emergency fund" autocomplete="off" />
          @if (error('title'); as message) {
            <span class="field-error">{{ message }}</span>
          }
        </div>
        <div class="field-row">
          <div class="field">
            <label for="goal-target">Target amount (USD)</label>
            <div class="affix-field">
              <span class="prefix">$</span>
              <input pInputText id="goal-target" formControlName="target" placeholder="0.00" inputmode="decimal" autocomplete="off" />
            </div>
            @if (error('target'); as message) {
              <span class="field-error">{{ message }}</span>
            }
          </div>
          <div class="field">
            <label for="goal-saved">Already saved (USD)</label>
            <div class="affix-field">
              <span class="prefix">$</span>
              <input pInputText id="goal-saved" formControlName="saved" placeholder="0.00" inputmode="decimal" autocomplete="off" />
            </div>
            @if (error('saved'); as message) {
              <span class="field-error">{{ message }}</span>
            }
          </div>
        </div>
        <div class="field">
          <label for="goal-date">Target date</label>
          <p-datepicker inputId="goal-date" formControlName="date" [showIcon]="true" dateFormat="M d, yy" placeholder="Choose a date" [readonlyInput]="true" [defaultDate]="pickerMonth" appendTo="body" panelStyleClass="datepicker-overlay" />
          @if (error('date'); as message) {
            <span class="field-error">{{ message }}</span>
          }
        </div>

        @if (serverError()) {
          <div class="alert alert-error" role="alert"><i class="pi pi-exclamation-triangle"></i><span>{{ serverError() }}</span></div>
        }
      </form>

      <ng-template #footer>
        <button type="button" class="btn btn-outline btn-sm" (click)="close()" [disabled]="saving()">Cancel</button>
        <button type="button" class="btn btn-primary btn-sm" (click)="submit()" [disabled]="saving()">Create goal</button>
      </ng-template>
    </p-dialog>
  `
})
export class GoalDialog extends DialogBase {
  readonly created = output<GoalInput>();

  private readonly submitted = signal(false);
  private readonly store = inject(FinanceStore);
  /** The picker opens on the app's "today" rather than on whatever month it last showed. */
  protected readonly pickerMonth = parseDate(this.store.defaultDate());

  protected readonly form = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    target: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^\d+(\.\d{1,2})?$/)] }),
    saved: new FormControl('', { nonNullable: true, validators: [Validators.pattern(/^(\d+(\.\d{1,2})?)?$/)] }),
    date: new FormControl<Date | null>(null, { validators: [Validators.required] })
  });

  protected override onOpen() {
    this.submitted.set(false);
    this.form.reset({ title: '', target: '', saved: '', date: null });
  }

  /** Field messages appear after a save attempt, so the form stays quiet while it is being filled in. */
  protected error(name: 'title' | 'target' | 'saved' | 'date'): string | null {
    const control = this.form.controls[name];
    if (!this.submitted() || (control.valid && !(name === 'target' && Number(control.value) <= 0))) return null;
    if (name === 'title') return 'Enter a goal title.';
    if (name === 'target') return Number(control.value) > 0 ? 'Enter a valid amount.' : 'Enter a target greater than zero.';
    if (name === 'saved') return 'Enter a valid amount.';
    return 'Choose a target date.';
  }

  protected submit() {
    this.submitted.set(true);
    const value = this.form.getRawValue();
    if (this.form.invalid || Number(value.target) <= 0) return;
    this.created.emit({
      title: value.title.trim(),
      target: Number(value.target),
      saved: Number(value.saved || 0),
      targetDate: toISODate(value.date as Date)
    });
  }
}
