import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { ReliefRequestsComponent } from './relief-requests.component';

const LIST = '/api/rescuelink/admin/relief-requests';
const SUMMARY = '/api/rescuelink/admin/dashboard/summary';

// Shape of ReliefRequestAdminResponseDto as serialised by the backend (numeric enums).
function row(id: string, status: number, extra: Record<string, unknown> = {}) {
  return {
    id, ownerId: null, affectedPersonCount: 4, urgency: 2, locationDescription: 'Kalutara North',
    latitude: null, longitude: null, status, adminNotes: null, createdAt: '2026-12-09T10:00:00Z',
    updatedAt: '2026-12-09T10:00:00Z',
    items: [{ id: 'i1', category: 'Food', itemName: 'Rice', unit: 'kg', quantity: 20 }],
    statusHistory: [], ...extra,
  };
}

const summary = {
  reliefRequests: 240,
  reliefByStatus: [
    { status: 'Submitted', count: 100 }, { status: 'UnderReview', count: 20 },
    { status: 'Approved', count: 50 }, { status: 'Fulfilled', count: 60 }, { status: 'Rejected', count: 10 },
  ],
  sos: { total: 0, byReviewStatus: [] },
};

describe('ReliefRequestsComponent (live API)', () => {
  let fixture: ComponentFixture<ReliefRequestsComponent>;
  let component: ReliefRequestsComponent;
  let http: HttpTestingController;

  const listRequest = (): TestRequest => http.expectOne((r) => r.url === LIST);
  const text = (): string => fixture.nativeElement.textContent as string;
  const byTestId = (id: string): HTMLElement | null => fixture.nativeElement.querySelector(`[data-testid="${id}"]`);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReliefRequestsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ReliefRequestsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function load(rows: unknown[], summaryBody: object | null = summary): void {
    const list = listRequest();
    expect(list.request.params.get('take')).toBe('200');
    list.flush(rows);
    http.expectOne(SUMMARY).flush(summaryBody);
    fixture.detectChanges();
  }

  it('shows a loading state and no demo fixtures before the server responds', () => {
    expect(component.isLiveData()).toBe(true);
    expect(byTestId('relief-loading')).not.toBeNull();
    expect(component.allRequests()).toEqual([]);
    expect(text()).not.toContain('RR-1001');
    load([]);
  });

  it('maps numeric backend statuses to their exact labels and display groups', () => {
    load([row('a', 0), row('b', 3), row('c', 4), row('d', 5), row('e', 6), row('f', 99)]);
    const byId = Object.fromEntries(component.allRequests().map((r) => [r.id, r]));
    expect([byId['a'].statusLabel, byId['a'].status]).toEqual(['Submitted', 'Pending']);
    expect([byId['b'].statusLabel, byId['b'].status]).toEqual(['Partially fulfilled', 'In Coordination']);
    expect([byId['c'].statusLabel, byId['c'].status]).toEqual(['Fulfilled', 'Fulfilled']);
    expect([byId['d'].statusLabel, byId['d'].status]).toEqual(['Rejected', 'Closed']);
    expect([byId['e'].statusLabel, byId['e'].status]).toEqual(['Cancelled', 'Closed']);
    // An unknown status is never presented as pending.
    expect(byId['f'].status).toBe('Closed');
    expect(byId['f'].statusLabel).toContain('Unknown status (99)');
    expect(byId['a'].urgency).toBe('High');
    expect(byTestId('row-d')?.textContent).toContain('Rejected');
  });

  it('uses server-wide totals for the KPI cards rather than the loaded page', () => {
    load([row('a', 0)]);
    expect(component.totalRequestsCount()).toBe(240);
    expect(component.pendingCount()).toBe(120);
    expect(component.inCoordinationCount()).toBe(50);
    expect(component.fulfilledCount()).toBe(60);
    expect(byTestId('kpi-total-requests')?.textContent?.trim()).toBe('240');
  });

  it('shows "–" for totals when the summary fails, never zero', () => {
    load([row('a', 0)], null);
    // A null body fails summary parsing; a 503 is covered by the list failure test.
    expect(component.totalRequestsCount()).toBeNull();
    expect(byTestId('kpi-pending')?.textContent?.trim()).toBe('–');
    expect(byTestId('relief-summary-error')).not.toBeNull();
  });

  it('shows an authorization error with no fictional records when the list is forbidden', () => {
    listRequest().flush({}, { status: 403, statusText: 'Forbidden' });
    http.expectOne(SUMMARY).flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(component.loadState()).toBe('error');
    expect(byTestId('relief-load-error')?.textContent).toContain('not authorized');
    expect(component.allRequests()).toEqual([]);
    expect(byTestId('relief-empty-title')?.textContent).toContain('could not be loaded');
  });

  it('filters by status on the server and warns when the result reaches the limit', () => {
    load(Array.from({ length: 200 }, (_, i) => row(`r${i}`, 0)));
    expect(byTestId('relief-limit-notice')).not.toBeNull();

    const select = fixture.nativeElement.querySelector('#status-filter') as HTMLSelectElement;
    select.value = 'Approved';
    select.dispatchEvent(new Event('change'));
    const filtered = listRequest();
    expect(filtered.request.params.get('status')).toBe('Approved');
    filtered.flush([row('x', 2)]);
    http.expectOne(SUMMARY).flush(summary);
    fixture.detectChanges();
    expect(component.sortedRequests().map((r) => r.id)).toEqual(['x']);
    expect(byTestId('relief-limit-notice')).toBeNull();
    // The retrieval and search limitation stays visible below the limit too.
    expect(byTestId('relief-retrieval-note')?.textContent).toContain('Search, need-type and location filters apply only');
  });

  it('hides the simulated activity and needs-analysis panels in live mode', () => {
    load([row('a', 0)]);
    expect(text()).not.toContain('Simulated');
    expect(text()).not.toContain('Dry Ration Food Packs');
  });

  it('shows only the requested quantity when received quantities are not reported, never a confirmed zero', () => {
    load([row('a', 2)]);
    expect(component.allRequests()[0].items[0].confirmedReceived).toBeNull();
    component.openDetails('a');
    fixture.detectChanges();
    expect(byTestId('item-requested')?.textContent?.trim()).toBe('20 kg');
    expect(byTestId('item-category')?.textContent).toContain('Food');
    expect(byTestId('item-confirmed')).toBeNull();
    expect(byTestId('item-still-needed')).toBeNull();
    expect(byTestId('item-received-not-reported')).not.toBeNull();
    expect(text()).not.toContain('% confirmed received');
  });

  it('saves review notes and reloads the persisted server state', () => {
    load([row('a', 0)]);
    component.openDetails('a');
    fixture.detectChanges();
    component.reviewNotes.set('  Verified with community leader  ');
    fixture.detectChanges();
    (byTestId('relief-save-review') as HTMLButtonElement).click();

    const review = http.expectOne(`${LIST}/a/review`);
    expect(review.request.method).toBe('PATCH');
    expect(review.request.body).toEqual({ adminNotes: 'Verified with community leader' });
    review.flush(row('a', 1, { adminNotes: 'Verified with community leader' }));

    // The page re-reads the list and totals instead of trusting local state.
    listRequest().flush([row('a', 1, { adminNotes: 'Verified with community leader' })]);
    http.expectOne(SUMMARY).flush(summary);
    fixture.detectChanges();
    expect(component.selectedRequest()?.statusLabel).toBe('Under review');
    expect(byTestId('relief-action-message')?.textContent).toContain('Review notes saved');
  });

  it('offers only backend-permitted transitions and sends a numeric status after confirmation', () => {
    load([row('a', 1)]);
    component.openDetails('a');
    fixture.detectChanges();
    expect(component.allowedTransitions(component.selectedRequest())).toEqual(['Approved', 'Rejected', 'Cancelled']);
    expect(byTestId('relief-transition-Fulfilled')).toBeNull();

    (byTestId('relief-transition-Approved') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(byTestId('relief-transition-confirm')).not.toBeNull();
    (byTestId('relief-confirm-transition') as HTMLButtonElement).click();

    const update = http.expectOne(`${LIST}/a/status`);
    expect(update.request.body).toEqual({ status: 2, note: null });
    update.flush(row('a', 2));
    listRequest().flush([row('a', 2)]);
    http.expectOne(SUMMARY).flush(summary);
    fixture.detectChanges();
    expect(component.selectedRequest()?.statusLabel).toBe('Approved');
    expect(component.allowedTransitions(component.selectedRequest())).toEqual(['PartiallyFulfilled', 'Fulfilled']);
  });

  it('shows the server conflict message and does not reload after a rejected action', () => {
    load([row('a', 1)]);
    component.openDetails('a');
    component.requestTransition('Rejected');
    component.confirmTransition(component.selectedRequest()!);
    http.expectOne(`${LIST}/a/status`).flush('Invalid status transition.', { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(byTestId('relief-action-error')?.textContent).toContain('Invalid status transition.');
    expect(component.actionInFlight()).toBe(false);
    // No list request was issued: afterEach verify() would fail otherwise.
  });

  it('does not offer review or status actions for closed requests', () => {
    load([row('a', 6)]);
    component.openDetails('a');
    fixture.detectChanges();
    expect(byTestId('relief-save-review')).toBeNull();
    expect(byTestId('relief-no-actions')).not.toBeNull();
  });
});
