import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth.guard';

export const routes: Routes = [
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell/shell').then(m => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', title: 'Dashboard · BudgetWise', loadComponent: () => import('./features/dashboard/dashboard').then(m => m.Dashboard) },
      { path: 'expenses', title: 'Expenses · BudgetWise', loadComponent: () => import('./features/expenses/expenses').then(m => m.Expenses) },
      { path: 'income', title: 'Income · BudgetWise', loadComponent: () => import('./features/income/income').then(m => m.Income) },
      { path: 'budgets', title: 'Budgets · BudgetWise', loadComponent: () => import('./features/budgets/budgets').then(m => m.Budgets) },
      { path: 'goals', title: 'Goals · BudgetWise', loadComponent: () => import('./features/goals/goals').then(m => m.Goals) },
      { path: 'reports', title: 'Reports · BudgetWise', loadComponent: () => import('./features/reports/reports').then(m => m.Reports) }
    ]
  },
  {
    path: '',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/auth-layout/auth-layout').then(m => m.AuthLayout),
    children: [
      { path: 'login', title: 'Log in · BudgetWise', loadComponent: () => import('./features/auth/login/login').then(m => m.Login) },
      { path: 'register', title: 'Create account · BudgetWise', loadComponent: () => import('./features/auth/register/register').then(m => m.Register) }
    ]
  },
  { path: '**', redirectTo: 'dashboard' }
];
