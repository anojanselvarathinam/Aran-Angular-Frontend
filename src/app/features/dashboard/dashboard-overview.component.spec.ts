import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AdminNotificationService } from '../../core/services/admin-notifications.service';
import { DashboardOverviewComponent } from './dashboard-overview.component';

const RESCUELINK_SUMMARY = '/api/rescuelink/admin/dashboard/summary';
const rescueLinkSummary = {
  reliefRequests: 5,
  reliefByStatus: [{ status: 'Submitted', count: 3 }, { status: 'Fulfilled', count: 2 }],
  publishedDisasters: 3,
  verifiedOpenShelters: 0,
  sos: { total: 9, byReviewStatus: [{ status: 'AwaitingReview', count: 4 }, { status: 'Reviewed', count: 5 }] },
  unavailableDatasets: [],
  notes: '',
};

describe('DashboardOverviewComponent', () => {
  let component: DashboardOverviewComponent;
  let fixture: ComponentFixture<DashboardOverviewComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardOverviewComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(DashboardOverviewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function respond(summary: object, approvals: object, notifications: object): void {
    http.expectOne('/api/admin/dashboard/summary').flush({ totalUsers: 7 });
    http.expectOne('/api/admin/nearfix/dashboard/summary').flush(summary);
    http.expectOne((request) => request.url === '/api/admin/role-applications'
      && request.params.get('status') === 'Pending').flush(approvals);
    http.expectOne('/api/notifications/unread-count').flush(notifications);
    http.expectOne(RESCUELINK_SUMMARY).flush(rescueLinkSummary);
    fixture.detectChanges();
  }

  it('starts with unavailable values and loads real API aggregates, including zeros', () => {
    expect(component.kpis[0].value).toBe('...');
    respond({
      totalCustomers: 0, totalProviders: 0,
      bookingsByStatus: { Pending: 0, Accepted: 0, Rejected: 0, Cancelled: 0, Expired: 0, Terminated: 0 },
      jobsByStatus: {}, complaintsByStatus: { Pending: 0, UnderReview: 0 },
    }, { totalCount: 0 }, { count: 0 });

    expect(component.loading).toBe(false);
    expect(component.kpis[0].value).toBe('7');
    expect(component.kpis[2].value).toBe('0');
    expect(component.kpis[3].value).toBe('0');
    expect(component.totalBookings).toBe(0);
    expect(component.notificationCountDisplay()).toBe('0');
    expect(component.priorityActions[2].count).toBe('0 items');
    expect(component.recentActivities).toEqual([]);
  });

  it('maps booking status aggregates and unresolved complaint counts from the API', () => {
    respond({
      totalCustomers: 5, totalProviders: 2,
      bookingsByStatus: { Pending: 2, Accepted: 3, Rejected: 1, Cancelled: 0, Expired: 0, Terminated: 0 },
      jobsByStatus: { InProgress: 4, AwaitingConfirmation: 1, Completed: 8 },
      complaintsByStatus: { Pending: 2, UnderReview: 3, Resolved: 9, Rejected: 1 },
    }, { totalCount: 6 }, { count: 4 });

    expect(component.totalBookings).toBe(6);
    expect(component.providerCount).toBe(2);
    expect(component.inProgressJobs).toBe(4);
    expect(component.completedJobs).toBe(8);
    expect(component.unresolvedComplaints).toBe(5);
    expect(component.kpis[3].value).toBe('6');
    expect(component.bookingStatusSegments.reduce((sum, segment) => sum + segment.count, 0)).toBe(6);
  });

  it('keeps failed API data unavailable instead of showing fabricated counts', () => {
    http.expectOne('/api/admin/dashboard/summary').flush({}, { status: 503, statusText: 'Unavailable' });
    http.expectOne('/api/admin/nearfix/dashboard/summary').flush({}, { status: 503, statusText: 'Unavailable' });
    http.expectOne((request) => request.url === '/api/admin/role-applications').flush({}, { status: 403, statusText: 'Forbidden' });
    http.expectOne('/api/notifications/unread-count').flush({}, { status: 503, statusText: 'Unavailable' });
    http.expectOne(RESCUELINK_SUMMARY).flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(component.loading).toBe(false);
    expect(component.nearFixError).toBe(true);
    expect(component.approvalsError).toBe(true);
    expect(TestBed.inject(AdminNotificationService).unreadCountState()).toBe('error');
    expect(component.kpis[2].value).toBe('-');
    expect(component.kpis[3].value).toBe('-');
    expect(component.priorityActions[2].count).toBe('-');
    expect(component.rescueLinkError).toBe(true);
    expect(component.kpis[1].value).toBe('-');
    expect(component.reliefTotal).toBeNull();
    expect(component.activeAlerts).toBeNull();
    expect(component.reliefStatusSegments).toEqual([]);
  });

  it('shows server-wide SOS and relief totals from the RescueLink summary', () => {
    respond({
      totalCustomers: 0, totalProviders: 0, bookingsByStatus: {}, jobsByStatus: {}, complaintsByStatus: { Pending: 0, UnderReview: 0 },
    }, { totalCount: 0 }, { count: 0 });

    expect(component.kpis[1].value).toBe('9');
    expect(component.kpis[1].period).toContain('4 awaiting review');
    expect(component.reliefTotal).toBe(5);
    expect(component.reliefStatusSegments.map((s) => [s.label, s.count, s.percentage])).toEqual([
      ['Submitted', 3, 60], ['Fulfilled', 2, 40],
    ]);
    expect(fixture.nativeElement.querySelector('[data-testid="relief-total"]').textContent.trim()).toBe('5');
    // Active Alerts is the server count of published, verified, unexpired disaster alerts.
    expect(fixture.nativeElement.querySelector('[data-testid="active-alerts"]').textContent.trim()).toBe('3');
  });

  it('treats a malformed RescueLink summary as unavailable instead of zero', () => {
    respond({
      totalCustomers: 0, totalProviders: 0, bookingsByStatus: {}, jobsByStatus: {}, complaintsByStatus: { Pending: 0, UnderReview: 0 },
    }, { totalCount: 0 }, { count: 0 });
    // respond() already flushed a valid summary; reload with a malformed one.
    component.ngOnInit();
    http.expectOne('/api/admin/dashboard/summary').flush({ totalUsers: 7 });
    http.expectOne('/api/admin/nearfix/dashboard/summary').flush({}, { status: 503, statusText: 'Unavailable' });
    http.expectOne((request) => request.url === '/api/admin/role-applications').flush({ totalCount: 0 });
    http.expectOne(RESCUELINK_SUMMARY).flush({ reliefRequests: 'x', sos: null });
    expect(component.kpis[1].value).toBe('-');
  });

  it('renders each response and finishes loading without manually triggering change detection', async () => {
    http.expectOne('/api/notifications/unread-count').flush({ count: 0 });
    await fixture.whenStable();
    http.expectOne((request) => request.url === '/api/admin/role-applications').flush({ totalCount: 4 });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('4 items');
    expect(fixture.nativeElement.textContent).toContain('Loading...');

    http.expectOne('/api/admin/nearfix/dashboard/summary').flush({}, { status: 503, statusText: 'Unavailable' });
    await fixture.whenStable();
    http.expectOne('/api/admin/dashboard/summary').flush({ totalUsers: 7 });
    http.expectOne(RESCUELINK_SUMMARY).flush(rescueLinkSummary);
    await fixture.whenStable();
    const cards = fixture.nativeElement.querySelectorAll('section[aria-label="Key Performance Indicators"] a');
    expect(cards[0].textContent).toContain('7');
    expect(cards[2].textContent).toContain('-');
    expect(cards[3].textContent).toContain('4');
    expect(fixture.nativeElement.textContent).not.toContain('Loading...');
    expect(component.loading).toBe(false);
  });

  it('renders a confirmed zero from NearFix while other requests are pending', async () => {
    http.expectOne('/api/notifications/unread-count').flush({ count: 0 });
    await fixture.whenStable();
    http.expectOne('/api/admin/nearfix/dashboard/summary').flush({
      totalProviders: 0, bookingsByStatus: { Pending: 0 },
      jobsByStatus: { InProgress: 0, Completed: 0 },
      complaintsByStatus: { Pending: 0, UnderReview: 0 },
    });
    await fixture.whenStable();
    const cards = fixture.nativeElement.querySelectorAll('section[aria-label="Key Performance Indicators"] a');
    expect(cards[2].textContent).toContain('0');
    expect(fixture.nativeElement.textContent).toContain('Loading...');
    http.expectOne('/api/admin/dashboard/summary').flush({ totalUsers: 0 });
    http.expectOne((request) => request.url === '/api/admin/role-applications').flush({ totalCount: 0 });
    http.expectOne(RESCUELINK_SUMMARY).flush(rescueLinkSummary);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).not.toContain('Loading...');
  });
});






