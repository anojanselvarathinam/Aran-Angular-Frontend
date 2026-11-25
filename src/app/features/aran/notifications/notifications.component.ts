import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import {
  AdminNotification,
  NotificationCategoryFilter,
  NotificationPriorityFilter,
  NotificationStatusFilter,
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

  // Filter signals
  readonly selectedCategory = signal<NotificationCategoryFilter>('all');
  readonly selectedStatus = signal<NotificationStatusFilter>('all');
  readonly selectedPriority = signal<NotificationPriorityFilter>('all');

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
    const status = this.selectedStatus();
    const priority = this.selectedPriority();

    return list.filter((item) => {
      // Category filter
      if (cat !== 'all' && item.category !== cat) {
        return false;
      }
      // Status filter
      if (status === 'unread' && item.isRead) {
        return false;
      }
      if (status === 'read' && !item.isRead) {
        return false;
      }
      // Priority filter
      if (priority !== 'all' && item.priority !== priority) {
        return false;
      }
      return true;
    });
  });

  readonly filteredCount = computed(() => this.filteredNotifications().length);

  readonly visibleUnreadCount = computed(
    () => this.filteredNotifications().filter((n) => !n.isRead).length
  );

  setCategory(cat: NotificationCategoryFilter): void {
    this.selectedCategory.set(cat);
  }

  setStatus(status: NotificationStatusFilter): void {
    this.selectedStatus.set(status);
  }

  setPriority(priority: NotificationPriorityFilter): void {
    this.selectedPriority.set(priority);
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
    this.selectedStatus.set('all');
    this.selectedPriority.set('all');
  }
}
