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

  // Filtered and ordered notification list (important items first, preserving original group order)
  readonly filteredNotifications = computed<AdminNotification[]>(() => {
    const list = this.notificationService.notifications();
    const cat = this.selectedCategory();
    const filtered = cat === 'all' ? list : list.filter((item) => item.category === cat);

    const important = filtered.filter((item) => item.isImportant);
    const regular = filtered.filter((item) => !item.isImportant);
    return [...important, ...regular];
  });

  setCategory(cat: NotificationCategoryFilter): void {
    this.selectedCategory.set(cat);
  }

  markAsRead(id: string): void {
    this.notificationService.markAsRead(id);
  }

  markAsImportant(id: string): void {
    this.notificationService.markAsImportant(id);
  }

  removeImportance(id: string): void {
    this.notificationService.removeImportance(id);
  }

  resetFilters(): void {
    this.selectedCategory.set('all');
  }
}
