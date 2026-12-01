import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LoginComponent } from './login.component';
import { ThemeSettingsService } from '../../../core/services/theme-settings.service';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;

  beforeEach(async () => {
    localStorage.clear();
    document.documentElement.className = '';

    await TestBed.configureTestingModule({
      imports: [LoginComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.className = '';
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

  it('should inject ThemeSettingsService and apply theme changes to documentElement', () => {
    expect(component.themeService).toBeTruthy();

    // Switch to dark theme
    component.themeService.setTheme('dark');
    fixture.detectChanges();

    expect(component.themeService.isDark()).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem(component.themeService.THEME_KEY)).toBe('dark');

    // Switch back to light theme
    component.themeService.setTheme('light');
    fixture.detectChanges();

    expect(component.themeService.isDark()).toBe(false);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem(component.themeService.THEME_KEY)).toBe('light');
  });

  it('should preserve and reflect saved dark theme preference on login initialization', async () => {
    localStorage.setItem('aran_admin_theme', 'dark');

    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
    }).compileComponents();

    const newFixture = TestBed.createComponent(LoginComponent);
    const newComponent = newFixture.componentInstance;
    newFixture.detectChanges();

    expect(newComponent.themeService.theme()).toBe('dark');
    expect(newComponent.themeService.isDark()).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('should render Light and Dark mode logo variants with transparent Dark Mode styling in aside, header, and card', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const regions = [
      compiled.querySelector('aside'),
      compiled.querySelector('main > header'),
      compiled.querySelector('.aran-login-card'),
    ];

    for (const region of regions) {
      expect(region).not.toBeNull();
      const lightImg = region!.querySelector('img[src="images/olympus-logo.jpg"]');
      const darkImg = region!.querySelector('img[src="images/olympus-logo-dark.png"]');
      expect(lightImg).not.toBeNull();
      expect(darkImg).not.toBeNull();
      expect(lightImg?.className).toContain('dark:hidden');
      expect(lightImg?.className).toContain('object-contain');
      expect(darkImg?.className).toContain('hidden');
      expect(darkImg?.className).toContain('dark:block');
      expect(darkImg?.className).toContain('object-contain');

      const container = darkImg?.parentElement;
      expect(container?.className).toContain('dark:bg-transparent');
      expect(container?.className).toContain('dark:p-0');
      expect(container?.className).toContain('dark:shadow-none');
    }
  });

  it('should structure left branding, reserved decorative curve, and sign-in form as 3 independent grid regions', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const gridRoot = compiled.firstElementChild as HTMLElement;
    const aside = compiled.querySelector('aside');
    const curveCol = compiled.querySelector('[data-testid="login-decorative-curve"]');
    const curveSvg = curveCol?.querySelector('svg');
    const main = compiled.querySelector('main');
    const card = compiled.querySelector('.aran-login-card');

    expect(gridRoot.className).toContain('grid');
    expect(gridRoot.className).toContain('min-[1200px]:grid-cols-');
    expect(aside?.className).toContain('hidden');
    expect(aside?.className).toContain('min-[1200px]:flex');
    expect(aside?.querySelector('svg[preserveAspectRatio="none"]')).toBeNull();

    expect(curveCol).not.toBeNull();
    expect(curveCol?.className).toContain('min-[1200px]:block');
    expect(curveSvg?.getAttribute('viewBox')).toBe('0 0 120 1000');

    expect(main?.className).toContain('min-w-0');
    expect(card?.className).toContain('min-[1200px]:max-w-[480px]');
    expect(card?.className).toContain('min-[1440px]:max-w-[560px]');
  });
});
