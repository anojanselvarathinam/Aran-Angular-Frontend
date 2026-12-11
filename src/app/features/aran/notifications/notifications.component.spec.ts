import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NotificationsComponent } from './notifications.component';
import { ThemeSettingsService } from '../../../core/services/theme-settings.service';
function serverNotification(id: string, extra: Record<string, unknown> = {}) {
  return {
    notificationId: id, module: 'NearFix', title: `Title ${id}`, message: `Message ${id}`,
    notificationType: 'NearFixBookingRequested', referenceId: null, isRead: false, readAt: null,
    createdAt: '2026-12-10T08:00:00Z', ...extra,
  };
}

const URL = '/api/notifications';

describe('NotificationsComponent (live inbox, mocked HTTP)', () => {
  let component: NotificationsComponent;
  let fixture: ComponentFixture<NotificationsComponent>;
  let http: HttpTestingController;
  let compiled: HTMLElement;

  const byTestId = (id: string) => compiled.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
  const text = (id: string) => byTestId(id)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const flushCounts = (count: number) => http.match(`${URL}/unread-count`).forEach((r) => r.flush({ count }));
  const flushList = (items: unknown[], totalCount = items.length) => {
    http.expectOne((r) => r.url === URL).flush({ items, page: 1, pageSize: 100, totalCount });
    fixture.detectChanges();
  };

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [NotificationsComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), ThemeSettingsService],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(NotificationsComponent);
    component = fixture.componentInstance;
    compiled = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('shows loading, then live notifications with server totals and no demo label', () => {
    expect(byTestId('notifications-loading')).not.toBeNull();
    flushCounts(1);
    flushList([serverNotification('a'), serverNotification('b', { module: 'RescueLink', isRead: true })], 2);
    expect(text('kpi-total-notifications')).toBe('2');
    expect(text('kpi-unread-notifications')).toBe('1');
    expect(text('kpi-requires-review')).toBe('Not available');
    expect(text('kpi-high-priority')).toBe('Not available');
    expect(text('notification-row-a')).toContain('Title a');
    expect(text('notification-row-a')).not.toContain('Normal');
    expect(compiled.textContent).not.toContain('Simulated');
    expect(byTestId('notifications-partial')).toBeNull();
  });

  it('states when only the newest page is shown', () => {
    flushCounts(0);
    flushList([serverNotification('a', { isRead: true })], 250);
    expect(text('kpi-total-notifications')).toBe('250');
    expect(text('notifications-partial')).toContain('latest 1 of 250');
  });

  it('filters loaded notifications by category', () => {
    flushCounts(0);
    flushList([serverNotification('a'), serverNotification('b', { module: 'Shared' }), serverNotification('c', { module: 'RescueLink' })]);
    component.setCategory('Platform');
    fixture.detectChanges();
    expect(byTestId('notification-row-b')).not.toBeNull();
    expect(byTestId('notification-row-a')).toBeNull();
    expect(component.nearfixCategoryCount()).toBe(1);
    expect(component.rescuelinkCategoryCount()).toBe(1);
  });

  it('Mark as read calls the server and updates the row and unread count', () => {
    flushCounts(1);
    flushList([serverNotification('a')]);
    (byTestId('toggle-read-btn-a') as HTMLButtonElement).click();
    http.expectOne(`${URL}/a/read`).flush(null, { status: 204, statusText: 'No Content' });
    flushCounts(0);
    fixture.detectChanges();
    expect(text('notification-row-a')).toContain('Read');
    expect(text('kpi-unread-notifications')).toBe('0');
    const button = byTestId('toggle-read-btn-a') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('Mark as unread (Not available)');
  });

  it('Mark Visible as Read sends one PATCH per visible unread notification', () => {
    flushCounts(3);
    flushList([serverNotification('a'), serverNotification('b', { module: 'Shared' }), serverNotification('c', { isRead: true })]);
    component.setCategory('NearFix');
    fixture.detectChanges();
    (byTestId('mark-all-visible-read-btn') as HTMLButtonElement).click();
    http.expectOne(`${URL}/a/read`).flush(null, { status: 204, statusText: 'No Content' });
    http.expectNone(`${URL}/b/read`);
    flushCounts(2);
    fixture.detectChanges();
    expect((byTestId('mark-all-visible-read-btn') as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows a failed action instead of pretending it succeeded', () => {
    flushCounts(1);
    flushList([serverNotification('a')]);
    component.markAsRead('a');
    http.expectOne(`${URL}/a/read`).flush({}, { status: 403, statusText: 'Forbidden' });
    flushList([serverNotification('a')]);
    flushCounts(1);
    fixture.detectChanges();
    expect(text('notifications-action-error')).toContain('not authorized');
    expect(text('notification-row-a')).toContain('Unread');
  });

  it('shows an empty inbox and a list error with retry', () => {
    flushCounts(0);
    flushList([]);
    expect(text('empty-state')).toContain('No notifications');

    component.reload();
    http.expectOne((r) => r.url === URL).flush({}, { status: 503, statusText: 'Unavailable' });
    flushCounts(0);
    fixture.detectChanges();
    expect(byTestId('notifications-error')).not.toBeNull();
    expect(byTestId('empty-state')).toBeNull();
    expect(text('kpi-total-notifications')).toBe('N/A');
  });

  it('shows N/A for the unread count when the server count fails', () => {
    http.match(`${URL}/unread-count`).forEach((r) => r.flush({}, { status: 500, statusText: 'Error' }));
    flushList([]);
    expect(text('kpi-unread-notifications')).toBe('N/A');
  });
});
