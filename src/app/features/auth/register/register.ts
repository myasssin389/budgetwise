import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { apiMessage } from '../../../core/api/api.error';
import { AuthService } from '../../../core/auth.service';

/** At least 8 characters including a number and a symbol (Register.png helper text). */
export const PASSWORD_RULE = /^(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/;

/** Registration card (Register.png) with the validation states from Authentication · Validation states.png. */
@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, InputTextModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './register.html'
})
export class Register {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly showPassword = signal(false);
  /** True while the registration request is in flight. */
  protected readonly pending = signal(false);
  private readonly submitted = signal(false);
  protected readonly formError = signal('');

  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(PASSWORD_RULE)] })
  });

  constructor() {
    // A new attempt clears the previous "account exists" alert.
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.formError.set(''));
  }

  protected nameError(): string | null {
    return this.isShown(this.form.controls.name) ? 'Enter your full name.' : null;
  }

  protected emailError(): string | null {
    const control = this.form.controls.email;
    if (!this.isShown(control)) return null;
    return control.hasError('required') ? 'Enter your email address.' : 'Enter a valid email address.';
  }

  protected passwordError(): string | null {
    const control = this.form.controls.password;
    if (!this.isShown(control)) return null;
    return control.hasError('required') ? 'Enter a password.' : 'Use at least 8 characters, a number, and a symbol.';
  }

  protected submit() {
    this.submitted.set(true);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.pending()) return;
    const { name, email, password } = this.form.getRawValue();
    this.pending.set(true);
    this.auth.register(name, email, password).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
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
