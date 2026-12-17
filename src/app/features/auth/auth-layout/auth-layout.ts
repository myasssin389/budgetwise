import { UpperCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { ToastModule } from 'primeng/toast';
import { money } from '../../../core/money';

/** Split layout shared by Login and Register (Login.png / Register.png). */
@Component({
  selector: 'app-auth-layout',
  standalone: true,
  imports: [UpperCasePipe, RouterLink, RouterOutlet, ToastModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.css'
})
export class AuthLayout {
  protected readonly money = money;
  /** Illustrative figures from the mockup: nobody is signed in here, so there is no data to show. */
  protected readonly snapshot = { month: 'May 2025', balance: 2560, income: 5800, expenses: 3240 };
}
