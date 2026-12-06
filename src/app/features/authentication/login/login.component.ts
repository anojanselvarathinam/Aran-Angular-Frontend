import { ChangeDetectorRef, Component, inject } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ThemeSettingsService } from '../../../core/services/theme-settings.service';
import { AuthService } from '../../../core/auth/auth.service';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';

/**
 * Validates email formatting with standard syntax and a domain extension.
 */
function identifierValidator(control: AbstractControl): ValidationErrors | null {
  if (!control.value) {
    return null;
  }
  const value = String(control.value).trim();
  return value.includes('@') ? (Validators.email({ value } as AbstractControl) === null ? null : { email: true })
    : (/^[A-Za-z0-9._-]{3,32}$/.test(value) ? null : { email: true });
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly changes = inject(ChangeDetectorRef);
  readonly themeService = inject(ThemeSettingsService);

  readonly loginForm: FormGroup = this.fb.group({
    email: ['', [Validators.required, identifierValidator]],
    password: ['', [Validators.required]],
  });

  submitted = false;
  showPassword = false;
  signingIn = false;
  feedbackMessage: string | null = null;

  constructor() {
    this.loginForm.valueChanges.subscribe(() => {
      if (this.feedbackMessage) {
        this.feedbackMessage = null;
      }
    });
  }

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  isFieldInvalid(fieldName: 'email' | 'password'): boolean {
    const control = this.loginForm.get(fieldName);
    return !!(control && control.invalid && (control.touched || control.dirty || this.submitted));
  }

  hasRequiredError(fieldName: 'email' | 'password'): boolean {
    const control = this.loginForm.get(fieldName);
    return !!(control && control.hasError('required') && (control.touched || control.dirty || this.submitted));
  }

  hasEmailFormatError(): boolean {
    const control = this.loginForm.get('email');
    return !!(
      control &&
      !control.hasError('required') &&
      control.hasError('email') &&
      (control.touched || control.dirty || this.submitted)
    );
  }

  getErrorId(fieldName: 'email' | 'password'): string | null {
    if (this.hasRequiredError(fieldName)) {
      return `${fieldName}-required-error`;
    }
    if (fieldName === 'email' && this.hasEmailFormatError()) {
      return 'email-format-error';
    }
    return null;
  }

  onSubmit(): void {
    if (this.signingIn) return;
    this.submitted = true;
    this.feedbackMessage = null;

    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.signingIn = true;
    const { email, password } = this.loginForm.getRawValue();
    this.auth.login(email, password).pipe(finalize(() => { this.signingIn = false; this.changes.markForCheck(); })).subscribe({
      next: () => { this.loginForm.controls['password'].reset(); void this.router.navigate(['/admin-preview']); },
      error: (error: unknown) => {
        this.loginForm.controls['password'].reset();
        this.feedbackMessage = error instanceof HttpErrorResponse && error.status === 429
          ? 'Too many attempts. Please try again later.'
          : error instanceof HttpErrorResponse && error.status === 0
            ? 'Unable to reach the server. Please check your connection.'
            : 'Unable to sign in. Check your username or email and password.';
      },
    });
  }
}

export { LoginComponent as Login };
