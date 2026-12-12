import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ServiceBookingDetailComponent, localDayStartUtc } from './service-booking-detail.component';

const BASE = '/api/admin/nearfix';

// Shapes of AdminBooking / AdminJob as serialised by AdminNearFixReadController.
function booking(id: string, extra: Record<string, unknown> = {}) {
  return {
    bookingId: id, customerUserId: 'cust-1', providerId: 'prov-1', serviceId: 'svc-1', categoryId: 'cat-1',
    status: 'Accepted', bookingType: 'Advance', createdAtUtc: '2026-12-09T10:00:00Z', preferredAtUtc: '2026-12-10T09:00:00Z',
    cancelledAtUtc: null, cancelledByUserId: null, reason: null, jobId: null, transportChargeEligible: false,
    agreedTransportRateLkrPerKm: null, transportRateConsentVersion: null, agreedDistanceKm: null, agreedTransportChargeLkr: null,
    agreedLabourChargeLkr: null, labourPriceVersionId: null, ...extra,
  };
}

function job(id: string, extra: Record<string, unknown> = {}) {
  return {
    jobId: id, bookingId: 'b1', customerUserId: 'cust-1', providerId: 'prov-1', categoryId: 'cat-1', status: 'Completed',
    createdAtUtc: '2026-12-09T11:00:00Z', startedAtUtc: '2026-12-09T12:00:00Z', workCompletedAtUtc: '2026-12-09T14:00:00Z',
    confirmedAtUtc: '2026-12-09T15:00:00Z', terminatedAtUtc: null, terminatedByUserId: null, arrivalStatus: 'Confirmed',
    startWorkStatus: 'Approved', completionReviewStatus: null, paymentId: null, paymentStatus: null,
    labourChargeLkr: null, labourPriceVersionId: null, ...extra,
  };
}

const page = (items: unknown[], totalCount = items.length, p = 1) => ({ items, page: p, pageSize: 25, totalCount });

describe('ServiceBookingDetailComponent (live NearFix admin API)', () => {
  let fixture: ComponentFixture<ServiceBookingDetailComponent>;
  let component: ServiceBookingDetailComponent;
  let http: HttpTestingController;

  const text = (): string => fixture.nativeElement.textContent as string;
  const byTestId = (id: string): HTMLElement | null => fixture.nativeElement.querySelector(`[data-testid="${id}"]`);
  const expectGet = (path: string): TestRequest => http.expectOne((r) => r.url === `${BASE}/${path}`);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ServiceBookingDetailComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ServiceBookingDetailComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('shows a loading state with no fictional bookings, then the server records', () => {
    expect(byTestId('list-loading')).not.toBeNull();
    expect(text()).not.toContain('NF-7210');
    const req = expectGet('bookings');
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('pageSize')).toBe('25');
    req.flush(page([booking('b1', { status: 'Pending', bookingType: 'SameDay' })]));
    fixture.detectChanges();
    const row = byTestId('booking-row-b1')!.textContent!;
    expect(row).toContain('Pending');
    expect(row).toContain('Same day');
    expect(row).toContain('No job');
  });

  it('sends status, type and date filters to the server and resets to page 1', () => {
    expectGet('bookings').flush(page([booking('b1')], 60));
    fixture.detectChanges();
    expect(byTestId('page-range')?.textContent).toContain('Showing 1–1 of 60 · Page 1 of 3');

    (byTestId('next-page') as HTMLButtonElement).click();
    expect(expectGet('bookings').request.params.get('page')).toBe('2');

    component.bookings.state.set('loaded');
    component.bookings.filter('Cancelled');
    const filtered = expectGet('bookings');
    expect(filtered.request.params.get('status')).toBe('Cancelled');
    expect(filtered.request.params.get('page')).toBe('1');
    filtered.flush(page([]));

    const from = byTestId('from-filter') as HTMLInputElement;
    from.value = '2026-12-01';
    from.dispatchEvent(new Event('change'));
    const dated = expectGet('bookings');
    // Local midnight (the zone the table displays), not UTC midnight.
    expect(dated.request.params.get('fromUtc')).toBe(new Date(2026, 11, 1).toISOString());
    dated.flush(page([]));
    fixture.detectChanges();
    expect(byTestId('list-empty')?.textContent).toContain('No records match these filters');
  });

  it('shows an authorization error and no records when the API rejects the session', () => {
    expectGet('bookings').flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(byTestId('list-error')?.textContent).toContain('not authorized');
    expect(component.bookings.items()).toEqual([]);
    expect(byTestId('pagination')).toBeNull();
  });

  it('treats a malformed page as an error rather than an empty list', () => {
    expectGet('bookings').flush({ items: 'nope' });
    fixture.detectChanges();
    expect(component.bookings.state()).toBe('error');
    expect(byTestId('list-empty')).toBeNull();
  });

  it('loads jobs on their tab and keeps payment separate from completion', () => {
    expectGet('bookings').flush(page([]));
    (byTestId('tab-jobs') as HTMLButtonElement).click();
    const req = expectGet('jobs');
    req.flush(page([job('j1'), job('j2', { status: 'AwaitingConfirmation', confirmedAtUtc: null, paymentStatus: 'Paid' })]));
    fixture.detectChanges();
    expect(byTestId('job-row-j1')!.textContent).toContain('No payment recorded');
    const j2 = byTestId('job-row-j2')!.textContent!;
    expect(j2).toContain('Awaiting confirmation');
    expect(j2).toContain('Paid');
    expect(j2).toContain('Not recorded');
  });

  it('filters the completion review queue by the statuses the backend accepts', () => {
    expectGet('bookings').flush(page([]));
    component.setTab('reviews');
    expectGet('jobs/completion-review').flush(page([]));
    component.reviews.filter('Disputed');
    expect(expectGet('jobs/completion-review').request.params.get('status')).toBe('Disputed');
  });

  it('opens a booking with history, names, job and completion case, never inventing values', () => {
    expectGet('bookings').flush(page([]));
    component.openBooking('b1');
    expectGet('bookings/b1').flush(booking('b1', { jobId: 'j1', status: 'Accepted', agreedLabourChargeLkr: 2500 }));
    expectGet('bookings/b1/history').flush([
      { historyId: 'h1', bookingId: 'b1', previousStatus: null, newStatus: 'Pending', actorUserId: 'cust-1', reason: null, createdAtUtc: '2026-12-09T10:00:00Z' },
      { historyId: 'h2', bookingId: 'b1', previousStatus: 'Pending', newStatus: 'Accepted', actorUserId: 'prov-u', reason: null, createdAtUtc: '2026-12-09T10:05:00Z' },
    ]);
    expectGet('customers/cust-1').flush({ userId: 'cust-1', loginIdentifier: 'secret@example.com', displayName: 'Nimal' });
    expectGet('providers/prov-1').flush({
      provider: { providerId: 'prov-1', displayName: 'Kamal Electricals' },
      services: [{ serviceId: 'svc-1', categoryId: 'cat-1', name: 'Wiring repair', isActive: true }],
    });
    expectGet('jobs/j1').flush(job('j1'));
    expectGet('jobs/j1/history').flush([]);
    expectGet('jobs/completion-review/j1/case').flush({
      jobId: 'j1', bookingId: 'b1', customerUserId: 'cust-1', providerUserId: 'prov-u', jobStatus: 'Completed', bookingStatus: 'Accepted',
      workCompletedAtUtc: '2026-12-09T14:00:00Z', completionResponseDueAtUtc: null,
      arrival: { reportId: 'a1', latitude: 6.9, longitude: 79.8, reportedAtUtc: '2026-12-09T11:30:00Z', status: 'Confirmed', decidedAtUtc: null, disputeReason: null },
      reviews: [], issues: [], resolutions: [],
    });
    fixture.detectChanges();

    expect(byTestId('detail-customer')?.textContent).toContain('Nimal');
    expect(text()).not.toContain('secret@example.com');
    expect(text()).not.toContain('79.8');
    expect(byTestId('detail-provider')?.textContent).toContain('Kamal Electricals');
    expect(byTestId('detail-service')?.textContent).toContain('Wiring repair');
    expect(byTestId('state-booking')?.textContent).toContain('Accepted');
    expect(byTestId('state-job')?.textContent).toContain('Completed');
    expect(byTestId('state-payment')?.textContent).toContain('No payment recorded');
    expect(byTestId('state-cancellation')?.textContent).toContain('Not cancelled');
    expect(byTestId('labour-charge')?.textContent).toContain('2,500.00');
    expect(byTestId('transport-charge')?.textContent).toContain('Not eligible');
    expect(byTestId('quotation-unavailable')).not.toBeNull();
    expect(byTestId('timeline-step-1')?.textContent).toContain('Pending → Accepted');
  });

  it('shows "Not recorded" and "Name not available" for missing values, and no job section data without a job', () => {
    expectGet('bookings').flush(page([]));
    component.openBooking('b2');
    expectGet('bookings/b2').flush(booking('b2', { status: 'Cancelled', reason: 'Customer unavailable' }));
    expectGet('bookings/b2/history').flush([]);
    expectGet('customers/cust-1').flush({}, { status: 404, statusText: 'Not Found' });
    expectGet('providers/prov-1').flush({ provider: { displayName: 'P' }, services: [] });
    fixture.detectChanges();
    expect(byTestId('detail-customer')?.textContent).toContain('Name not available');
    expect(byTestId('detail-service')?.textContent).toContain('Name not available');
    expect(byTestId('labour-charge')?.textContent).toContain('Not recorded');
    expect(byTestId('state-cancellation')?.textContent).toContain('Cancelled (time not recorded)');
    expect(byTestId('booking-reason')?.textContent).toContain('Customer unavailable');
    // The backend reason also records expiry and rejection, so it is shown with the booking status, not as a cancellation.
    expect(byTestId('state-booking')?.parentElement?.textContent).toContain('Customer unavailable');
    expect(byTestId('state-cancellation')?.parentElement?.textContent).not.toContain('Customer unavailable');
    expect(byTestId('state-job')?.textContent).toContain('No job');
    expect(byTestId('no-job')).not.toBeNull();
    expect(byTestId('history-empty')).not.toBeNull();
  });

  it('sends local-day boundaries with an exclusive end, matching the backend CreatedAtUtc >= from and < to', () => {
    expectGet('bookings').flush(page([]));
    const to = byTestId('to-filter') as HTMLInputElement;
    to.value = '2026-12-31';
    to.dispatchEvent(new Event('change'));
    const req = expectGet('bookings');
    expect(req.request.params.get('toUtc')).toBe(new Date(2027, 0, 1).toISOString());
    expect(req.request.params.has('fromUtc')).toBe(false);
    req.flush(page([]));
    expect(localDayStartUtc('2026-12-11', 0)).toBe(new Date(2026, 11, 11, 0, 0, 0).toISOString());
    expect(localDayStartUtc('2026-12-11', 1)).toBe(new Date(2026, 11, 12, 0, 0, 0).toISOString());
  });

  it('does not query the server while the date range is inverted', () => {
    expectGet('bookings').flush(page([]));
    component.fromDate.set('2026-12-10');
    const to = byTestId('to-filter') as HTMLInputElement;
    to.value = '2026-12-01';
    to.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    http.expectNone((r) => r.url === `${BASE}/bookings`);
    expect(byTestId('date-range-error')).not.toBeNull();
  });

  it('shows job history and completion case failures independently of the loaded job', () => {
    expectGet('bookings').flush(page([]));
    component.openBooking('b1');
    expectGet('bookings/b1').flush(booking('b1', { jobId: 'j1' }));
    expectGet('bookings/b1/history').flush([]);
    expectGet('customers/cust-1').flush({ displayName: 'Nimal' });
    expectGet('providers/prov-1').flush({ provider: { displayName: 'P' }, services: [] });
    expectGet('jobs/j1').flush(job('j1'));
    expectGet('jobs/j1/history').flush({}, { status: 500, statusText: 'Server Error' });
    // Malformed case: reviews missing must not be shown as "no reviews".
    expectGet('jobs/completion-review/j1/case').flush({ jobStatus: 'Completed', bookingStatus: 'Accepted', issues: [], resolutions: [] });
    fixture.detectChanges();
    expect(byTestId('state-job')?.textContent).toContain('Completed');
    expect(byTestId('job-history-error')).not.toBeNull();
    expect(byTestId('job-history-empty')).toBeNull();
    expect(byTestId('case-error')?.textContent).toContain('unknown');
    expect(byTestId('case-reviews-empty')).toBeNull();
    expect(byTestId('case-counts')).toBeNull();
  });

  it('shows confirmed empty job history and an empty completion case as recorded absence', () => {
    expectGet('bookings').flush(page([]));
    component.openBooking('b1');
    expectGet('bookings/b1').flush(booking('b1', { jobId: 'j1' }));
    expectGet('bookings/b1/history').flush([]);
    expectGet('customers/cust-1').flush({ displayName: 'Nimal' });
    expectGet('providers/prov-1').flush({ provider: { displayName: 'P' }, services: [] });
    expectGet('jobs/j1').flush(job('j1'));
    expectGet('jobs/j1/history').flush([]);
    expectGet('jobs/completion-review/j1/case').flush({
      jobStatus: 'Completed', bookingStatus: 'Accepted', workCompletedAtUtc: null, completionResponseDueAtUtc: null,
      arrival: null, reviews: [], issues: [], resolutions: [],
    });
    fixture.detectChanges();
    expect(byTestId('job-history-empty')).not.toBeNull();
    expect(byTestId('case-reviews-empty')).not.toBeNull();
    expect(byTestId('case-counts')?.textContent).toContain('Reported issues: 0 · Dispute resolutions: 0');
  });
  function openAccepted(): void {
    expectGet('bookings').flush(page([]));
    component.openBooking('b3');
    expectGet('bookings/b3').flush(booking('b3'));
    expectGet('bookings/b3/history').flush([]);
    expectGet('customers/cust-1').flush({ displayName: 'C' });
    expectGet('providers/prov-1').flush({ provider: { displayName: 'P' }, services: [] });
    fixture.detectChanges();
  }

  it('lets the admin cancel an accepted booking with a reason, then reloads it', () => {
    openAccepted();
    (byTestId('cancel-booking') as HTMLButtonElement).click();
    fixture.detectChanges();
    const confirm = byTestId('confirm-cancel') as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);

    const reason = byTestId('cancel-reason') as HTMLTextAreaElement;
    reason.value = '  Duplicate booking  ';
    reason.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(confirm.disabled).toBe(false);
    confirm.click();

    const req = http.expectOne(`${BASE}/bookings/b3/cancel`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ reason: 'Duplicate booking' });
    req.flush(booking('b3', { status: 'Cancelled' }));

    expectGet('bookings/b3').flush(booking('b3', { status: 'Cancelled', cancelledAtUtc: '2026-12-12T05:00:00Z' }));
    expectGet('bookings/b3/history').flush([]);
    expectGet('customers/cust-1').flush({ displayName: 'C' });
    expectGet('providers/prov-1').flush({ provider: { displayName: 'P' }, services: [] });
    expectGet('bookings').flush(page([]));
    fixture.detectChanges();
    expect(byTestId('cancel-booking')).toBeNull();
    expect(byTestId('state-cancellation')?.textContent).toContain('Cancelled');
  });

  it('shows the server reason when cancellation is refused', () => {
    openAccepted();
    component.toggleCancel(true);
    component.cancelReason.set('Customer asked');
    fixture.detectChanges();
    (byTestId('confirm-cancel') as HTMLButtonElement).click();
    http.expectOne(`${BASE}/bookings/b3/cancel`).flush(
      { detail: 'Work has started; normal cancellation is unavailable.' },
      { status: 409, statusText: 'Conflict' }
    );
    fixture.detectChanges();
    expect(byTestId('cancel-error')?.textContent).toContain('Work has started');
    expect(byTestId('cancel-panel')).not.toBeNull();
  });

  it('shows a not-found error for a missing booking', () => {
    expectGet('bookings').flush(page([]));
    component.openBooking('missing');
    expectGet('bookings/missing').flush({}, { status: 404, statusText: 'Not Found' });
    expectGet('bookings/missing/history').flush({}, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(byTestId('detail-error')?.textContent).toContain('not found');
    (byTestId('back-to-list') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(byTestId('tab-bookings')).not.toBeNull();
  });
});
