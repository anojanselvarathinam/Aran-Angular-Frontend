import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { ComplaintsDisputesComponent } from './complaints-disputes.component';
import { parseComplaint } from '../nearfix-admin-api.service';

const BASE = '/api/admin/nearfix';

// Shape of ComplaintAdminDetail as serialised by AdminNearFixComplaintsController.
function complaint(id: string, extra: Record<string, unknown> = {}, outer: Record<string, unknown> = {}) {
  return {
    complaint: {
      complaintId: id, complainantRole: 'Customer', category: 'PaymentIssue', description: 'Provider asked for extra cash.',
      jobId: 'job-1', relatedJobIssueId: null, relatedRatingId: null, status: 'Pending', finalResponse: null,
      createdAtUtc: '2026-12-10T08:00:00Z', updatedAtUtc: '2026-12-10T08:00:00Z', ...extra,
    },
    complainantUserId: 'secret-user-id',
    history: [{ actorUserId: 'cust-actor', previousStatus: null, newStatus: 'Pending', adminReason: null, userResponse: null, createdAtUtc: '2026-12-10T08:00:00Z' }],
    relatedJobStatus: 'Completed', relatedJobIssueCategory: null, relatedRatingModerationStatus: null,
    ...outer,
  };
}

const page = (items: unknown[], totalCount = items.length) => ({ items, page: 1, pageSize: 25, totalCount });
const summary = (counts: Record<string, number>) => ({ complaintsByStatus: counts });
const job = { jobId: 'job-1', bookingId: 'bk-1', customerUserId: 'c', providerId: 'p', status: 'Completed', createdAtUtc: '2026-12-09T00:00:00Z', paymentStatus: 'Paid' };
const booking = {
  bookingId: 'bk-1', customerUserId: 'c', providerId: 'p', serviceId: 's', categoryId: 'k', status: 'Accepted', bookingType: 'Advance',
  createdAtUtc: '2026-12-09T00:00:00Z', preferredAtUtc: '2026-12-09T00:00:00Z', transportChargeEligible: false,
};

describe('ComplaintsDisputesComponent (live NearFix complaint API)', () => {
  let fixture: ComponentFixture<ComplaintsDisputesComponent>;
  let component: ComplaintsDisputesComponent;
  let http: HttpTestingController;

  const text = (): string => fixture.nativeElement.textContent as string;
  const byTestId = (id: string): HTMLElement | null => fixture.nativeElement.querySelector(`[data-testid="${id}"]`);
  const expectGet = (path: string): TestRequest => http.expectOne((r) => r.method === 'GET' && r.url === `${BASE}/${path}`);
  const start = (items: unknown[] = [complaint('cmp-1')], counts = { Pending: 1, UnderReview: 0, Resolved: 0, Rejected: 0 }) => {
    expectGet('complaints').flush(page(items));
    expectGet('dashboard/summary').flush(summary(counts));
    fixture.detectChanges();
  };
  const openDetail = (body: unknown) => {
    component.openDetails('cmp-1');
    expectGet('complaints/cmp-1').flush(body as object);
    expectGet('jobs/job-1').flush(job);
    expectGet('bookings/bk-1').flush(booking);
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ComplaintsDisputesComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ComplaintsDisputesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    // The embedded cancellation-request tab keeps its own live request.
    http.expectOne((r) => r.url === `${BASE}/cancellation-requests`).flush(page([]));
  });

  afterEach(() => http.verify());

  it('keeps the cancellation-request tab and shows a live badge with no demo records', () => {
    expect(fixture.nativeElement.querySelector('app-cancellation-requests')).not.toBeNull();
    start();
    expect(byTestId('live-badge')?.textContent).toContain('Live data');
    expect(text()).not.toContain('CMP-1041');
    expect(text()).not.toContain('Demo data');
  });

  it('shows server KPI counts, not counts derived from the current page', () => {
    start([complaint('cmp-1')], { Pending: 4, UnderReview: 2, Resolved: 7, Rejected: 1 });
    expect(byTestId('kpi-total-complaints')?.textContent).toContain('14');
    expect(byTestId('kpi-open-complaints')?.textContent).toContain('4');
    expect(byTestId('kpi-under-review')?.textContent).toContain('2');
    expect(byTestId('kpi-resolved')?.textContent).toContain('7');
    expect(byTestId('kpi-rejected')?.textContent).toContain('1');
  });

  it('shows N/A rather than zero when counts fail to load', () => {
    expectGet('complaints').flush(page([]));
    expectGet('dashboard/summary').flush({}, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(byTestId('counts-error')).not.toBeNull();
    expect(byTestId('kpi-total-complaints')?.textContent).toContain('N/A');
  });

  it('sends status, category and complainant-role filters to the server', () => {
    start();
    component.complaints.filter('UnderReview');
    expect(expectGet('complaints').request.params.get('status')).toBe('UnderReview');
    const category = byTestId('issuetype-filter') as HTMLSelectElement;
    category.value = 'FraudReport';
    category.dispatchEvent(new Event('change'));
    const role = byTestId('role-filter') as HTMLSelectElement;
    role.value = 'Provider';
    role.dispatchEvent(new Event('change'));
    http.expectOne((r) => r.url === `${BASE}/complaints` && r.params.get('category') === 'FraudReport' && !r.params.has('complainantRole')).flush(page([]));
    const req = expectGet('complaints');
    expect(req.request.params.get('complainantRole')).toBe('Provider');
    expect(req.request.params.get('status')).toBe('UnderReview');
    req.flush(page([]));
    fixture.detectChanges();
    expect(byTestId('empty-state')?.textContent).toContain('No complaints match these filters');
  });

  it('shows an error with no complaints when the list request is rejected', () => {
    expectGet('complaints').flush({}, { status: 403, statusText: 'Forbidden' });
    expectGet('dashboard/summary').flush(summary({ Pending: 0, UnderReview: 0, Resolved: 0, Rejected: 0 }));
    fixture.detectChanges();
    expect(byTestId('list-error')?.textContent).toContain('not authorized');
    expect(byTestId('complaints-table')).toBeNull();
  });

  it('treats a complaint without its history array as malformed', () => {
    start();
    expect(() => parseComplaint({ ...complaint('x'), history: undefined })).toThrow();
    expect(() => parseComplaint({ ...complaint('x'), complaint: undefined })).toThrow();
  });

  it('distinguishes the allegation from the administrator finding and keeps statuses separate', () => {
    start();
    openDetail(complaint('cmp-1'));
    expect(byTestId('allegation-section')?.textContent).toContain('Customer Allegation (Unverified Claim)');
    expect(byTestId('allegation-section')?.textContent).toContain('Provider asked for extra cash.');
    expect(byTestId('finding-pending')).not.toBeNull();
    expect(byTestId('status-complaint')?.textContent).toContain('Pending');
    expect(byTestId('status-booking')?.textContent).toContain('Accepted');
    expect(byTestId('status-job')?.textContent).toContain('Completed');
    expect(byTestId('status-payment')?.textContent).toContain('Paid');
    expect(text()).not.toContain('secret-user-id');
    expect(text()).not.toContain('cust-actor');
  });

  it('shows a recorded decision as the finding, separate from the response sent to the complainant', () => {
    start();
    const resolved = complaint('cmp-1', { status: 'Resolved', finalResponse: 'We have warned the provider.' }, {
      history: [
        { actorUserId: 'a', previousStatus: null, newStatus: 'Pending', adminReason: null, userResponse: null, createdAtUtc: '2026-12-10T08:00:00Z' },
        { actorUserId: 'a', previousStatus: 'Pending', newStatus: 'UnderReview', adminReason: null, userResponse: null, createdAtUtc: '2026-12-10T09:00:00Z' },
        { actorUserId: 'a', previousStatus: 'UnderReview', newStatus: 'Resolved', adminReason: 'Receipt confirms overcharge.', userResponse: 'We have warned the provider.', createdAtUtc: '2026-12-10T10:00:00Z' },
      ],
    });
    openDetail(resolved);
    expect(byTestId('finding-reason')?.textContent).toContain('Receipt confirms overcharge.');
    expect(byTestId('finding-response')?.textContent).toContain('We have warned the provider.');
    expect(byTestId('actions-closed')).not.toBeNull();
    expect(byTestId('resolve-btn')).toBeNull();
  });

  it('shows unavailable linked statuses when the job cannot be loaded, and none without a job', () => {
    start();
    component.openDetails('cmp-1');
    expectGet('complaints/cmp-1').flush(complaint('cmp-1'));
    expectGet('jobs/job-1').flush({}, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(byTestId('status-payment')?.textContent).toContain('Unavailable');
    expect(byTestId('status-booking')?.textContent).toContain('Unavailable');

    component.openDetails('cmp-1');
    expectGet('complaints/cmp-1').flush(complaint('cmp-1', { jobId: null }, { relatedJobStatus: null }));
    fixture.detectChanges();
    expect(byTestId('status-job')?.textContent).toContain('No linked job');
    expect(byTestId('status-payment')?.textContent).toContain('No linked job');
  });

  it('starts a review only after confirmation and refreshes the list and counts', () => {
    start();
    openDetail(complaint('cmp-1'));
    (byTestId('start-review-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectNone((r) => r.method === 'PATCH');
    expect(byTestId('confirm-panel')?.textContent).toContain('notified');
    (byTestId('confirm-action-btn') as HTMLButtonElement).click();
    const patch = http.expectOne((r) => r.method === 'PATCH' && r.url === `${BASE}/complaints/cmp-1/start-review`);
    patch.flush(complaint('cmp-1', { status: 'UnderReview' }));
    expectGet('complaints').flush(page([complaint('cmp-1', { status: 'UnderReview' })]));
    expectGet('dashboard/summary').flush(summary({ Pending: 0, UnderReview: 1, Resolved: 0, Rejected: 0 }));
    fixture.detectChanges();
    expect(byTestId('action-message')?.textContent).toContain('Under review');
    expect(byTestId('resolve-btn')).not.toBeNull();
  });

  it('validates decision text before sending and trims it in the request', () => {
    start();
    openDetail(complaint('cmp-1', { status: 'UnderReview' }));
    (byTestId('reject-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    const confirm = byTestId('confirm-action-btn') as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    component.reason.set('  ok ');
    component.userResponse.set('Not supported by evidence.');
    fixture.detectChanges();
    expect(confirm.disabled).toBe(true); // "ok" is under 3 characters after trimming
    component.reason.set('  No evidence of overcharge.  ');
    fixture.detectChanges();
    expect(confirm.disabled).toBe(false);
    confirm.click();
    const patch = http.expectOne((r) => r.method === 'PATCH' && r.url === `${BASE}/complaints/cmp-1/reject`);
    expect(patch.request.body).toEqual({ reason: 'No evidence of overcharge.', userResponse: 'Not supported by evidence.' });
    patch.flush({ detail: 'Invalid complaint status transition.' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(byTestId('action-error')?.textContent).toContain('Invalid complaint status transition.');
    expect(byTestId('confirm-panel')).not.toBeNull();
  });

  it('cancelling a pending action sends nothing', () => {
    start();
    openDetail(complaint('cmp-1', { status: 'UnderReview' }));
    (byTestId('resolve-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    (byTestId('cancel-action-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(byTestId('confirm-panel')).toBeNull();
    http.expectNone((r) => r.method === 'PATCH');
  });

  it('keeps the page root full-width without max-width constraints', () => {
    start();
    const root = fixture.nativeElement.firstElementChild as HTMLElement;
    expect(root.classList.contains('w-full')).toBe(true);
    expect(root.classList.contains('min-w-0')).toBe(true);
    expect(root.className).not.toMatch(/max-w-/);
  });
});
