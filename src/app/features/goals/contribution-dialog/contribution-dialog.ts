import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { GoalRecord } from '../../../core/models';
import { money } from '../../../core/money';
import { DialogBase } from '../../../shared/dialog-base';

/** Add contribution dialog (Add contribution · Contribution 1–3.png). */
@Component({
  selector: 'app-contribution-dialog',
  standalone: true,
  imports: [ReactiveFormsModule, DialogModule, InputTextModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p-dialog [(visible)]="show" (visibleChange)="onVisibleChange($event)" [modal]="true" [draggable]="false" [resizable]="false" [closeOnEscape]="!saving()" [closable]="!saving()" styleClass="app-dialog" maskStyleClass="app-dialog-mask" [breakpoints]="{ '640px': '100vw' }">
      <ng-template #header>
        <div>
          <h2 class="dialog-title">Add contribution</h2>
          <p class="dialog-subtitle">Put money toward {{ goal()?.title }}.</p>
        </div>
      </ng-template>

      <form class="form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="goal-banner">
          <b>{{ goal()?.title }}</b>
          <span>{{ banner() }}</span>
        </div>
        <div class="field">
          <label for="contribution-amount">Contribution (USD)</label>
          <div class="affix-field">
            <span class="prefix">$</span>
            <input pInputText id="contribution-amount" formControlName="amount" placeholder="0.00" inputmode="decimal" autocomplete="off" />
          </div>
          @if (amountError(); as message) {
            <span class="field-error">{{ message }}</span>
          }
        </div>

        @if (serverError()) {
          <div class="alert alert-error" role="alert"><i class="pi pi-exclamation-triangle"></i><span>{{ serverError() }}</span></div>
        }
      </form>

      <ng-template #footer>
        <button type="button" class="btn btn-outline btn-sm" (click)="close()" [disabled]="saving()">Cancel</button>
        <button type="button" class="btn btn-primary btn-sm" (click)="submit()" [disabled]="saving()">Add contribution</button>
      </ng-template>
    </p-dialog>
  `
})
export class ContributionDialog extends DialogBase {
  readonly goal = input<GoalRecord | null>(null);
  readonly added = output<{ amount: number }>();

  private readonly submitted = signal(false);

  protected readonly banner = computed(() => {
    const goal = this.goal();
    return goal ? `${money(goal.saved)} of ${money(goal.target)} saved` : '';
  });

  protected readonly form = new FormGroup({
    amount: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^\d+(\.\d{1,2})?$/)] })
  });

  protected override onOpen() {
    this.submitted.set(false);
    this.form.reset({ amount: '' });
  }

  /** The message appears after a save attempt, so the form stays quiet while it is being filled in. */
  protected amountError(): string | null {
    const control = this.form.controls.amount;
    if (!this.submitted() || (control.valid && Number(control.value) > 0)) return null;
    return Number(control.value) > 0 ? 'Enter a valid amount.' : 'Enter an amount greater than zero.';
  }

  protected submit() {
    this.submitted.set(true);
    const value = this.form.getRawValue();
    if (this.form.invalid || Number(value.amount) <= 0) return;
    this.added.emit({ amount: Number(value.amount) });
  }
}
