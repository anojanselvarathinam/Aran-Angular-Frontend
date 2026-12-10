import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let component: LoginComponent;
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({ imports: [LoginComponent], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] }).compileComponents();
    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });
  afterEach(() => { http.verify(); localStorage.clear(); document.documentElement.className = ''; });

  it('preserves the login design and accessible inputs', () => {
    const view = fixture.nativeElement as HTMLElement;
    expect(view.querySelector('h1')?.textContent).toContain('Sign in to ARAN');
    expect(view.querySelector('button[type="submit"]')?.textContent).toContain('Sign In');
    expect(view.querySelector('label[for="email"]')?.textContent).toContain('Username or email');
    expect(view.querySelector('#email')?.getAttribute('aria-required')).toBe('true');
    expect(view.querySelector('#password')?.getAttribute('aria-required')).toBe('true');
    expect(view.querySelector('#form-feedback')).toBeNull();
  });

  it('shows required errors and toggles password visibility', () => {
    component.onSubmit(); fixture.detectChanges();
    const view = fixture.nativeElement as HTMLElement;
    expect(view.querySelector('#email-required-error')?.textContent).toContain('Username or email is required');
    expect(view.querySelector('#password-required-error')?.textContent).toContain('Password is required');
    const password = view.querySelector('#password') as HTMLInputElement;
    expect(password.type).toBe('password');
    (view.querySelector('button[aria-label="Show password"]') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(password.type).toBe('text');
  });

  it.each(['admin.one', 'admin@example.test'])('submits %s once and navigates to the dashboard', identifier => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    component.loginForm.setValue({ email: identifier, password: 'secret' });
    component.onSubmit(); component.onSubmit();
    const request = http.expectOne('/api/auth/login');
    expect(request.request.body).toEqual({ identifier, password: 'secret' });
    request.flush({ userId: '1', roles: ['admin'], accessToken: 'access', refreshToken: 'refresh',
      expiresAtUtc: new Date(Date.now() + 600_000).toISOString(), absoluteExpiresAtUtc: new Date(Date.now() + 86_400_000).toISOString() });
    expect(navigate).toHaveBeenCalledWith(['/admin-preview']);
    expect(component.loginForm.controls['password'].value).toBeNull();
  });

  it('shows generic credentials, rate-limit and network errors', () => {
    for (const status of [401, 429, 0]) {
      component.loginForm.setValue({ email: 'admin.one', password: 'wrong' });
      component.onSubmit();
      const request = http.expectOne('/api/auth/login');
      if (status === 0) request.error(new ProgressEvent('error'));
      else request.flush({}, { status, statusText: 'Error' });
      expect(component.feedbackMessage).toBeTruthy();
      expect(component.loginForm.controls['password'].value).toBeNull();
    }
  });

  it('retains theme support', () => {
    component.themeService.setTheme('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    component.themeService.setTheme('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('rejects malformed identifiers and retains a saved theme preference', () => {
    component.loginForm.setValue({ email: 'not a valid username', password: 'password' });
    component.onSubmit();
    expect(component.hasEmailFormatError()).toBe(true);
    http.expectNone('/api/auth/login');
    component.themeService.setTheme('dark');
    expect(localStorage.getItem(component.themeService.THEME_KEY)).toBe('dark');
  });
});
