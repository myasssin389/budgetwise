import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DialogModule } from 'primeng/dialog';
import { Expense } from '../../../core/models';
import { money } from '../../../core/money';
import { DialogBase } from '../../../shared/dialog-base';

/** Delete confirmation (Delete expense · Delete 1–6.png). The page deletes once the dialog is confirmed. */
@Component({
  selector: 'app-delete-expense-dialog',
  standalone: true,
  imports: [DialogModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p-dialog [(visible)]="show" (visibleChange)="onVisibleChange($event)" [modal]="true" [draggable]="false" [resizable]="false" [closeOnEscape]="!saving()" [closable]="!saving()" styleClass="app-dialog" maskStyleClass="app-dialog-mask" [breakpoints]="{ '640px': '100vw' }">
      <ng-template #header>
        <div>
          <h2 class="dialog-title">Delete expense?</h2>
          <p class="dialog-subtitle">This permanently removes the expense from your records.</p>
        </div>
      </ng-template>

      <div class="form">
        <div class="alert alert-error">
          <i class="pi pi-exclamation-triangle"></i>
          <span>{{ expense()?.name }} · {{ money(expense()?.amount ?? 0) }}</span>
        </div>
        @if (serverError()) {
          <div class="alert alert-error" role="alert"><i class="pi pi-exclamation-triangle"></i><span>{{ serverError() }}</span></div>
        }
      </div>

      <ng-template #footer>
        <button type="button" class="btn btn-outline btn-sm" (click)="close()" [disabled]="saving()">Cancel</button>
        <button type="button" class="btn btn-danger btn-sm" (click)="confirmed.emit()" [disabled]="saving()">Delete expense</button>
      </ng-template>
    </p-dialog>
  `
})
export class DeleteExpenseDialog extends DialogBase {
  readonly expense = input<Expense | null>(null);
  readonly confirmed = output<void>();

  protected readonly money = money;

  protected override onOpen(): void {
    // Nothing to load; the banner reads the input directly.
  }
}
