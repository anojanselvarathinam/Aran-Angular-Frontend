import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, forkJoin, map } from 'rxjs';
import { timeout } from 'rxjs/operators';
import { API_BASE } from '../config/api.config';
import { describeAdminHttpError } from './admin-http-error';
import {
  AdminNotification,
  NotificationCategory,
  NotificationIconType,
} from '../../features/aran/notifications/notifications.model';

/** NotificationQuery allows at most 100 per page; the inbox shows the newest page. */
export const NOTIFICATION_PAGE_SIZE = 100;

const NOTIFICATIONS_URL = `${API_BASE}/notifications`;
const CATEGORY_BY_MODULE: Record<string, NotificationCategory> = {
  Shared: 'Platform',
  NearFix: 'NearFix',
  RescueLink: 'RescueLink LK',
};

function fail(): never {
  throw new Error('Unexpected notification response.');
}

function text(value: unknown): string {
  return typeof value === 'string' && value.trim() !== '' ? value : fail();
}

function iconFor(type: string): NotificationIconType {
  if (type.includes('Payment')) return 'payment';
  if (type.includes('Complaint') || type.includes('Issue')) return 'complaint';
  if (type.includes('Rating')) return 'user';
  if (type.startsWith('NearFix')) return 'booking';
  if (type === 'AccountUpdated') return 'user';
  return 'system';
}

/** NotificationResponse → AdminNotification. The server has no priority or review flag. */
export function parseNotification(body: unknown): AdminNotification {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) fail();
  const row = body as Record<string, unknown>;
  const category = CATEGORY_BY_MODULE[text(row['module'])] ?? fail();
  if (typeof row['isRead'] !== 'boolean') fail();
  const created = text(row['createdAt']);
  const iso = /[zZ]|[+-]\d\d:\d\d$/.test(created) ? created : `${created}Z`;
  if (Number.isNaN(Date.parse(iso))) fail();
  const reference = row['referenceId'];
  return {
    id: text(row['notificationId']),
    title: text(row['title']),
    description: typeof row['message'] === 'string' ? row['message'] : fail(),
    category,
    priority: 'Normal',
    createdAt: iso,
    timestampIso: iso,
    isRead: row['isRead'],
    requiresReview: false,
    relatedRecordId: typeof reference === 'string' && reference ? `…${reference.replace(/-/g, '').slice(-8)}` : undefined,
    iconType: iconFor(text(row['notificationType'])),
  };
}

@Injectable({
  providedIn: 'root',
})
export class AdminNotificationService {
  private readonly http = inject(HttpClient);
  private readonly apiUnreadCount = signal<number | null>(null);
  readonly unreadCountUnavailable = signal(false);
  readonly unreadCountState = signal<'loading' | 'success' | 'error'>('loading');

  /** Newest page of the signed-in administrator's own inbox. */
  readonly notifications = signal<AdminNotification[]>([]);
  readonly listState = signal<'idle' | 'loading' | 'loaded' | 'error'>('idle');
  readonly listError = signal<string | null>(null);
  /** Server totalCount across all pages; null until loaded. */
  readonly serverTotal = signal<number | null>(null);
  readonly actionError = signal<string | null>(null);

  constructor() {
    this.refreshUnreadCount();
  }

  readonly totalCount = computed(() => this.serverTotal() ?? 0);
  readonly unreadCount = computed(() => this.apiUnreadCount() ?? 0);

  loadNotifications(): void {
    this.listState.set('loading');
    this.listError.set(null);
    const params = new HttpParams().set('page', 1).set('pageSize', NOTIFICATION_PAGE_SIZE);
    this.http.get<unknown>(NOTIFICATIONS_URL, { params }).pipe(
      map((body) => {
        const page = (body ?? {}) as Record<string, unknown>;
        const items = Array.isArray(page['items']) ? page['items'] : fail();
        const total = page['totalCount'];
        if (typeof total !== 'number' || !Number.isInteger(total) || total < 0) fail();
        return { items: items.map(parseNotification), total };
      }),
    ).subscribe({
      next: ({ items, total }) => {
        this.notifications.set(items);
        this.serverTotal.set(total);
        this.listState.set('loaded');
      },
      error: (error: unknown) => {
        this.notifications.set([]);
        this.serverTotal.set(null);
        this.listError.set(describeAdminHttpError(error, 'load notifications'));
        this.listState.set('error');
      },
    });
    this.refreshUnreadCount();
  }

  /** PATCH /api/notifications/{id}/read; the list changes only after the server confirms. */
  markAsRead(id: string): void {
    this.markRead([id]);
  }

  /** One PATCH per notification: the server has no bulk endpoint for a chosen subset. */
  markMultipleAsRead(ids: string[]): void {
    if (ids.length > 0) this.markRead(ids);
  }

  /** PATCH /api/notifications/read-all: every unread notification, on every page. */
  markAllAsRead(): void {
    this.actionError.set(null);
    this.http.patch<void>(`${NOTIFICATIONS_URL}/read-all`, null).subscribe({
      next: () => {
        this.notifications.update((list) => list.map((item) => ({ ...item, isRead: true })));
        this.refreshUnreadCount();
      },
      error: (error: unknown) => this.actionError.set(describeAdminHttpError(error, 'mark all notifications as read')),
    });
  }

  private markRead(ids: string[]): void {
    this.actionError.set(null);
    const requests: Observable<string>[] = ids.map((id) =>
      this.http.patch<void>(`${NOTIFICATIONS_URL}/${encodeURIComponent(id)}/read`, null).pipe(map(() => id)),
    );
    forkJoin(requests).subscribe({
      next: (done) => {
        const idSet = new Set(done);
        this.notifications.update((list) => list.map((item) => (idSet.has(item.id) ? { ...item, isRead: true } : item)));
        this.refreshUnreadCount();
      },
      error: (error: unknown) => {
        this.actionError.set(describeAdminHttpError(error, 'mark the notification as read'));
        // Some requests may have succeeded; reload so the page and bell match the server.
        this.loadNotifications();
      },
    });
  }

  refreshUnreadCount(): void {
    this.http.get<{ count: number }>(`${NOTIFICATIONS_URL}/unread-count`).pipe(timeout({ first: 12000 })).subscribe({
      next: (body) => {
        const count = body?.count;
        if (typeof count !== 'number' || !Number.isInteger(count) || count < 0) {
          this.apiUnreadCount.set(null);
          this.unreadCountUnavailable.set(true);
          this.unreadCountState.set('error');
          return;
        }
        this.apiUnreadCount.set(count);
        this.unreadCountUnavailable.set(false);
        this.unreadCountState.set('success');
      },
      error: () => {
        this.apiUnreadCount.set(null);
        this.unreadCountUnavailable.set(true);
        this.unreadCountState.set('error');
      },
    });
  }
}
