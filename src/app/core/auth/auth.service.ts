import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { catchError, finalize, map, shareReplay, switchMap, tap } from 'rxjs/operators';
import { API_BASE } from '../config/api.config';

interface LoginResponse { userId: string; accessToken: string; expiresAtUtc: string; roles: string[]; refreshToken?: string; absoluteExpiresAtUtc?: string; }
interface RefreshResponse { accessToken: string; expiresAtUtc: string; refreshToken: string; absoluteExpiresAtUtc: string; }
interface Session { accessToken: string; refreshToken: string; accessExpiry: number; absoluteExpiry: number; activityExpiry: number; }

// Kept in sessionStorage so a page refresh restores the admin session in this tab;
// the 30-minute inactivity and absolute deadlines still apply to the restored session.
const SESSION_STORAGE_KEY = 'aran.admin.session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private session: Session | null = null;
  private refreshRequest: Observable<string> | null = null;
  private expiryTimer?: ReturnType<typeof setTimeout>;
  private activityPending = false;
  private lastActivitySent = 0;
  private generation = 0;
  readonly authenticated = signal(false);

  constructor() {
    const stored = this.readStoredSession();
    if (stored) {
      this.session = stored;
      this.authenticated.set(true);
      this.scheduleExpiry();
    }
  }

  hasSession(): boolean {
    if (!this.session || Math.min(this.session.absoluteExpiry, this.session.activityExpiry) <= Date.now()) {
      this.clear(false);
      return false;
    }
    return true;
  }

  login(identifier: string, password: string): Observable<void> {
    return this.http.post<LoginResponse>(`${API_BASE}/auth/login`, { identifier: identifier.trim(), password }).pipe(
      map(response => {
        const accessExpiry = Date.parse(response.expiresAtUtc);
        const absoluteExpiry = Date.parse(response.absoluteExpiresAtUtc ?? '');
        if (!response.roles?.includes('admin') || !response.accessToken || !response.refreshToken ||
            !Number.isFinite(accessExpiry) || !Number.isFinite(absoluteExpiry) || accessExpiry <= Date.now() || absoluteExpiry <= Date.now()) {
          throw new Error('Invalid admin session');
        }
        this.clear(false);
        this.session = { accessToken: response.accessToken, refreshToken: response.refreshToken, accessExpiry, absoluteExpiry, activityExpiry: Date.now() + 30 * 60_000 };
        this.storeSession();
        this.authenticated.set(true);
        this.scheduleExpiry();
      })
    );
  }

  accessToken(): Observable<string> {
    const session = this.session;
    if (!session || Math.min(session.absoluteExpiry, session.activityExpiry) <= Date.now()) {
      this.clear(true);
      return throwError(() => new Error('Session expired'));
    }
    return session.accessExpiry > Date.now() + 30_000 ? of(session.accessToken) : this.refresh();
  }

  private refresh(): Observable<string> {
    if (this.refreshRequest) return this.refreshRequest;
    const session = this.session;
    if (!session) return throwError(() => new Error('Session expired'));
    const generation = this.generation;
    this.refreshRequest = this.http.post<RefreshResponse>(`${API_BASE}/auth/admin/refresh`, { refreshToken: session.refreshToken }).pipe(
      map(response => {
        const accessExpiry = Date.parse(response.expiresAtUtc);
        const absoluteExpiry = Date.parse(response.absoluteExpiresAtUtc);
        if (generation !== this.generation || this.session !== session || !response.accessToken || !response.refreshToken ||
            !Number.isFinite(accessExpiry) || !Number.isFinite(absoluteExpiry) || accessExpiry <= Date.now() || absoluteExpiry <= Date.now() ||
            session.activityExpiry <= Date.now()) throw new Error('Session expired');
        Object.assign(session, { accessToken: response.accessToken, refreshToken: response.refreshToken, accessExpiry, absoluteExpiry });
        this.storeSession();
        this.scheduleExpiry();
        return response.accessToken;
      }),
      catchError(error => { if (generation === this.generation) this.clear(true); return throwError(() => error); }),
      finalize(() => { if (generation === this.generation) this.refreshRequest = null; }),
      shareReplay({ bufferSize: 1, refCount: false })
    );
    return this.refreshRequest;
  }

  refreshAfterUnauthorized(failedToken: string): Observable<string> {
    if (!this.hasSession()) return throwError(() => new Error('Session expired'));
    if (this.session!.accessToken !== failedToken) return of(this.session!.accessToken);
    return this.refresh();
  }

  recordActivity(): void {
    const session = this.session;
    if (!session) return;
    if (Math.min(session.absoluteExpiry, session.activityExpiry) <= Date.now()) { this.clear(true); return; }
    if (this.activityPending || Date.now() - this.lastActivitySent < 60_000) return;
    this.activityPending = true;
    this.lastActivitySent = Date.now();
    const activityAt = this.lastActivitySent;
    this.http.post<void>(`${API_BASE}/auth/admin/activity`, {}).pipe(
      tap(() => { if (this.session === session) { session.activityExpiry = activityAt + 30 * 60_000; this.storeSession(); this.scheduleExpiry(); } }),
      finalize(() => { this.activityPending = false; })
    ).subscribe({ error: (error: unknown) => {
      if (this.session === session && error instanceof HttpErrorResponse && (error.status === 401 || error.status === 403)) this.clear(true);
    } });
  }

  logout(): void {
    const session = this.session;
    if (!session) { this.clear(true); return; }
    this.accessToken().pipe(
      switchMap(token => this.http.post<void>(`${API_BASE}/auth/logout`, {}, { headers: new HttpHeaders({ Authorization: `Bearer ${token}` }) })),
      finalize(() => { if (this.session === session) this.clear(true); })
    ).subscribe({ error: () => {} });
  }

  clear(redirect: boolean): void {
    this.generation++;
    this.session = null;
    this.removeStoredSession();
    this.refreshRequest = null;
    this.lastActivitySent = 0;
    this.authenticated.set(false);
    if (this.expiryTimer) clearTimeout(this.expiryTimer);
    if (redirect) void this.router.navigate(['/login']);
  }

  private scheduleExpiry(): void {
    if (this.expiryTimer) clearTimeout(this.expiryTimer);
    if (!this.session) return;
    const delay = Math.max(0, Math.min(this.session.absoluteExpiry, this.session.activityExpiry) - Date.now());
    this.expiryTimer = setTimeout(() => this.clear(true), delay);
  }

  private storeSession(): void {
    if (!this.session) return;
    try { sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(this.session)); } catch { /* storage unavailable */ }
  }

  private removeStoredSession(): void {
    try { sessionStorage.removeItem(SESSION_STORAGE_KEY); } catch { /* storage unavailable */ }
  }

  private readStoredSession(): Session | null {
    try {
      const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return null;
      const value = JSON.parse(raw) as Partial<Session>;
      const valid = typeof value.accessToken === 'string' && value.accessToken.length > 0 &&
        typeof value.refreshToken === 'string' && value.refreshToken.length > 0 &&
        Number.isFinite(value.accessExpiry) && Number.isFinite(value.absoluteExpiry) && Number.isFinite(value.activityExpiry) &&
        Math.min(value.absoluteExpiry!, value.activityExpiry!) > Date.now();
      if (!valid) { this.removeStoredSession(); return null; }
      return { accessToken: value.accessToken!, refreshToken: value.refreshToken!, accessExpiry: value.accessExpiry!,
        absoluteExpiry: value.absoluteExpiry!, activityExpiry: value.activityExpiry! };
    } catch {
      this.removeStoredSession();
      return null;
    }
  }
}
