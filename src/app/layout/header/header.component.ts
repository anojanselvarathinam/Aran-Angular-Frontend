import { Component, EventEmitter, Output, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AdminNotificationService } from '../../core/services/admin-notifications.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './header.component.html',
  styleUrl: './header.component.css',
})
export class HeaderComponent {
  @Output() toggleSidebar = new EventEmitter<void>();

  private notificationService = inject(AdminNotificationService);
  readonly unreadCount = this.notificationService.unreadCount;

  readonly unreadBadgeText = computed(() => {
    const count = this.unreadCount();
    return count > 99 ? '99+' : count.toString();
  });

  readonly notificationAriaLabel = computed(() => {
    const count = this.unreadCount();
    return count > 0 ? `View notifications (${count} unread)` : 'View notifications';
  });

  onToggle(): void {
    this.toggleSidebar.emit();
  }
}

export { HeaderComponent as Header };
