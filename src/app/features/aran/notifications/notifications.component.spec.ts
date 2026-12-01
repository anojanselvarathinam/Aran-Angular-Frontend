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

  // 4. Category Filters (All, NearFix, RescueLink LK) & Removed Controls
  it('should remove Platform tab, Mark Visible as Read button, and Mark as unread actions while keeping Platform items under All', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('[data-testid="tab-category-all"]')).not.toBeNull();
    expect(compiled.querySelector('[data-testid="tab-category-nearfix"]')).not.toBeNull();
    expect(compiled.querySelector('[data-testid="tab-category-rescuelink"]')).not.toBeNull();
    expect(compiled.querySelector('[data-testid="tab-category-platform"]')).toBeNull();
    expect(compiled.querySelector('[data-testid="mark-all-visible-read-btn"]')).toBeNull();
    expect(compiled.textContent).not.toContain('Mark as unread');

    // Platform items remain accessible under All
    expect(component.filteredNotifications().length).toBe(12);
    expect(component.filteredNotifications().some((n) => n.category === 'Platform')).toBe(true);
    expect(compiled.querySelector('[data-testid="notification-row-PL-301"]')).not.toBeNull();
  });

  it('should filter notifications by NearFix and RescueLink LK categories', () => {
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

    // Back to All (includes Platform)
    component.setCategory('all');
    fixture.detectChanges();
    expect(component.filteredNotifications().length).toBe(12);
  });

  it('should not render Status or Priority filter controls in the simplified toolbar', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('[data-testid="filter-status-all"]')).toBeNull();
    expect(compiled.querySelector('[data-testid="filter-priority-all"]')).toBeNull();
  });

  // 7. Mark as Read, Mark as Important, Remove Importance & Ordering
  it('should mark an unread notification as read, update counts, and then allow marking and removing importance', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const unreadBefore = component.unreadCount();
    const reviewBefore = component.requiresReviewCount();
    const highBefore = component.highPriorityCount();

    const markReadBtn = compiled.querySelector('[data-testid="mark-read-btn-NF-101"]') as HTMLButtonElement;
    expect(markReadBtn).not.toBeNull();
    expect(compiled.querySelector('[data-testid="mark-important-btn-NF-101"]')).toBeNull();

    markReadBtn.click();
    fixture.detectChanges();

    expect(component.unreadCount()).toBe(unreadBefore - 1);
    expect(compiled.querySelector('[data-testid="mark-read-btn-NF-101"]')).toBeNull();
    expect(compiled.textContent).not.toContain('Mark as unread');

    // Now read: Mark as important is shown
    const markImportantBtn = compiled.querySelector('[data-testid="mark-important-btn-NF-101"]') as HTMLButtonElement;
    expect(markImportantBtn).not.toBeNull();
    markImportantBtn.click();
    fixture.detectChanges();

    // Unread, requiresReview, and highPriority remain unchanged by importance toggle
    expect(component.unreadCount()).toBe(unreadBefore - 1);
    expect(component.requiresReviewCount()).toBe(reviewBefore);
    expect(component.highPriorityCount()).toBe(highBefore);

    const nf101Row = compiled.querySelector('[data-testid="notification-row-NF-101"]') as HTMLElement;
    expect(nf101Row.classList.contains('admin-notification-important')).toBe(true);
    expect(compiled.querySelector('[data-testid="important-badge-NF-101"]')?.textContent?.trim()).toBe('Important');

    // Remove importance
    const removeImportantBtn = compiled.querySelector('[data-testid="remove-importance-btn-NF-101"]') as HTMLButtonElement;
    expect(removeImportantBtn).not.toBeNull();
    removeImportantBtn.click();
    fixture.detectChanges();

    expect(nf101Row.classList.contains('admin-notification-important')).toBe(false);
    expect(compiled.querySelector('[data-testid="important-badge-NF-101"]')).toBeNull();
    expect(compiled.querySelector('[data-testid="mark-important-btn-NF-101"]')).not.toBeNull();
  });

  it('should place important notifications at the top within each filter and restore original order when removed', () => {
    const originalIds = component.filteredNotifications().map((n) => n.id);
    const nf103Idx = originalIds.indexOf('NF-103');
    const pl303Idx = originalIds.indexOf('PL-303');
    expect(nf103Idx).toBeGreaterThan(0);
    expect(pl303Idx).toBeGreaterThan(nf103Idx);

    component.markAsImportant('PL-303');
    component.markAsImportant('NF-103');
    fixture.detectChanges();

    // Both important items appear first, preserving original relative order (NF-103 before PL-303)
    const orderedIds = component.filteredNotifications().map((n) => n.id);
    expect(orderedIds.slice(0, 2)).toEqual(['NF-103', 'PL-303']);
    expect(orderedIds.length).toBe(12);

    // Preserve importance and ordering across filter changes
    component.setCategory('NearFix');
    fixture.detectChanges();
    expect(component.filteredNotifications()[0].id).toBe('NF-103');
    expect(component.filteredNotifications().length).toBe(4);

    component.setCategory('all');
    fixture.detectChanges();
    expect(component.filteredNotifications().slice(0, 2).map((n) => n.id)).toEqual(['NF-103', 'PL-303']);

    // Removing importance restores original position
    component.removeImportance('NF-103');
    component.removeImportance('PL-303');
    fixture.detectChanges();
    expect(component.filteredNotifications().map((n) => n.id)).toEqual(originalIds);
  });

  // 9. Empty State
  it('should display the empty state message and button when no records are available', () => {
    component.setCategory('NearFix');
    component.notificationService.notifications.set([]);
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
