import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { devModeCanMatch, routes } from './app.routes';

describe('App & Router Integration', () => {
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes)],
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

  it('should allow matching admin-preview route in dev mode', () => {
    const canMatch = devModeCanMatch({} as any, [], {} as any);
    expect(canMatch).toBe(true);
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

  it('should redirect to /login via wildcard when admin-preview canMatch returns false in production', async () => {
    // Configure router with simulated production guard returning false
    const prodRoutes = routes.map((r) =>
      r.path === 'admin-preview' ? { ...r, canMatch: [() => false] } : r
    );

    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(prodRoutes)],
    }).compileComponents();

    const prodRouter = TestBed.inject(Router);
    await prodRouter.navigateByUrl('/admin-preview');
    expect(prodRouter.url).toBe('/login');

    await prodRouter.navigateByUrl('/admin-preview/nearfix/bookings');
    expect(prodRouter.url).toBe('/login');
  });
});
