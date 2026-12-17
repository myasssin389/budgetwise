import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { FinanceStore } from './core/finance-store.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <router-outlet />
    @if (store.status() === 'loading') {
      <div class="app-loading" role="status"><i class="pi pi-chart-line"></i>Loading your workspace…</div>
    }
  `
})
export class App {
  protected readonly store = inject(FinanceStore);
}
