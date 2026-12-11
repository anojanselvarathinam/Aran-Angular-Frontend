import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import {
  AdminNotification,
  NotificationCategoryFilter,
} from './notifications.model';
import { AdminNotificationService, NOTIFICATION_PAGE_SIZE } from '../../../core/services/admin-notifications.service';
import { ThemeSettingsService } from '../../../core/services/theme-settings.service';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './notifications.component.html',
  styleUrl: './notifications.component.css',
})
export class NotificationsComponent implements OnInit {
  readonly notificationService = inject(AdminNotificationService);
  readonly themeService = inject(ThemeSettingsService);

  // Filter signal
  readonly selectedCategory = signal<NotificationCategoryFilter>('all');

  // Summary counts
  readonly totalCount = this.notificationService.totalCount;
  readonly unreadCount = this.notificationService.unreadCount;
  readonly listState = this.notificationService.listState;
  readonly listError = this.notificationService.listError;
  readonly actionError = this.notificationService.actionError;
  readonly pageSize = NOTIFICATION_PAGE_SIZE;

  ngOnInit(): void {
    this.notificationService.loadNotifications();
  }

  reload(): void {
    this.notificationService.loadNotifications();
  }

  /** Total from the server, not the length of the loaded page. */
  totalLabel(): string {
    const state = this.listState();
    if (state === 'loading' || state === 'idle') return '…';
    return state === 'loaded' ? String(this.totalCount()) : 'N/A';
  }

  unreadLabel(): string {
    const state = this.notificationService.unreadCountState();
    if (state === 'loading') return '…';
    return state === 'success' ? String(this.unreadCount()) : 'N/A';
  }

  // Category counts
  readonly allCategoryCount = computed(
    () => this.notificationService.notifications().length
  );
  readonly nearfixCategoryCount = computed(
    () =>
      this.notificationService
        .notifications()
        .filter((n) => n.category === 'NearFix').length
  );
  readonly rescuelinkCategoryCount = computed(
    () =>
      this.notificationService
        .notifications()
        .filter((n) => n.category === 'RescueLink LK').length
  );
  readonly platformCategoryCount = computed(
    () =>
      this.notificationService
        .notifications()
        .filter((n) => n.category === 'Platform').length
  );

  // Filtered notification list
  readonly filteredNotifications = computed<AdminNotification[]>(() => {
    const list = this.notificationService.notifications();
    const cat = this.selectedCategory();

    if (cat === 'all') {
      return list;
    }
    return list.filter((item) => item.category === cat);
  });

  readonly filteredCount = computed(() => this.filteredNotifications().length);

  readonly visibleUnreadCount = computed(
    () => this.filteredNotifications().filter((n) => !n.isRead).length
  );

  setCategory(cat: NotificationCategoryFilter): void {
    this.selectedCategory.set(cat);
  }

  markAsRead(id: string): void {
    this.notificationService.markAsRead(id);
  }

  /** The server can mark as read only; there is no mark-as-unread endpoint. */
  toggleReadStatus(id: string): void {
    const item = this.notificationService.notifications().find((n) => n.id === id);
    if (item && !item.isRead) this.notificationService.markAsRead(id);
  }

  markAllVisibleAsRead(): void {
    const visibleIds = this.filteredNotifications()
      .filter((n) => !n.isRead)
      .map((n) => n.id);
    if (visibleIds.length > 0) {
      this.notificationService.markMultipleAsRead(visibleIds);
    }
  }

  resetFilters(): void {
    this.selectedCategory.set('all');
  }
}
