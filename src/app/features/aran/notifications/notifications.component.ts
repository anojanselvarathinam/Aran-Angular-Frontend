import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import {
  AdminNotification,
  NotificationCategoryFilter,
} from './notifications.model';
import { AdminNotificationService } from '../../../core/services/admin-notifications.service';
import { ThemeSettingsService } from '../../../core/services/theme-settings.service';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './notifications.component.html',
  styleUrl: './notifications.component.css',
})
export class NotificationsComponent {
  readonly notificationService = inject(AdminNotificationService);
  readonly themeService = inject(ThemeSettingsService);

  // Filter signal
  readonly selectedCategory = signal<NotificationCategoryFilter>('all');

  // Summary counts
  readonly totalCount = this.notificationService.totalCount;
  readonly unreadCount = this.notificationService.unreadCount;
  readonly requiresReviewCount = this.notificationService.requiresReviewCount;
  readonly highPriorityCount = this.notificationService.highPriorityCount;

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

  markAsUnread(id: string): void {
    this.notificationService.markAsUnread(id);
  }

  toggleReadStatus(id: string): void {
    this.notificationService.toggleRead(id);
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
