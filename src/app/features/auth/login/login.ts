import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';
import { apiMessage } from '../../../core/api/api.error';
import { AuthService } from '../../../core/auth.service';

/** Login card (Login.png) with the validation states from Authentication · Validation states.png. */
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, InputTextModule, CheckboxModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.html'
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly showPassword = signal(false);
  /** True while the sign-in request is in flight. */
  protected readonly pending = signal(false);
  private readonly submitted = signal(false);
  protected readonly formError = signal('');

  protected readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    remember: new FormControl(false, { nonNullable: true })
  });

  constructor() {
    // A new attempt clears the previous "incorrect" alert.
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.formError.set(''));
  }

  protected emailError(): string | null {
    const control = this.form.controls.email;
    if (!this.isShown(control)) return null;
    return control.hasError('required') ? 'Enter your email address.' : 'Enter a valid email address.';
  }

  protected passwordError(): string | null {
    return this.isShown(this.form.controls.password) ? 'Enter your password.' : null;
  }

  protected submit() {
    this.submitted.set(true);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.pending()) return;
    const { email, password, remember } = this.form.getRawValue();
    this.pending.set(true);
    this.auth.login(email, password, remember).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.router.navigate(['/dashboard']),
      error: (error: unknown) => {
        this.pending.set(false);
        this.formError.set(apiMessage(error));
      }
    });
  }

  private isShown(control: FormControl): boolean {
    return control.invalid && (control.touched || this.submitted());
  }
}
