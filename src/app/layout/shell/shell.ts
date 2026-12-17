import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ToastModule } from 'primeng/toast';
import { filter, map } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { FinanceStore } from '../../core/finance-store.service';
import { ThemeService } from '../../core/theme.service';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, ToastModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.html',
  styleUrl: './shell.css'
})
export class Shell {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  protected readonly store = inject(FinanceStore);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly year = new Date().getFullYear();

  readonly navigation = [
    { label: 'Dashboard', path: '/dashboard', icon: 'pi pi-th-large', mobileLabel: 'Home' },
    { label: 'Budgets', path: '/budgets', icon: 'pi pi-wallet', mobileLabel: 'Budgets' },
    { label: 'Expenses', path: '/expenses', icon: 'pi pi-receipt', mobileLabel: 'Expenses' },
    { label: 'Income', path: '/income', icon: 'pi pi-chart-line', mobileLabel: 'Income' },
    { label: 'Goals', path: '/goals', icon: 'pi pi-bullseye', mobileLabel: 'Goals' },
    { label: 'Reports', path: '/reports', icon: 'pi pi-chart-bar', mobileLabel: 'Reports' }
  ];

  private readonly url = toSignal(
    this.router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd), map(() => this.router.url)),
    { initialValue: this.router.url }
  );

  readonly pageTitle = computed(() => this.navigation.find(item => this.url().startsWith(item.path))?.label ?? 'Dashboard');
  readonly userName = computed(() => this.auth.currentUser()?.name ?? 'Your account');
  readonly initials = computed(() =>
    this.userName().split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join('')
  );

  /** The login page's guard drops the loaded records, so the next account never sees them. */
  logout() {
    this.auth.logout();
    this.router.navigate(['/login']);
  }

  /** Starts the workspace load over after it failed. */
  retry() {
    this.store.retry().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }
}
