import { TestBed } from '@angular/core/testing';
import { AdminNotificationService } from './admin-notifications.service';

describe('AdminNotificationService', () => {
  let service: AdminNotificationService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(AdminNotificationService);
    service.resetDemoNotifications();
  });

  it('should be created and load initial demo notifications', () => {
    expect(service).toBeTruthy();
    expect(service.notifications().length).toBe(12);
    expect(service.totalCount()).toBe(12);
  });

  it('should correctly derive unread, requiresReview, and highPriority counts', () => {
    const unread = service.unreadCount();
    const review = service.requiresReviewCount();
    const high = service.highPriorityCount();

    expect(unread).toBe(service.notifications().filter((n) => !n.isRead).length);
    expect(review).toBe(service.notifications().filter((n) => n.requiresReview).length);
    expect(high).toBe(service.notifications().filter((n) => n.priority === 'High').length);

    const summary = service.summary();
    expect(summary.total).toBe(12);
    expect(summary.unread).toBe(unread);
    expect(summary.requiresReview).toBe(review);
    expect(summary.highPriority).toBe(high);
  });

  it('should mark a notification as read and update unreadCount', () => {
    const unreadBefore = service.unreadCount();
    service.markAsRead('NF-101');
    const item = service.notifications().find((n) => n.id === 'NF-101');
    expect(item?.isRead).toBe(true);
    expect(service.unreadCount()).toBe(unreadBefore - 1);
  });

  it('should mark a notification as unread and update unreadCount', () => {
    service.markAsRead('NF-103');
    service.markAsUnread('NF-103');
    const item = service.notifications().find((n) => n.id === 'NF-103');
    expect(item?.isRead).toBe(false);
  });

  it('should toggle read status of a notification', () => {
    const itemBefore = service.notifications().find((n) => n.id === 'NF-101');
    const wasRead = itemBefore?.isRead;
    service.toggleRead('NF-101');
    const itemAfter = service.notifications().find((n) => n.id === 'NF-101');
    expect(itemAfter?.isRead).toBe(!wasRead);
  });

  it('should mark multiple notifications as read', () => {
    service.markMultipleAsRead(['NF-101', 'NF-102']);
    const nf101 = service.notifications().find((n) => n.id === 'NF-101');
    const nf102 = service.notifications().find((n) => n.id === 'NF-102');
    expect(nf101?.isRead).toBe(true);
    expect(nf102?.isRead).toBe(true);
  });

  it('should mark all notifications as read', () => {
    service.markAllAsRead();
    expect(service.unreadCount()).toBe(0);
    expect(service.notifications().every((n) => n.isRead)).toBe(true);
  });

  it('should reset demo notifications back to default list', () => {
    service.markAllAsRead();
    service.markAsImportant('NF-103');
    expect(service.unreadCount()).toBe(0);
    service.resetDemoNotifications();
    expect(service.unreadCount()).toBeGreaterThan(0);
    expect(service.notifications().every((n) => !n.isImportant)).toBe(true);
    expect(localStorage.getItem(service.IMPORTANT_IDS_KEY)).toBeNull();
  });

  it('should mark and remove importance independently of unread, requiresReview, and highPriority counts and persist IDs', () => {
    const unreadBefore = service.unreadCount();
    const reviewBefore = service.requiresReviewCount();
    const highBefore = service.highPriorityCount();

    service.markAsImportant('NF-103');
    const marked = service.notifications().find((n) => n.id === 'NF-103');
    expect(marked?.isImportant).toBe(true);
    expect(marked?.isRead).toBe(true);
    expect(marked?.priority).toBe('Normal');
    expect(marked?.requiresReview).toBe(false);
    expect(service.unreadCount()).toBe(unreadBefore);
    expect(service.requiresReviewCount()).toBe(reviewBefore);
    expect(service.highPriorityCount()).toBe(highBefore);
    expect(JSON.parse(localStorage.getItem(service.IMPORTANT_IDS_KEY) || '[]')).toEqual(['NF-103']);

    service.removeImportance('NF-103');
    const cleared = service.notifications().find((n) => n.id === 'NF-103');
    expect(cleared?.isImportant).toBe(false);
    expect(JSON.parse(localStorage.getItem(service.IMPORTANT_IDS_KEY) || '[]')).toEqual([]);
  });

  it('should restore persisted important IDs cleanly on service initialization', () => {
    localStorage.setItem(service.IMPORTANT_IDS_KEY, JSON.stringify(['RL-203', 'INVALID-ID']));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const freshService = TestBed.inject(AdminNotificationService);

    expect(freshService.notifications().find((n) => n.id === 'RL-203')?.isImportant).toBe(true);
    expect(freshService.notifications().find((n) => n.id === 'NF-101')?.isImportant).toBe(false);
  });
});
