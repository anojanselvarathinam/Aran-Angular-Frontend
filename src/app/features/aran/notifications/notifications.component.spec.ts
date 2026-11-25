import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { NotificationsComponent } from './notifications.component';
import { AdminNotificationService } from '../../../core/services/admin-notifications.service';
import { ThemeSettingsService } from '../../../core/services/theme-settings.service';

describe('NotificationsComponent', () => {
  let component: NotificationsComponent;
  let fixture: ComponentFixture<NotificationsComponent>;
  let notificationService: AdminNotificationService;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NotificationsComponent],
      providers: [
        provideRouter([
          { path: 'admin-preview/administration/notifications', component: NotificationsComponent },
          { path: 'admin-preview/rescuelink/sos-monitoring', component: NotificationsComponent },
          { path: 'admin-preview/rescuelink/relief-requests', component: NotificationsComponent },
          { path: 'admin-preview/nearfix/providers', component: NotificationsComponent },
          { path: 'admin-preview/nearfix/bookings', component: NotificationsComponent },
          { path: 'admin-preview/administration/complaints-disputes', component: NotificationsComponent },
        ]),
        AdminNotificationService,
        ThemeSettingsService,
      ],
    }).compileComponents();

    notificationService = TestBed.inject(AdminNotificationService);
    notificationService.resetDemoNotifications();
    router = TestBed.inject(Router);

    fixture = TestBed.createComponent(NotificationsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    notificationService.resetDemoNotifications();
  });

  // 1. Component Creation
  it('should create the notifications component', () => {
    expect(component).toBeTruthy();
  });

  // 2. Correct Display of Simulated Records
  it('should display the simulated notifications list and header badge', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const headerTitle = compiled.querySelector('h1')?.textContent;
    expect(headerTitle).toContain('Notifications');

    const badge = compiled.textContent;
    expect(badge).toContain('Simulated data · Admin preview');

    const rows = compiled.querySelectorAll('article[data-testid^="notification-row-"]');
    expect(rows.length).toBe(12);
  });

  // 3. Summary Counts
  it('should correctly derive and display summary KPI counts', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const totalEl = compiled.querySelector('[data-testid="kpi-total-notifications"]');
    const unreadEl = compiled.querySelector('[data-testid="kpi-unread-notifications"]');
    const reviewEl = compiled.querySelector('[data-testid="kpi-requires-review"]');
    const highEl = compiled.querySelector('[data-testid="kpi-high-priority"]');

    expect(totalEl?.textContent?.trim()).toBe('12');
    expect(unreadEl?.textContent?.trim()).toBe(component.unreadCount().toString());
    expect(reviewEl?.textContent?.trim()).toBe(component.requiresReviewCount().toString());
    expect(highEl?.textContent?.trim()).toBe(component.highPriorityCount().toString());
  });

  // 4. Category Filters
  it('should filter notifications by category (NearFix, RescueLink LK, Platform)', () => {
    // Select NearFix
    component.setCategory('NearFix');
    fixture.detectChanges();
    expect(component.filteredNotifications().every((n) => n.category === 'NearFix')).toBe(true);
    expect(component.filteredNotifications().length).toBe(4);

    // Select RescueLink LK
    component.setCategory('RescueLink LK');
    fixture.detectChanges();
    expect(component.filteredNotifications().every((n) => n.category === 'RescueLink LK')).toBe(true);
    expect(component.filteredNotifications().length).toBe(5);

    // Select Platform
    component.setCategory('Platform');
    fixture.detectChanges();
    expect(component.filteredNotifications().every((n) => n.category === 'Platform')).toBe(true);
    expect(component.filteredNotifications().length).toBe(3);

    // Back to All
    component.setCategory('all');
    fixture.detectChanges();
    expect(component.filteredNotifications().length).toBe(12);
  });

  // 5. Read/Unread Filters
  it('should filter notifications by read/unread status', () => {
    // Filter unread
    component.setStatus('unread');
    fixture.detectChanges();
    expect(component.filteredNotifications().every((n) => !n.isRead)).toBe(true);
    expect(component.filteredNotifications().length).toBe(component.unreadCount());

    // Filter read
    component.setStatus('read');
    fixture.detectChanges();
    expect(component.filteredNotifications().every((n) => n.isRead)).toBe(true);
    expect(component.filteredNotifications().length).toBe(12 - component.unreadCount());

    // All
    component.setStatus('all');
    fixture.detectChanges();
    expect(component.filteredNotifications().length).toBe(12);
  });

  // 6. Priority Filters
  it('should filter notifications by priority (High, Normal)', () => {
    // Filter High
    component.setPriority('High');
    fixture.detectChanges();
    expect(component.filteredNotifications().every((n) => n.priority === 'High')).toBe(true);
    expect(component.filteredNotifications().length).toBe(component.highPriorityCount());

    // Filter Normal
    component.setPriority('Normal');
    fixture.detectChanges();
    expect(component.filteredNotifications().every((n) => n.priority === 'Normal')).toBe(true);

    // All priorities
    component.setPriority('all');
    fixture.detectChanges();
    expect(component.filteredNotifications().length).toBe(12);
  });

  // 7. Mark as Read and Toggle Status
  it('should mark an unread notification as read and update summary counts', () => {
    const unreadBefore = component.unreadCount();
    const targetItem = component.notificationService.notifications().find((n) => !n.isRead);
    expect(targetItem).toBeTruthy();

    if (targetItem) {
      component.markAsRead(targetItem.id);
      fixture.detectChanges();

      const updated = component.notificationService.notifications().find((n) => n.id === targetItem.id);
      expect(updated?.isRead).toBe(true);
      expect(component.unreadCount()).toBe(unreadBefore - 1);
    }
  });

  it('should toggle read status when toggle button is clicked', () => {
    const item = component.filteredNotifications()[0];
    const initialStatus = item.isRead;

    component.toggleReadStatus(item.id);
    fixture.detectChanges();

    const toggled = component.notificationService.notifications().find((n) => n.id === item.id);
    expect(toggled?.isRead).toBe(!initialStatus);
  });

  // 8. Mark Visible as Read
  it('should mark all visible notifications as read when action button is triggered', () => {
    // Filter to NearFix category
    component.setCategory('NearFix');
    fixture.detectChanges();

    const nearfixUnreadBefore = component.visibleUnreadCount();
    expect(nearfixUnreadBefore).toBeGreaterThan(0);

    component.markAllVisibleAsRead();
    fixture.detectChanges();

    expect(component.visibleUnreadCount()).toBe(0);
    expect(component.filteredNotifications().every((n) => n.isRead)).toBe(true);
  });

  // 9. Empty State
  it('should display the empty state message and button when no records match filters', () => {
    // Set a combination with no matches: Platform + Read + High (all Platform High are unread)
    // First verify Platform + High
    component.setCategory('Platform');
    component.setPriority('High');
    component.setStatus('read');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const emptyState = compiled.querySelector('[data-testid="empty-state"]');
    expect(emptyState).not.toBeNull();
    expect(emptyState?.textContent).toContain('No notifications match selected filters');

    // Click Reset Filters in empty state
    const resetBtn = compiled.querySelector('[data-testid="reset-filters-btn"]') as HTMLButtonElement;
    expect(resetBtn).not.toBeNull();
    resetBtn.click();
    fixture.detectChanges();

    expect(component.selectedCategory()).toBe('all');
    expect(component.selectedStatus()).toBe('all');
    expect(component.selectedPriority()).toBe('all');
    expect(component.filteredNotifications().length).toBe(12);
  });

  // 10. Safe Navigation Links
  it('should provide safe router links to confirmed admin destinations', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const sosRow = compiled.querySelector('[data-testid="notification-row-RL-201"]');
    expect(sosRow).not.toBeNull();

    const sosLink = sosRow?.querySelector('a[href*="rescuelink/sos-monitoring"]');
    expect(sosLink).not.toBeNull();
  });

  // 11. Correct Safety Wording for RescueLink LK SOS Status
  it('should enforce humanitarian safety wording: server acknowledgment is not rescue dispatch', () => {
    const sosNotification = component.notificationService
      .notifications()
      .find((n) => n.id === 'RL-201');

    expect(sosNotification).toBeTruthy();
    expect(sosNotification?.title).toContain('acknowledged by server');
    expect(sosNotification?.title).toContain('awaiting human review');
    expect(sosNotification?.description).toContain('Server receipt does not confirm rescue dispatch');
    expect(sosNotification?.description).not.toContain('team dispatched');
  });

  // 12. Correct Humanitarian Safety Wording for Emergency and Relief
  it('should not contain subscription, paid listing, or commission for commercial NearFix notifications', () => {
    const nearfixNotifs = component.notificationService
      .notifications()
      .filter((n) => n.category === 'NearFix');

    for (const notif of nearfixNotifs) {
      expect(notif.description.toLowerCase()).not.toContain('subscription');
      expect(notif.description.toLowerCase()).not.toContain('paid listing');
      expect(notif.description.toLowerCase()).not.toContain('sponsored');
      expect(notif.description.toLowerCase()).not.toContain('commission');
    }
  });

  // 13. Platform Role-Change Safety Wording
  it('should ensure platform role-change request does not claim elevated access was already granted', () => {
    const roleNotif = component.notificationService
      .notifications()
      .find((n) => n.id === 'PL-301');

    expect(roleNotif).toBeTruthy();
    expect(roleNotif?.description).toContain('Access not granted');
    expect(roleNotif?.description).toContain('pending Super Admin verification');
  });
});
