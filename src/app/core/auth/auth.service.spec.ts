import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { authInterceptor } from '../interceptors/auth.interceptor';
import { AuthService } from './auth.service';
import { authGuard } from '../guards/auth.guard';
import { ActivatedRouteSnapshot, RouterStateSnapshot, UrlTree } from '@angular/router';

describe('admin authentication', () => {
  let auth: AuthService;
  let http: HttpTestingController;
  const response = (expires = 600_000) => ({ userId: 'user', accessToken: 'access', roles: ['admin'], refreshToken: 'refresh',
    expiresAtUtc: new Date(Date.now() + expires).toISOString(), absoluteExpiresAtUtc: new Date(Date.now() + 86_400_000).toISOString() });

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()] });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });
  afterEach(() => { auth.clear(false); http.verify(); });

  it.each(['admin.one', 'admin@example.test'])('sends identifier %s and accepts an admin session', async identifier => {
    const result = firstValueFrom(auth.login(identifier, 'password'));
    const request = http.expectOne('/api/auth/login');
    expect(request.request.body).toEqual({ identifier, password: 'password' });
    request.flush(response());
    await result;
    expect(auth.authenticated()).toBe(true);
  });

  it('rejects non-admin responses and invalid credentials', async () => {
    const result = firstValueFrom(auth.login('person@example.test', 'password'));
    http.expectOne('/api/auth/login').flush({ ...response(), roles: ['normal_user'] });
    await expect(result).rejects.toThrow();
    const denied = firstValueFrom(auth.login('admin', 'wrong'));
    http.expectOne('/api/auth/login').flush({}, { status: 401, statusText: 'Unauthorized' });
    await expect(denied).rejects.toBeTruthy();
    expect(auth.authenticated()).toBe(false);
  });

  it('rotates refresh tokens once for simultaneous requests and logs out', async () => {
    const login = firstValueFrom(auth.login('admin', 'password'));
    http.expectOne('/api/auth/login').flush(response(10_000));
    await login;
    const first = firstValueFrom(auth.accessToken());
    const second = firstValueFrom(auth.accessToken());
    const refresh = http.expectOne('/api/auth/admin/refresh');
    expect(refresh.request.body).toEqual({ refreshToken: 'refresh' });
    refresh.flush({ accessToken: 'new-access', refreshToken: 'new-refresh', expiresAtUtc: new Date(Date.now() + 600_000).toISOString(),
      absoluteExpiresAtUtc: new Date(Date.now() + 86_400_000).toISOString() });
    expect(await first).toBe('new-access');
    expect(await second).toBe('new-access');
    auth.logout();
    const logout = http.expectOne('/api/auth/logout');
    expect(logout.request.headers.get('Authorization')).toBe('Bearer new-access');
    logout.flush(null);
    expect(auth.authenticated()).toBe(false);
  });

  it('clears a revoked session when refresh fails', async () => {
    const login = firstValueFrom(auth.login('admin', 'password'));
    http.expectOne('/api/auth/login').flush(response(10_000));
    await login;
    const access = firstValueFrom(auth.accessToken());
    http.expectOne('/api/auth/admin/refresh').flush({}, { status: 401, statusText: 'Unauthorized' });
    await expect(access).rejects.toBeTruthy();
    expect(auth.authenticated()).toBe(false);
  });

  it('guards the dashboard and sends authenticated user activity', async () => {
    const check = () => TestBed.runInInjectionContext(() => authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot));
    expect(check()).toBeInstanceOf(UrlTree);
    const login = firstValueFrom(auth.login('admin', 'password'));
    http.expectOne('/api/auth/login').flush(response());
    await login;
    expect(check()).toBe(true);
    auth.recordActivity();
    const activity = http.expectOne('/api/auth/admin/activity');
    expect(activity.request.headers.get('Authorization')).toBe('Bearer access');
    activity.flush(null);
  });

  it('expires an inactive session even when browser timers are delayed', async () => {
    const login = firstValueFrom(auth.login('admin', 'password'));
    http.expectOne('/api/auth/login').flush(response());
    await login;
    const now = Date.now();
    const mockedClock = vi.spyOn(Date, 'now').mockReturnValue(now + 30 * 60_000);
    expect(auth.hasSession()).toBe(false);
    expect(auth.authenticated()).toBe(false);
    mockedClock.mockRestore();
  });

  it('retries parallel unauthorized requests after one refresh', async () => {
    const login = firstValueFrom(auth.login('admin', 'password'));
    http.expectOne('/api/auth/login').flush(response());
    await login;
    const client = TestBed.inject(HttpClient);
    const first = firstValueFrom(client.get('/api/test-a'));
    const second = firstValueFrom(client.get('/api/test-b'));
    http.expectOne('/api/test-a').flush({}, { status: 401, statusText: 'Unauthorized' });
    http.expectOne('/api/test-b').flush({}, { status: 401, statusText: 'Unauthorized' });
    const refresh = http.expectOne('/api/auth/admin/refresh');
    refresh.flush({ accessToken: 'new-access', refreshToken: 'new-refresh', expiresAtUtc: new Date(Date.now() + 600_000).toISOString(),
      absoluteExpiresAtUtc: new Date(Date.now() + 86_400_000).toISOString() });
    const a = http.expectOne('/api/test-a');
    const b = http.expectOne('/api/test-b');
    expect(a.request.headers.get('Authorization')).toBe('Bearer new-access');
    expect(b.request.headers.get('Authorization')).toBe('Bearer new-access');
    a.flush({}); b.flush({});
    await Promise.all([first, second]);
    expect(auth.authenticated()).toBe(true);
  });

  it('does not extend inactivity for a failed activity request', async () => {
    const login = firstValueFrom(auth.login('admin', 'password'));
    http.expectOne('/api/auth/login').flush(response());
    await login;
    const now = Date.now();
    const mockedClock = vi.spyOn(Date, 'now').mockReturnValue(now + 29 * 60_000);
    auth.recordActivity();
    // The 10-minute access token has expired by now, so the interceptor must refresh it before the activity call.
    const refresh = http.expectOne('/api/auth/admin/refresh');
    expect(refresh.request.body).toEqual({ refreshToken: 'refresh' });
    refresh.flush({ accessToken: 'new-access', refreshToken: 'new-refresh', expiresAtUtc: new Date(Date.now() + 600_000).toISOString(),
      absoluteExpiresAtUtc: new Date(Date.now() + 86_400_000).toISOString() });
    const activity = http.expectOne('/api/auth/admin/activity');
    expect(activity.request.headers.get('Authorization')).toBe('Bearer new-access');
    activity.flush({}, { status: 503, statusText: 'Unavailable' });
    expect(auth.hasSession()).toBe(true);
    mockedClock.mockReturnValue(now + 30 * 60_000);
    expect(auth.hasSession()).toBe(false);
    mockedClock.mockRestore();
  });

  it('does not treat a delayed activity response as new interaction', async () => {
    const login = firstValueFrom(auth.login('admin', 'password'));
    http.expectOne('/api/auth/login').flush(response());
    await login;
    const now = Date.now();
    const mockedClock = vi.spyOn(Date, 'now').mockReturnValue(now + 60_000);
    auth.recordActivity();
    const activity = http.expectOne('/api/auth/admin/activity');
    mockedClock.mockReturnValue(now + 5 * 60_000);
    activity.flush(null);
    mockedClock.mockReturnValue(now + 31 * 60_000);
    expect(auth.hasSession()).toBe(false);
    mockedClock.mockRestore();
  });

  it('restores the admin session after a page refresh', async () => {
    const login = firstValueFrom(auth.login('admin', 'password'));
    http.expectOne('/api/auth/login').flush(response());
    await login;
    const reloaded = TestBed.runInInjectionContext(() => new AuthService());
    expect(reloaded.hasSession()).toBe(true);
    expect(reloaded.authenticated()).toBe(true);
    expect(await firstValueFrom(reloaded.accessToken())).toBe('access');
    reloaded.clear(false);
  });

  it('does not restore a session that was inactive for 30 minutes', async () => {
    const login = firstValueFrom(auth.login('admin', 'password'));
    http.expectOne('/api/auth/login').flush(response());
    await login;
    const now = Date.now();
    const mockedClock = vi.spyOn(Date, 'now').mockReturnValue(now + 30 * 60_000);
    const reloaded = TestBed.runInInjectionContext(() => new AuthService());
    expect(reloaded.hasSession()).toBe(false);
    expect(reloaded.authenticated()).toBe(false);
    mockedClock.mockRestore();
  });

  it('enforces the absolute deadline even when inactivity has not expired', async () => {
    const login = firstValueFrom(auth.login('admin', 'password'));
    http.expectOne('/api/auth/login').flush({ ...response(), absoluteExpiresAtUtc: new Date(Date.now() + 10 * 60_000).toISOString() });
    await login;
    const now = Date.now();
    const mockedClock = vi.spyOn(Date, 'now').mockReturnValue(now + 10 * 60_000);
    expect(auth.hasSession()).toBe(false);
    mockedClock.mockRestore();
  });
});
