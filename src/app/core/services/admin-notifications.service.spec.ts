import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminNotificationService, parseNotification } from './admin-notifications.service';

const URL = '/api/notifications';

// NotificationResponse as the server serialises it.
function serverNotification(id: string, extra: Record<string, unknown> = {}) {
  return {
    notificationId: id, module: 'NearFix', title: `Title ${id}`, message: `Message ${id}`,
    notificationType: 'NearFixBookingRequested', referenceId: '11111111-2222-3333-4444-555566667777',
    isRead: false, readAt: null, createdAt: '2026-12-10T08:00:00Z',
    ...extra,
  };
}

describe('AdminNotificationService (live inbox)', () => {
  let service: AdminNotificationService;
  let http: HttpTestingController;

  const flushCount = (count: number) => http.expectOne(`${URL}/unread-count`).flush({ count });

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AdminNotificationService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the unread count from the server on creation', () => {
    expect(service.unreadCountState()).toBe('loading');
    flushCount(4);
    expect(service.unreadCount()).toBe(4);
    expect(service.unreadCountState()).toBe('success');
  });

  it('marks the count unavailable on error or an invalid count', () => {
    http.expectOne(`${URL}/unread-count`).flush({}, { status: 500, statusText: 'Error' });
    expect(service.unreadCountUnavailable()).toBe(true);
    service.refreshUnreadCount();
    http.expectOne(`${URL}/unread-count`).flush({ count: 'x' });
    expect(service.unreadCountState()).toBe('error');
  });

  it('loads the newest page with the server total and starts with no fabricated notifications', () => {
    flushCount(1);
    expect(service.notifications()).toEqual([]);
    service.loadNotifications();
    const req = http.expectOne((r) => r.url === URL);
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('pageSize')).toBe('100');
    req.flush({ items: [serverNotification('a'), serverNotification('b', { module: 'Shared', isRead: true })], page: 1, pageSize: 100, totalCount: 140 });
    flushCount(1);
    expect(service.listState()).toBe('loaded');
    expect(service.totalCount()).toBe(140);
    expect(service.notifications().map((n) => n.category)).toEqual(['NearFix', 'Platform']);
  });

  it('maps server fields without inventing priority, review flags or routes', () => {
    flushCount(0);
    const n = parseNotification(serverNotification('a', { module: 'RescueLink', notificationType: 'RequestUpdated' }));
    expect(n.category).toBe('RescueLink LK');
    expect(n.priority).toBe('Normal');
    expect(n.requiresReview).toBe(false);
    expect(n.targetRoute).toBeUndefined();
    expect(n.relatedRecordId).toBe('…66667777');
    expect(() => parseNotification(serverNotification('a', { module: 'Other' }))).toThrow();
  });

  it('marks one notification read on the server, then updates the list and count', () => {
    flushCount(2);
    service.loadNotifications();
    http.expectOne((r) => r.url === URL).flush({ items: [serverNotification('a'), serverNotification('b')], page: 1, pageSize: 100, totalCount: 2 });
    flushCount(2);

    service.markAsRead('a');
    expect(service.notifications().find((n) => n.id === 'a')!.isRead).toBe(false);
    const patch = http.expectOne(`${URL}/a/read`);
    expect(patch.request.method).toBe('PATCH');
    patch.flush(null, { status: 204, statusText: 'No Content' });
    flushCount(1);
    expect(service.notifications().find((n) => n.id === 'a')!.isRead).toBe(true);
    expect(service.unreadCount()).toBe(1);
  });

  it('marks several notifications with one PATCH each and reloads after a failure', () => {
    flushCount(2);
    service.markMultipleAsRead(['a', 'b']);
    http.expectOne(`${URL}/a/read`).flush(null, { status: 204, statusText: 'No Content' });
    http.expectOne(`${URL}/b/read`).flush({}, { status: 404, statusText: 'Not Found' });
    expect(service.actionError()).toContain('not found');
    http.expectOne((r) => r.url === URL).flush({ items: [], page: 1, pageSize: 100, totalCount: 0 });
    flushCount(1);
  });

  it('marks all read with PATCH read-all', () => {
    flushCount(3);
    service.markAllAsRead();
    const req = http.expectOne(`${URL}/read-all`);
    expect(req.request.method).toBe('PATCH');
    req.flush(null, { status: 204, statusText: 'No Content' });
    flushCount(0);
    expect(service.unreadCount()).toBe(0);
  });

  it('reports a list error instead of an empty inbox', () => {
    flushCount(0);
    service.loadNotifications();
    http.expectOne((r) => r.url === URL).flush({}, { status: 503, statusText: 'Unavailable' });
    flushCount(0);
    expect(service.listState()).toBe('error');
    expect(service.listError()).toBeTruthy();
  });
});
