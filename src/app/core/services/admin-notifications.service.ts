import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { timeout } from 'rxjs/operators';
import { API_BASE } from '../config/api.config';
import {
  AdminNotification,
  NotificationSummaryCounts,
} from '../../features/aran/notifications/notifications.model';

export const INITIAL_NOTIFICATIONS: AdminNotification[] = [];

@Injectable({
  providedIn: 'root',
})
export class AdminNotificationService {
  private readonly http = inject(HttpClient);
  private readonly apiUnreadCount = signal<number | null>(null);
  readonly unreadCountUnavailable = signal(false);
  readonly unreadCountState = signal<'loading' | 'success' | 'error'>('loading');
  readonly notifications = signal<AdminNotification[]>([...INITIAL_NOTIFICATIONS]);

  constructor() {
    this.refreshUnreadCount();
  }

  readonly totalCount = computed(() => this.notifications().length);
  readonly unreadCount = computed(() => this.apiUnreadCount() ?? 0);
  readonly requiresReviewCount = computed(
    () => this.notifications().filter((n) => n.requiresReview).length
  );
  readonly highPriorityCount = computed(
    () => this.notifications().filter((n) => n.priority === 'High').length
  );

  readonly summary = computed<NotificationSummaryCounts>(() => ({
    total: this.totalCount(),
    unread: this.unreadCount(),
    requiresReview: this.requiresReviewCount(),
    highPriority: this.highPriorityCount(),
  }));

  markAsRead(id: string): void {
    this.notifications.update((list) =>
      list.map((item) => (item.id === id ? { ...item, isRead: true } : item))
    );
  }

  markAsUnread(id: string): void {
    this.notifications.update((list) =>
      list.map((item) => (item.id === id ? { ...item, isRead: false } : item))
    );
  }

  toggleRead(id: string): void {
    this.notifications.update((list) =>
      list.map((item) =>
        item.id === id ? { ...item, isRead: !item.isRead } : item
      )
    );
  }

  markMultipleAsRead(ids: string[]): void {
    const idSet = new Set(ids);
    this.notifications.update((list) =>
      list.map((item) => (idSet.has(item.id) ? { ...item, isRead: true } : item))
    );
  }

  markAllAsRead(): void {
    this.notifications.update((list) =>
      list.map((item) => ({ ...item, isRead: true }))
    );
  }

  resetDemoNotifications(): void {
    this.notifications.set([...INITIAL_NOTIFICATIONS]);
  }

  private refreshUnreadCount(): void {
    this.http.get<{ count: number }>(`${API_BASE}/notifications/unread-count`).pipe(timeout({ first: 12000 })).subscribe({
      next: ({ count }) => {
        if (!Number.isFinite(count)) {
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
