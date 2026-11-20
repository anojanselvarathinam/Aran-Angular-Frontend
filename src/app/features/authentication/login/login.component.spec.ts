import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  it('should render Sign in to ARAN title and Sign In button', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Sign in to ARAN');
    const button = compiled.querySelector('button[type="submit"]');
    expect(button?.textContent?.trim()).toBe('Sign In');
  });

  it('should not show validation errors initially', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('#email-required-error')).toBeNull();
    expect(compiled.querySelector('#email-format-error')).toBeNull();
    expect(compiled.querySelector('#password-required-error')).toBeNull();
    expect(compiled.querySelector('#form-feedback')).toBeNull();
  });

  it('should show both required-field messages on empty submission', () => {
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const emailError = compiled.querySelector('#email-required-error');
    const passwordError = compiled.querySelector('#password-required-error');

    expect(emailError?.textContent?.trim()).toBe('Email is required.');
    expect(passwordError?.textContent?.trim()).toBe('Password is required.');
    expect(component.feedbackMessage).toBeNull();
  });

  it('should show email validation message on malformed email submission', () => {
    component.loginForm.controls['email'].setValue('malformed-email');
    component.loginForm.controls['password'].setValue('any-password');

    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const formatError = compiled.querySelector('#email-format-error');
    const requiredError = compiled.querySelector('#email-required-error');

    expect(formatError?.textContent?.trim()).toBe('Please enter a valid email address.');
    expect(requiredError).toBeNull();
    expect(component.feedbackMessage).toBeNull();
  });

  it('should display the expected feedback message on valid input submission', () => {
    component.loginForm.controls['email'].setValue('admin@aran.lk');
    component.loginForm.controls['password'].setValue('ValidPassword123!');

    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const feedback = compiled.querySelector('#form-feedback');

    expect(feedback?.textContent).toContain('Form validated. Sign-in is not connected to the server yet.');
    expect(compiled.querySelector('#email-required-error')).toBeNull();
    expect(compiled.querySelector('#password-required-error')).toBeNull();
  });

  it('should have accessible attributes on inputs and validation containers', () => {
    const emailInput = fixture.nativeElement.querySelector('#email') as HTMLInputElement;
    const passwordInput = fixture.nativeElement.querySelector('#password') as HTMLInputElement;

    expect(emailInput.getAttribute('aria-required')).toBe('true');
    expect(passwordInput.getAttribute('aria-required')).toBe('true');

    // Trigger validation
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(emailInput.getAttribute('aria-invalid')).toBe('true');
    expect(emailInput.getAttribute('aria-describedby')).toBe('email-required-error');
    expect(passwordInput.getAttribute('aria-invalid')).toBe('true');
    expect(passwordInput.getAttribute('aria-describedby')).toBe('password-required-error');
  });

  it('should toggle password visibility when eye button is clicked', () => {
    const passwordInput = fixture.nativeElement.querySelector('#password') as HTMLInputElement;
    expect(passwordInput.type).toBe('password');

    const toggleButton = fixture.nativeElement.querySelector('button[aria-label="Show password"]') as HTMLButtonElement;
    expect(toggleButton).toBeTruthy();
    toggleButton.click();
    fixture.detectChanges();

    expect(passwordInput.type).toBe('text');

    const hideButton = fixture.nativeElement.querySelector('button[aria-label="Hide password"]') as HTMLButtonElement;
    expect(hideButton).toBeTruthy();
    hideButton.click();
    fixture.detectChanges();

    expect(passwordInput.type).toBe('password');
  });
});
