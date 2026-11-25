import { Component, inject } from '@angular/core';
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

/**
 * Validates email formatting with standard syntax and a domain extension.
 */
function emailFormatValidator(control: AbstractControl): ValidationErrors | null {
  if (!control.value) {
    return null;
  }
  const hasBasicEmail = Validators.email(control) === null;
  const hasDomainDot = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(control.value);
  return hasBasicEmail && hasDomainDot ? null : { email: true };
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
  readonly themeService = inject(ThemeSettingsService);

  readonly loginForm: FormGroup = this.fb.group({
    email: ['', [Validators.required, emailFormatValidator]],
    password: ['', [Validators.required]],
  });

  submitted = false;
  showPassword = false;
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
    this.submitted = true;
    this.feedbackMessage = null;

    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.feedbackMessage = 'Form validated. Sign-in is not connected to the server yet.';
  }
}

export { LoginComponent as Login };
