export type NotificationCategory = 'NearFix' | 'RescueLink LK' | 'Platform';
export type NotificationPriority = 'High' | 'Normal';
export type NotificationCategoryFilter = 'all' | 'NearFix' | 'RescueLink LK';
export type NotificationStatusFilter = 'all' | 'unread' | 'read';
export type NotificationPriorityFilter = 'all' | 'High' | 'Normal';

export type NotificationIconType =
  | 'provider'
  | 'complaint'
  | 'booking'
  | 'payment'
  | 'sos'
  | 'relief'
  | 'volunteer'
  | 'shelter'
  | 'user'
  | 'security'
  | 'system';

export interface AdminNotification {
  id: string;
  title: string;
  description: string;
  category: NotificationCategory;
  priority: NotificationPriority;
  createdAt: string;
  timestampIso: string;
  isRead: boolean;
  isImportant: boolean;
  requiresReview: boolean;
  relatedRecordId?: string;
  targetRoute?: string;
  iconType: NotificationIconType;
}

export interface NotificationSummaryCounts {
  total: number;
  unread: number;
  requiresReview: number;
  highPriority: number;
}
