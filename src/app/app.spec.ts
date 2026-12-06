import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { AuthService } from './core/auth/auth.service';

describe('App & Router Integration', () => {
  let router: Router;
  const auth = { hasSession: vi.fn(() => true), recordActivity: vi.fn(), logout: vi.fn() };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), { provide: AuthService, useValue: auth }],
    }).compileComponents();

    router = TestBed.inject(Router);
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render router outlet', () => {
    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('router-outlet')).not.toBeNull();
  });

  it('should guard the admin route', () => {
    expect(routes.find(route => route.path === 'admin-preview')?.canActivate?.length).toBeGreaterThan(0);
  });

  it('should redirect root URL to /login', async () => {
    await router.navigateByUrl('/');
    expect(router.url).toBe('/login');
  });

  it('should navigate to /login successfully', async () => {
    await router.navigateByUrl('/login');
    expect(router.url).toBe('/login');
  });

  it('should navigate to /admin-preview dashboard overview in dev mode', async () => {
    await router.navigateByUrl('/admin-preview');
    expect(router.url).toBe('/admin-preview');
  });

  it('should navigate to /admin-preview/nearfix/bookings', async () => {
    await router.navigateByUrl('/admin-preview/nearfix/bookings');
    expect(router.url).toBe('/admin-preview/nearfix/bookings');
  });

  it('should navigate to /admin-preview/administration/notifications', async () => {
    await router.navigateByUrl('/admin-preview/administration/notifications');
    expect(router.url).toBe('/admin-preview/administration/notifications');
  });

  it('should redirect unknown public route /unknown-path to /login', async () => {
    await router.navigateByUrl('/unknown-path');
    expect(router.url).toBe('/login');
  });

  it('should redirect unknown admin subpath /admin-preview/invalid-subpage to /admin-preview', async () => {
    await router.navigateByUrl('/admin-preview/invalid-subpage');
    expect(router.url).toBe('/admin-preview');
  });

  it('should redirect deeply nested invalid admin subpath to /admin-preview', async () => {
    await router.navigateByUrl('/admin-preview/invalid/nested/deep/path');
    expect(router.url).toBe('/admin-preview');
  });

  it('should redirect unauthenticated admin requests to login', async () => {
    auth.hasSession.mockReturnValue(false);
    await router.navigateByUrl('/admin-preview');
    expect(router.url).toBe('/login');
    await router.navigateByUrl('/admin-preview/nearfix/bookings');
    expect(router.url).toBe('/login');
    auth.hasSession.mockReturnValue(true);
  });
});
