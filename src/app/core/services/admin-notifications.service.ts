import { Injectable, computed, signal } from '@angular/core';
import {
  AdminNotification,
  NotificationSummaryCounts,
} from '../../features/aran/notifications/notifications.model';

export const INITIAL_NOTIFICATIONS: AdminNotification[] = [
  // NearFix Items (4 items)
  {
    id: 'NF-101',
    title: 'Provider credential verification pending review',
    description:
      'Plumbing trade license and national verification documents submitted for provider SP-2031 (Kamal Perera) require administrative document review.',
    category: 'NearFix',
    priority: 'High',
    createdAt: '10 minutes ago',
    timestampIso: '2026-11-23T10:35:00Z',
    isRead: false,
    isImportant: false,
    requiresReview: true,
    relatedRecordId: 'SP-2031',
    targetRoute: '/admin-preview/nearfix/providers',
    iconType: 'provider',
  },
  {
    id: 'NF-102',
    title: 'Workmanship complaint submitted on booking NF-7210',
    description:
      'Customer submitted quality complaint CMP-1041 regarding pipe installation. The complaint is awaiting administrative review',
    category: 'NearFix',
    priority: 'High',
    createdAt: '45 minutes ago',
    timestampIso: '2026-11-23T10:00:00Z',
    isRead: false,
    isImportant: false,
    requiresReview: true,
    relatedRecordId: 'CMP-1041',
    targetRoute: '/admin-preview/administration/complaints-disputes',
    iconType: 'complaint',
  },
  {
    id: 'NF-103',
    title: 'Service booking NF-7212 schedule updated',
    description:
      'Customer requested electrical diagnostic appointment reschedule from morning to afternoon slot. Auto-confirmed with provider SP-1014.',
    category: 'NearFix',
    priority: 'Normal',
    createdAt: '2 hours ago',
    timestampIso: '2026-11-23T08:45:00Z',
    isRead: true,
    isImportant: false,
    requiresReview: false,
    relatedRecordId: 'NF-7212',
    targetRoute: '/admin-preview/nearfix/bookings',
    iconType: 'booking',
  },
  {
    id: 'NF-104',
    title: 'Payment gateway settlement hold flagged',
    description:
      'Simulated payment PAY-8902 requires administrative reconciliation review in connection with dispute CMP-1041. No payment hold or settlement is confirmed.',
    category: 'NearFix',
    priority: 'Normal',
    createdAt: '3 hours ago',
    timestampIso: '2026-11-23T07:30:00Z',
    isRead: false,
    isImportant: false,
    requiresReview: true,
    relatedRecordId: 'PAY-8902',
    targetRoute: '/admin-preview/nearfix/payments',
    iconType: 'payment',
  },

  // RescueLink LK Items (5 items)
  {
    id: 'RL-201',
    title: 'SOS incident SOS-301 acknowledged by server — awaiting human review',
    description:
      'Emergency distress report received by server from Gampaha region (flash flood). Received by server and queued for human operator triage. Server receipt does not confirm rescue dispatch.',
    category: 'RescueLink LK',
    priority: 'High',
    createdAt: '15 minutes ago',
    timestampIso: '2026-11-23T10:30:00Z',
    isRead: false,
    isImportant: false,
    requiresReview: true,
    relatedRecordId: 'SOS-301',
    targetRoute: '/admin-preview/rescuelink/sos-monitoring',
    iconType: 'sos',
  },
  {
    id: 'RL-202',
    title: 'New community relief request REQ-402 pending coordination',
    description:
      'Shelter coordinator requested bulk drinking water (500L) and dry rations for temporary flood refuge. Awaiting volunteer group allocation.',
    category: 'RescueLink LK',
    priority: 'High',
    createdAt: '1 hour ago',
    timestampIso: '2026-11-23T09:30:00Z',
    isRead: false,
    isImportant: false,
    requiresReview: true,
    relatedRecordId: 'REQ-402',
    targetRoute: '/admin-preview/rescuelink/relief-requests',
    iconType: 'relief',
  },
  {
    id: 'RL-203',
    title: 'Volunteer team check-in confirmed for distribution route',
    description:
      'Volunteer cohort VOL-108 checked in at Western Province supply staging hub. Ready for non-emergency ration packing.',
    category: 'RescueLink LK',
    priority: 'Normal',
    createdAt: '4 hours ago',
    timestampIso: '2026-11-23T06:30:00Z',
    isRead: true,
    isImportant: false,
    requiresReview: false,
    relatedRecordId: 'VOL-108',
    targetRoute: '/admin-preview/rescuelink/donors-volunteers',
    iconType: 'volunteer',
  },
  {
    id: 'RL-204',
    title: 'Inventory threshold warning: Medical supplies low at Shelter SHL-04',
    description:
      'First-aid kit inventory at Kelaniya Community Center has reached 15% threshold. Replenishment requested from donor staging cache.',
    category: 'RescueLink LK',
    priority: 'High',
    createdAt: '5 hours ago',
    timestampIso: '2026-11-23T05:15:00Z',
    isRead: false,
    isImportant: false,
    requiresReview: true,
    relatedRecordId: 'SHL-04',
    targetRoute: '/admin-preview/rescuelink/shelters-inventory',
    iconType: 'shelter',
  },
  {
    id: 'RL-205',
    title: 'Relief delivery DEL-503 awaiting recipient shelter confirmation',
    description:
      'Supply delivery DEL-503 of water filtration units arrived at target facility. Handover confirmation pending shelter administrator receipt.',
    category: 'RescueLink LK',
    priority: 'Normal',
    createdAt: '7 hours ago',
    timestampIso: '2026-11-23T03:30:00Z',
    isRead: true,
    isImportant: false,
    requiresReview: true,
    relatedRecordId: 'DEL-503',
    targetRoute: '/admin-preview/rescuelink/relief-requests',
    iconType: 'relief',
  },

  // Platform Administration Items (3 items)
  {
    id: 'PL-301',
    title: 'User role-change request awaiting administrative approval',
    description:
      'Staff user ACC-1044 requested Regional Triage Dispatcher role. Access not granted; pending Super Admin verification and credential review.',
    category: 'Platform',
    priority: 'High',
    createdAt: '25 minutes ago',
    timestampIso: '2026-11-23T10:20:00Z',
    isRead: false,
    isImportant: false,
    requiresReview: true,
    relatedRecordId: 'ACC-1044',
    targetRoute: '/admin-preview/administration/users-approvals',
    iconType: 'user',
  },
  {
    id: 'PL-302',
    title: 'Two-factor authentication compliance audit review required',
    description:
      'Quarterly administrative access review flagged 3 internal staff accounts without mandatory hardware 2FA enrolled. Human review required.',
    category: 'Platform',
    priority: 'Normal',
    createdAt: '6 hours ago',
    timestampIso: '2026-11-23T04:45:00Z',
    isRead: false,
    isImportant: false,
    requiresReview: true,
    relatedRecordId: 'SEC-AUDIT-2026',
    targetRoute: '/admin-preview/administration/settings-audit-logs',
    iconType: 'security',
  },
  {
    id: 'PL-303',
    title: 'Scheduled off-peak maintenance window announced',
    description:
      'Database snapshot and performance tuning scheduled for 02:00–03:00 UTC. Zero downtime expected for emergency distress ingestion.',
    category: 'Platform',
    priority: 'Normal',
    createdAt: '1 day ago',
    timestampIso: '2026-11-22T08:00:00Z',
    isRead: true,
    isImportant: false,
    requiresReview: false,
    relatedRecordId: 'SYS-MAINT-99',
    targetRoute: '/admin-preview/administration/settings-audit-logs',
    iconType: 'system',
  },
];

@Injectable({
  providedIn: 'root',
})
export class AdminNotificationService {
  readonly IMPORTANT_IDS_KEY = 'aran_admin_important_notifications';
  readonly notifications = signal<AdminNotification[]>(this.buildInitialNotifications());

  private buildInitialNotifications(): AdminNotification[] {
    const importantIds = this.loadImportantIds();
    return INITIAL_NOTIFICATIONS.map((item) => ({
      ...item,
      isImportant: importantIds.has(item.id),
    }));
  }

  private loadImportantIds(): Set<string> {
    if (typeof localStorage === 'undefined') return new Set<string>();
    try {
      const raw = localStorage.getItem(this.IMPORTANT_IDS_KEY);
      if (!raw) return new Set<string>();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return new Set<string>();
      const validIds = new Set(INITIAL_NOTIFICATIONS.map((n) => n.id));
      return new Set(parsed.filter((id): id is string => typeof id === 'string' && validIds.has(id)));
    } catch {
      return new Set<string>();
    }
  }

  private saveImportantIds(list: AdminNotification[]): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const ids = list.filter((item) => item.isImportant).map((item) => item.id);
      localStorage.setItem(this.IMPORTANT_IDS_KEY, JSON.stringify(ids));
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  readonly totalCount = computed(() => this.notifications().length);
  readonly unreadCount = computed(
    () => this.notifications().filter((n) => !n.isRead).length
  );
  readonly requiresReviewCount = computed(
    () => this.notifications().filter((n) => n.requiresReview).length
  );
  readonly highPriorityCount = computed(
    () => this.notifications().filter((n) => n.priority === 'High').length
  );

  readonly summary = computed<NotificationSummaryCounts>(() => ({
    total: this.totalCount(),
    unread: this.unreadCount(),
    requiresReview: this.requiresReviewCount(),
    highPriority: this.highPriorityCount(),
  }));

  markAsRead(id: string): void {
    this.notifications.update((list) =>
      list.map((item) => (item.id === id ? { ...item, isRead: true } : item))
    );
  }

  markAsUnread(id: string): void {
    this.notifications.update((list) =>
      list.map((item) => (item.id === id ? { ...item, isRead: false } : item))
    );
  }

  toggleRead(id: string): void {
    this.notifications.update((list) =>
      list.map((item) =>
        item.id === id ? { ...item, isRead: !item.isRead } : item
      )
    );
  }

  markMultipleAsRead(ids: string[]): void {
    const idSet = new Set(ids);
    this.notifications.update((list) =>
      list.map((item) => (idSet.has(item.id) ? { ...item, isRead: true } : item))
    );
  }

  markAllAsRead(): void {
    this.notifications.update((list) =>
      list.map((item) => ({ ...item, isRead: true }))
    );
  }

  markAsImportant(id: string): void {
    this.notifications.update((list) => {
      const updated = list.map((item) =>
        item.id === id ? { ...item, isImportant: true } : item
      );
      this.saveImportantIds(updated);
      return updated;
    });
  }

  removeImportance(id: string): void {
    this.notifications.update((list) => {
      const updated = list.map((item) =>
        item.id === id ? { ...item, isImportant: false } : item
      );
      this.saveImportantIds(updated);
      return updated;
    });
  }

  resetDemoNotifications(): void {
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(this.IMPORTANT_IDS_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    this.notifications.set(INITIAL_NOTIFICATIONS.map((item) => ({ ...item, isImportant: false })));
  }
}
