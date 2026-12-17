import { DatePipe, formatDate } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { MessageService } from 'primeng/api';
import { FinanceStore } from '../../core/finance-store.service';
import { GoalInput, GoalRecord } from '../../core/models';
import { money, parseDate } from '../../core/money';
import { saveWithDialog } from '../../shared/dialog-save';
import { PageHeader } from '../../shared/page-header/page-header';
import { StatCard } from '../../shared/stat-card/stat-card';
import { ContributionDialog } from './contribution-dialog/contribution-dialog';
import { GoalDialog } from './goal-dialog/goal-dialog';

@Component({
  selector: 'app-goals',
  standalone: true,
  imports: [DatePipe, PageHeader, StatCard, GoalDialog, ContributionDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './goals.html',
  styleUrl: './goals.css'
})
export class Goals {
  protected readonly store = inject(FinanceStore);
  private readonly messages = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly money = money;
  protected readonly parseDate = parseDate;
  protected readonly stats = this.store.goalStats;
  protected readonly goals = this.store.goalRows;
  protected readonly nextDeadline = computed(() => {
    const next = this.stats().nextDeadline;
    return next ? formatDate(parseDate(next.date), 'MMM d, y', 'en-US') : 'None set';
  });
  protected readonly creating = signal(false);
  protected readonly contributing = signal<GoalRecord | null>(null);
  protected readonly saving = signal(false);
  protected readonly saveError = signal('');

  protected create(goal: GoalInput) {
    saveWithDialog(
      this.store.addGoal(goal),
      { saving: this.saving, error: this.saveError },
      () => {
        this.messages.add({ severity: 'success', summary: 'Goal created.' });
        this.creating.set(false);
      },
      this.destroyRef
    );
  }

  protected contribute({ amount }: { amount: number }) {
    const goal = this.contributing();
    if (!goal) return;
    saveWithDialog(
      this.store.addContribution(goal.id, amount),
      { saving: this.saving, error: this.saveError },
      () => {
        this.messages.add({ severity: 'success', summary: 'Contribution added.' });
        this.contributing.set(null);
      },
      this.destroyRef
    );
  }
}
