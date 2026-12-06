import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { catchError, finalize, map, shareReplay, switchMap, tap } from 'rxjs/operators';
import { API_BASE } from '../config/api.config';

interface LoginResponse { userId: string; accessToken: string; expiresAtUtc: string; roles: string[]; refreshToken?: string; absoluteExpiresAtUtc?: string; }
interface RefreshResponse { accessToken: string; expiresAtUtc: string; refreshToken: string; absoluteExpiresAtUtc: string; }
interface Session { accessToken: string; refreshToken: string; accessExpiry: number; absoluteExpiry: number; activityExpiry: number; }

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
      tap(() => { if (this.session === session) { session.activityExpiry = activityAt + 30 * 60_000; this.scheduleExpiry(); } }),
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
}
