import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ToastService } from './toast.service';
import { AdminNotificationService } from './admin-notifications.service';

describe('ToastService', () => {
  let service: ToastService;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [ToastService, AdminNotificationService],
    });
    service = TestBed.inject(ToastService);
  });

  afterEach(() => {
    service.clear();
    vi.useRealTimers();
  });

  it('should create success, error, warning, and info toasts', () => {
    service.success('Saved successfully', 'Saved');
    service.error('Operation failed', 'Error');
    service.warning('Check configuration', 'Warning');
    service.info('Preferences updated', 'Info');

    const toasts = service.toasts();
    expect(toasts.length).toBe(4);
    expect(toasts.map((t) => t.type)).toEqual(['success', 'error', 'warning', 'info']);
    expect(toasts[0].title).toBe('Saved');
    expect(toasts[0].message).toBe('Saved successfully');
  });

  it('should keep critical error messages available longer than standard info/success toasts', () => {
    service.info('Info notice');
    service.warning('Warning notice');
    service.error('Critical error notice');

    // After 4000ms, info is dismissed but warning and error remain
    vi.advanceTimersByTime(4000);
    expect(service.toasts().map((t) => t.type)).toEqual(['warning', 'error']);

    // After another 2000ms (6000ms total), warning is dismissed but error remains
    vi.advanceTimersByTime(2000);
    expect(service.toasts().map((t) => t.type)).toEqual(['error']);

    // After another 2000ms (8000ms total), error is dismissed
    vi.advanceTimersByTime(2000);
    expect(service.toasts().length).toBe(0);
  });

  it('should manually dismiss a specific toast and support dismissLatest and clear', () => {
    const id1 = service.info('First');
    const id2 = service.success('Second');
    service.warning('Third');

    service.dismiss(id1);
    expect(service.toasts().length).toBe(2);
    expect(service.toasts().some((t) => t.id === id1)).toBe(false);

    service.dismissLatest();
    expect(service.toasts().length).toBe(1);
    expect(service.toasts()[0].id).toBe(id2);

    service.clear();
    expect(service.toasts().length).toBe(0);
  });

  it('should cap visible toasts to 5 to avoid covering workspace controls', () => {
    for (let i = 1; i <= 7; i++) {
      service.info(`Message ${i}`);
    }

    const toasts = service.toasts();
    expect(toasts.length).toBe(5);
    expect(toasts[0].message).toBe('Message 3');
    expect(toasts[4].message).toBe('Message 7');
  });

  it('should remain completely separate from AdminNotificationService unread counts', () => {
    const adminNotifications = TestBed.inject(AdminNotificationService);
    const initialUnread = adminNotifications.unreadCount();

    service.success('Local preference saved');
    service.error('Local validation error');

    expect(adminNotifications.unreadCount()).toBe(initialUnread);
  });
});
