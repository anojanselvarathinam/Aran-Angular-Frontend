import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ChangeDetectorRef } from '@angular/core';
import { RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, finalize, timeout } from 'rxjs/operators';
import { API_BASE } from '../../core/config/api.config';
import { AdminNotificationService } from '../../core/services/admin-notifications.service';
import { RescueLinkAdminApi, RescueLinkAdminSummary, statusCount } from '../rescuelink/rescuelink-admin-api.service';

export interface KpiCard {
  label: string;
  value: string;
  trend: string;
  trendType: 'neutral' | 'attention' | 'info';
  period: string;
  icon: 'users' | 'bell-alert' | 'calendar' | 'clipboard-check';
  route: string;
  ariaLabel: string;
}
export interface AdminAction {
  title: string;
  description: string;
  count: string;
  severity: 'high' | 'medium' | 'info';
  icon: 'alert-triangle' | 'user' | 'chat' | 'box';
  route: string;
}
export interface ActivityItem {
  id: string;
  title: string;
  module: 'RescueLink LK' | 'NearFix' | 'Platform';
  subtitle: string;
  time: string;
  icon: 'bell' | 'relief' | 'box' | 'tool' | 'chat' | 'user';
  route: string;
}
export interface StatusSegment {
  label: string;
  count: number;
  percentage: number;
  colorClass: string;
  darkColorClass: string;
}

interface NearFixSummary {
  totalCustomers: number;
  totalProviders: number;
  bookingsByStatus: Record<string, number>;
  jobsByStatus: Record<string, number>;
  complaintsByStatus: Record<string, number>;
}
interface SharedDashboardSummary { totalUsers: number; }
interface PageResponse { totalCount: number; }

const unavailable = '-';
const loadingMark = '...';

@Component({
  selector: 'app-dashboard-overview',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './dashboard-overview.component.html',
  styleUrl: './dashboard-overview.component.css',
})
export class DashboardOverviewComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly notificationService = inject(AdminNotificationService);
  private readonly rescueLinkApi = inject(RescueLinkAdminApi);
  private pendingRequests = 0;
  loading = true;
  nearFixError = false;
  approvalsError = false;
  usersError = false;
  rescueLinkError = false;
  reliefTotal: number | null = null;
  activeAlerts: number | null = null;
  totalBookings: number | null = null;
  providerCount: number | null = null;
  inProgressJobs: number | null = null;
  completedJobs: number | null = null;
  pendingApprovals: number | null = null;
  unresolvedComplaints: number | null = null;

  kpis: KpiCard[] = [
    { label: 'Total Users', value: loadingMark, trend: '—', trendType: 'neutral', period: 'Loading account data', icon: 'users', route: '/admin-preview/administration/users-approvals', ariaLabel: 'Total Users loading.' },
    { label: 'SOS Received', value: loadingMark, trend: '—', trendType: 'attention', period: 'Loading SOS data', icon: 'bell-alert', route: '/admin-preview/rescuelink/sos-monitoring', ariaLabel: 'SOS Received loading.' },
    { label: 'Service Bookings', value: loadingMark, trend: '—', trendType: 'info', period: 'Loading database data', icon: 'calendar', route: '/admin-preview/nearfix/bookings', ariaLabel: 'Service bookings loading.' },
    { label: 'Pending Approvals', value: loadingMark, trend: '—', trendType: 'attention', period: 'Loading database data', icon: 'clipboard-check', route: '/admin-preview/administration/users-approvals', ariaLabel: 'Pending approvals loading.' },
  ];

  priorityActions: AdminAction[] = [
    { title: 'SOS forwarding failed (server/contact issue)', description: 'SOS forwarding status is unavailable from the current backend API.', count: unavailable, severity: 'high', icon: 'alert-triangle', route: '/admin-preview/rescuelink/sos-monitoring' },
    { title: 'User approvals pending (providers / general users)', description: 'Pending role applications reported by the shared admin API.', count: unavailable, severity: 'medium', icon: 'user', route: '/admin-preview/administration/users-approvals' },
    { title: 'Complaints to resolve', description: 'NearFix complaints in Pending or UnderReview status.', count: unavailable, severity: 'medium', icon: 'chat', route: '/admin-preview/administration/complaints-disputes' },
    { title: 'Supply shortage alerts (shelters)', description: 'Shelter inventory summary is not connected to this dashboard.', count: unavailable, severity: 'info', icon: 'box', route: '/admin-preview/rescuelink/shelters-inventory' },
  ];

  bookingStatusSegments: StatusSegment[] = [];
  reliefStatusSegments: StatusSegment[] = [];
  readonly recentActivities: ActivityItem[] = [];

  ngOnInit(): void {
    this.pendingRequests = 4;
    this.load(this.http.get<SharedDashboardSummary>(`${API_BASE}/admin/dashboard/summary`), users => {
      this.usersError = !users || !Number.isFinite(users.totalUsers);
      if (!this.usersError && users) this.kpis[0] = { ...this.kpis[0], value: String(users.totalUsers), period: 'Registered non-admin accounts', ariaLabel: `Total Users: ${users.totalUsers}.` };
      else this.kpis[0] = { ...this.kpis[0], value: unavailable, period: 'User count unavailable' };
    });
    this.load(this.http.get<NearFixSummary>(`${API_BASE}/admin/nearfix/dashboard/summary`), summary => {
      this.nearFixError = !this.isNearFixSummary(summary);
      if (!this.nearFixError && summary) this.applyNearFix(summary);
      else this.kpis[2] = { ...this.kpis[2], value: unavailable, period: 'NearFix summary unavailable' };
    });
    this.load(this.http.get<PageResponse>(`${API_BASE}/admin/role-applications`, {
      params: { status: 'Pending', page: '1', pageSize: '1' },
    }), approvals => {
      this.approvalsError = !approvals || !Number.isFinite(approvals.totalCount);
      if (!this.approvalsError && approvals) {
        this.pendingApprovals = approvals.totalCount;
        this.kpis[3] = { ...this.kpis[3], value: String(approvals.totalCount), period: 'Current pending role applications', ariaLabel: `Pending Approvals: ${approvals.totalCount}.` };
        this.priorityActions[1] = { ...this.priorityActions[1], count: `${approvals.totalCount} items` };
      } else this.kpis[3] = { ...this.kpis[3], value: unavailable, period: 'Approval count unavailable' };
    });
    this.load(this.rescueLinkApi.summary(), summary => {
      this.rescueLinkError = !summary;
      if (summary) this.applyRescueLink(summary);
      else this.kpis[1] = { ...this.kpis[1], value: unavailable, period: 'SOS summary unavailable', ariaLabel: 'SOS count unavailable.' };
    });
  }

  private load<T>(request: Observable<T>, apply: (value: T | null) => void): void {
    request.pipe(
      timeout({ first: 12000 }),
      catchError(() => of(null)),
      finalize(() => {
        this.pendingRequests--;
        this.loading = this.pendingRequests > 0;
        this.changeDetector.markForCheck();
      }),
    ).subscribe(apply);
  }

  metric(value: number | null, failed: boolean): string {
    if (value !== null) return String(value);
    return failed || !this.loading ? '-' : '...';
  }

  get bookingProgressValue(): number {
    return this.bookingStatusSegments.reduce((total, segment) => total + segment.percentage, 0);
  }

  notificationCountDisplay(): string {
    const state = this.notificationService.unreadCountState();
    if (state === 'loading') return loadingMark;
    if (state === 'error') return unavailable;
    return String(this.notificationService.unreadCount());
  }

  private isNearFixSummary(summary: NearFixSummary | null): summary is NearFixSummary {
    return !!summary && Number.isFinite(summary.totalProviders)
      && this.isCountMap(summary.bookingsByStatus)
      && this.isCountMap(summary.jobsByStatus)
      && this.isCountMap(summary.complaintsByStatus);
  }

  private isCountMap(value: unknown): value is Record<string, number> {
    return !!value && typeof value === 'object' && !Array.isArray(value)
      && Object.values(value).every((count) => Number.isFinite(count));
  }

  /** Server-wide RescueLink totals; statuses absent from the aggregate have no records. */
  private applyRescueLink(summary: RescueLinkAdminSummary): void {
    const sos = summary.sos;
    const awaiting = statusCount(sos.byReviewStatus, 'AwaitingReview');
    this.kpis[1] = { ...this.kpis[1], value: String(sos.total), period: `Server received · ${awaiting} awaiting review`, ariaLabel: `SOS Received: ${sos.total}, ${awaiting} awaiting review.` };
    this.reliefTotal = summary.reliefRequests;
    this.activeAlerts = summary.publishedDisasters;
    const colors: Record<string, string> = {
      Submitted: 'bg-amber-500', UnderReview: 'bg-amber-300', Approved: 'bg-sky-500', PartiallyFulfilled: 'bg-sky-300',
      Fulfilled: 'bg-emerald-500', Rejected: 'bg-rose-500', Cancelled: 'bg-slate-400',
    };
    const total = summary.reliefRequests;
    this.reliefStatusSegments = summary.reliefByStatus.filter((entry) => entry.count > 0).map((entry) => ({
      label: entry.status.replace(/([a-z])([A-Z])/g, '$1 $2'),
      count: entry.count,
      percentage: total ? Math.round(entry.count / total * 1000) / 10 : 0,
      colorClass: colors[entry.status] ?? 'bg-slate-400',
      darkColorClass: 'dark:bg-slate-500',
    }));
  }

  private applyNearFix(summary: NearFixSummary): void {
    const bookings = summary.bookingsByStatus ?? {};
    const jobs = summary.jobsByStatus ?? {};
    const total = Object.values(bookings).reduce((sum, count) => sum + count, 0);
    this.totalBookings = total;
    this.providerCount = summary.totalProviders;
    this.inProgressJobs = Number.isFinite(jobs['InProgress']) ? jobs['InProgress'] : null;
    this.completedJobs = Number.isFinite(jobs['Completed']) ? jobs['Completed'] : null;
    const pendingComplaints = summary.complaintsByStatus['Pending'];
    const reviewedComplaints = summary.complaintsByStatus['UnderReview'];
    this.unresolvedComplaints = Number.isFinite(pendingComplaints) && Number.isFinite(reviewedComplaints)
      ? pendingComplaints + reviewedComplaints
      : null;
    this.kpis[2] = { ...this.kpis[2], value: String(total), period: 'All recorded NearFix bookings', ariaLabel: `Service Bookings: ${total}.` };
    this.priorityActions[2] = { ...this.priorityActions[2], count: this.unresolvedComplaints === null ? unavailable : `${this.unresolvedComplaints} items` };
    const colors: Record<string, [string, string]> = {
      Pending: ['bg-amber-500', 'dark:bg-amber-500'], Accepted: ['bg-sky-500', 'dark:bg-sky-500'],
      Rejected: ['bg-rose-500', 'dark:bg-rose-500'], Cancelled: ['bg-slate-400', 'dark:bg-slate-500'],
      Expired: ['bg-slate-500', 'dark:bg-slate-400'], Terminated: ['bg-orange-500', 'dark:bg-orange-500'],
    };
    this.bookingStatusSegments = Object.entries(bookings).map(([label, count], index) => ({
      label, count, percentage: total ? Math.round(count / total * 1000) / 10 : 0,
      colorClass: colors[label]?.[0] ?? (index % 2 ? 'bg-sky-500' : 'bg-slate-400'),
      darkColorClass: colors[label]?.[1] ?? 'dark:bg-slate-500',
    }));
  }
}

export { DashboardOverviewComponent as DashboardOverview };
export { DashboardOverviewComponent as DashboardComponent };

