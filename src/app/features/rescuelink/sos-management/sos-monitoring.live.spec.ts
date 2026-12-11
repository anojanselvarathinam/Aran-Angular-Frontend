import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { SosMonitoringComponent } from './sos-monitoring.component';

const LIST = '/api/admin/sos';
const SUMMARY = '/api/rescuelink/admin/dashboard/summary';

// Shape of AdminSosController.AdminSummary as serialised by the backend.
function sos(id: string, extra: Record<string, unknown> = {}) {
  return {
    id, clientRequestId: `c-${id}`, reporterType: 'RegisteredUser', isForSelf: true, affectedPersonName: null,
    emergencyCategory: 'Flood', locationDescription: 'Ratnapura town', nearbyLandmark: null, latitude: 6.68, longitude: 80.4,
    affectedPeopleCount: 3, urgency: 'High', reviewStatus: 'AwaitingReview', serverReceiptStatus: 'Received',
    personalSmsStatus: 'NotSent', demonstrationReceiverStatus: 'NotSent', demonstrationSmsStatus: 'NotSent',
    serverReceivedAtUtc: '2026-12-10T08:00:00Z', ...extra,
  };
}

const summary = {
  reliefRequests: 0,
  reliefByStatus: [],
  sos: { total: 61, byReviewStatus: [{ status: 'AwaitingReview', count: 40 }, { status: 'Reviewed', count: 21 }] },
};

describe('SosMonitoringComponent (live API)', () => {
  let fixture: ComponentFixture<SosMonitoringComponent>;
  let component: SosMonitoringComponent;
  let http: HttpTestingController;

  const listRequest = (): TestRequest => http.expectOne((r) => r.url === LIST);
  const byTestId = (id: string): HTMLElement | null => fixture.nativeElement.querySelector(`[data-testid="${id}"]`);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SosMonitoringComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SosMonitoringComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function respond(items: unknown[], total: number, page = 1, summaryBody: object | null = summary): void {
    const list = listRequest();
    expect(list.request.params.get('page')).toBe(String(page));
    expect(list.request.params.get('pageSize')).toBe('25');
    list.flush({ page, pageSize: 25, total, items });
    http.expectOne(SUMMARY).flush(summaryBody);
    fixture.detectChanges();
  }

  it('shows a loading state and no demo incidents before the server responds', () => {
    expect(byTestId('sos-loading')).not.toBeNull();
    expect(component.allIncidents()).toEqual([]);
    expect(fixture.nativeElement.textContent).not.toContain('SOS-1045');
    respond([], 0);
  });

  it('displays the category and urgency exactly as received, never substituting Flood', () => {
    respond([
      sos('a', { emergencyCategory: 'Gas leak', urgency: 'Life threatening' }),
      sos('b', { emergencyCategory: null, urgency: null }),
    ], 2);
    const [a, b] = ['a', 'b'].map((id) => component.allIncidents().find((i) => i.id === id)!);
    expect(a.category).toBe('Gas leak');
    expect(a.reportedUrgency).toBe('Life threatening');
    expect(b.category).toBe('Not specified');
    expect(b.reportedUrgency).toBe('Not specified');
    const rowText = byTestId('view-details-a')!.closest('tr')!.textContent!;
    expect(rowText).toContain('Gas leak');
    expect(rowText).toContain('Life threatening');
    expect(rowText).not.toContain('Flood');
    expect(rowText).not.toContain('Moderate');
  });

  it('shows a missing people count as "Not reported" and offers only received urgency values', () => {
    respond([sos('a', { affectedPeopleCount: null, urgency: null }), sos('b', { urgency: 'High' })], 2);
    const a = component.allIncidents().find((i) => i.id === 'a')!;
    expect(a.affectedCount).toBeNull();
    const rowText = byTestId('view-details-a')!.closest('tr')!.textContent!;
    expect(rowText).toContain('Not reported');
    expect(rowText).not.toMatch(/\b0 persons/);
    const options = [...fixture.nativeElement.querySelectorAll('#urgency-filter option')].map((o: Element) => o.textContent!.trim());
    expect(options).toEqual(['All Urgencies', 'High', 'Not specified']);
  });

  it('pages through results using the server total', () => {
    respond(Array.from({ length: 25 }, (_, i) => sos(`p1-${i}`)), 61);
    expect(component.totalPages()).toBe(3);
    expect(byTestId('sos-page-range')?.textContent).toContain('1–25 of 61');
    expect((byTestId('sos-prev-page') as HTMLButtonElement).disabled).toBe(true);

    (byTestId('sos-next-page') as HTMLButtonElement).click();
    respond([sos('p2-0')], 61, 2);
    expect(component.page()).toBe(2);
    expect(component.allIncidents().map((i) => i.id)).toEqual(['p2-0']);
    expect(byTestId('sos-page-range')?.textContent).toContain('26–50 of 61');
  });

  it('filters review status on the server and returns to the first page', () => {
    respond([sos('a')], 61);
    component.page.set(2);
    const select = fixture.nativeElement.querySelector('#status-filter') as HTMLSelectElement;
    select.value = 'Reviewed';
    select.dispatchEvent(new Event('change'));
    const filtered = listRequest();
    expect(filtered.request.params.get('status')).toBe('Reviewed');
    expect(filtered.request.params.get('page')).toBe('1');
    filtered.flush({ page: 1, pageSize: 25, total: 0, items: [] });
    http.expectOne(SUMMARY).flush(summary);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No SOS incident reports available');
    expect(byTestId('sos-pagination')).toBeNull();
  });

  it('uses server-wide review totals for the KPI cards', () => {
    respond([sos('a')], 61);
    expect(component.totalReceivedCount()).toBe(61);
    expect(component.awaitingReviewCount()).toBe(40);
    expect(component.underReviewCount()).toBe(0);
    expect(byTestId('kpi-total-received')?.textContent?.trim()).toBe('61');
  });

  it('shows an unavailable state, not zero, when the API rejects the session', () => {
    listRequest().flush({}, { status: 401, statusText: 'Unauthorized' });
    http.expectOne(SUMMARY).flush({}, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();
    expect(component.loadState()).toBe('error');
    expect(byTestId('sos-load-error')?.textContent).toContain('session has expired');
    expect(byTestId('kpi-total-received')?.textContent?.trim()).toBe('–');
    expect(component.allIncidents()).toEqual([]);
  });

  it('loads the full report on open without displaying contact phone numbers', () => {
    respond([sos('a')], 1);
    component.openDetails('a');
    http.expectOne(`${LIST}/a`).flush({
      request: sos('a'), description: 'Water rising fast', reporterPhone: '+94770000000', affectedPersonPhone: null,
      correctedLatitude: 6.7, correctedLongitude: 80.41, locationCorrectionReason: 'Matched landmark',
    });
    fixture.detectChanges();
    const current = component.selectedIncident()!;
    expect(current.situationSummary).toBe('Water rising fast');
    expect(current.locationCorrected).toBe(true);
    expect(fixture.nativeElement.textContent).not.toContain('+94770000000');
    // The API does not report how the location was captured, so it is never shown as GPS.
    expect(current.locationSource).toBe('Coordinates provided (source not reported)');
    expect(fixture.nativeElement.querySelector('[data-testid="location-source"]')?.textContent).not.toContain('GPS');
  });

  it('reports a failed review action and reloads after a successful one', () => {
    respond([sos('a')], 1);
    component.reviewIncident('a', 'UnderReview');
    const failed = http.expectOne(`${LIST}/a/review`);
    expect(failed.request.body).toEqual({ status: 'UnderReview', note: null });
    failed.flush('Request already has this review status.', { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(byTestId('sos-action-error')?.textContent).toContain('already has this review status');

    component.reviewIncident('a', 'Reviewed', 'Checked');
    http.expectOne(`${LIST}/a/review`).flush({});
    respond([sos('a', { reviewStatus: 'Reviewed' })], 1);
    expect(component.allIncidents()[0].reviewStatus).toBe('Reviewed');
  });
});
