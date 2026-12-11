import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { DisasterAlertsComponent } from './disaster-alerts.component';
import { parseDisaster } from '../rescuelink-admin-api.service';

const URL = '/api/rescuelink/admin/disasters';
const HOUR = 3_600_000;
const iso = (offsetMs: number) => new Date(Date.now() + offsetMs).toISOString();

// DisasterInformationResponseDto with numeric enums, as the backend serialises it.
// verificationStatus: 0 Pending, 1 Verified, 2 Rejected. publicationStatus: 0 Draft, 1 Scheduled, 2 Published, 3 Archived.
function disaster(id: string, extra: Record<string, unknown> = {}) {
  return {
    id, titleEnglish: `Title ${id}`, titleSinhala: 's', titleTamil: 't',
    contentEnglish: `Summary ${id}`, contentSinhala: 'c', contentTamil: 'c',
    category: 'Flood', sourceAttribution: 'DMC bulletin',
    verificationStatus: 1, publicationStatus: 2,
    createdAt: iso(-48 * HOUR), updatedAt: iso(-HOUR), publishedAt: iso(-24 * HOUR), expiresAt: iso(24 * HOUR),
    ...extra,
  };
}

const records = () => [
  disaster('a-active'),
  disaster('b-expired', { expiresAt: iso(-HOUR) }),
  disaster('c-draft', { verificationStatus: 0, publicationStatus: 0, publishedAt: null, expiresAt: null }),
  disaster('d-noexpiry', { expiresAt: null, category: 'Cyclone' }),
  disaster('e-rejected', { verificationStatus: 2, publicationStatus: 3 }),
];

describe('DisasterAlertsComponent (live RescueLink admin disaster API)', () => {
  let fixture: ComponentFixture<DisasterAlertsComponent>;
  let component: DisasterAlertsComponent;
  let http: HttpTestingController;
  let compiled: HTMLElement;

  const byTestId = (id: string): HTMLElement | null => compiled.querySelector(`[data-testid="${id}"]`);
  const text = (id: string) => byTestId(id)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const expectList = (): TestRequest => http.expectOne((r) => r.method === 'GET' && r.url === URL);
  const start = (items: unknown[] = records()) => {
    expectList().flush(items);
    fixture.detectChanges();
  };
  const rowIds = () => Array.from(compiled.querySelectorAll('tbody tr[data-testid^="row-"]')).map((r) => r.getAttribute('data-testid')!.slice(4));
  const openDetail = (id: string, body: unknown = records().find((r) => r.id === id)) => {
    (byTestId(`view-details-${id}`) as HTMLButtonElement).click();
    http.expectOne((r) => r.method === 'GET' && r.url === `${URL}/${id}`).flush(body as object);
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DisasterAlertsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(DisasterAlertsComponent);
    component = fixture.componentInstance;
    compiled = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('loads every record from the admin endpoint with no demo data', () => {
    expect(byTestId('list-loading')).not.toBeNull();
    expect(text('kpi-total-alerts')).toBe('…');
    start();
    expect(text('live-badge')).toBe('Live admin records');
    expect(compiled.textContent).not.toMatch(/demo|DA-100/i);
    expect(rowIds()).toEqual(['a-active', 'b-expired', 'c-draft', 'd-noexpiry', 'e-rejected']);
  });

  it('maps numeric verification and publication enums and keeps them separate from expiry', () => {
    start();
    expect(text('verification-a-active')).toBe('Verified');
    expect(text('verification-c-draft')).toContain('Pending verification');
    expect(text('verification-e-rejected')).toContain('Rejected');
    expect(text('publication-a-active')).toBe('Publication: Published');
    expect(text('publication-c-draft')).toBe('Publication: Draft');
    expect(text('publication-e-rejected')).toBe('Publication: Archived');
    expect(text('expiry-b-expired')).toBe('Expired notice');
    expect(text('expiry-c-draft')).toBe('No expiry specified');
    expect(text('expiry-a-active')).toMatch(/^Expires /);
  });

  it('treats only published, verified, unexpired records as active; missing expiry alone does not make a record active', () => {
    start();
    expect(byTestId('active-a-active')).not.toBeNull();
    expect(byTestId('active-d-noexpiry')).not.toBeNull(); // published + verified, no expiry specified
    expect(byTestId('active-c-draft')).toBeNull(); // no expiry, but draft and pending
    expect(byTestId('active-b-expired')).toBeNull();
    expect(byTestId('active-e-rejected')).toBeNull(); // not yet expired, but rejected and archived
  });

  it('computes KPI counts from the actual admin records against the current time', () => {
    start();
    expect(text('kpi-total-alerts')).toBe('5');
    expect(text('kpi-active-alerts')).toBe('2');
    expect(text('kpi-unverified-alerts')).toBe('2');
    expect(text('kpi-expired-alerts')).toBe('1');
  });

  it('shows district and severity as Not recorded with their filter and sorts disabled', () => {
    start();
    const district = byTestId('district-filter') as HTMLSelectElement;
    expect(district.disabled).toBe(true);
    expect(byTestId('district-header')?.querySelector('button')).toBeNull();
    expect(byTestId('severity-header')?.querySelector('button')).toBeNull();
    const row = byTestId('row-a-active')!;
    expect(row.textContent).toContain('Not recorded');
    expect(row.textContent).toContain('Severity: Not recorded');
  });

  it('filters by search and active/expired status, and resets filters', () => {
    start();
    component.searchQuery.set('cyclone');
    fixture.detectChanges();
    expect(rowIds()).toEqual(['d-noexpiry']);
    component.clearFilters();
    const status = byTestId('status-filter') as HTMLSelectElement;
    status.value = 'Active';
    status.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(rowIds()).toEqual(['a-active', 'd-noexpiry']);
    status.value = 'Expired';
    status.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(rowIds()).toEqual(['b-expired']);
    (byTestId('reset-filters-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(rowIds().length).toBe(5);
  });

  it('sorts by Alert ID in both directions', () => {
    start([disaster('b'), disaster('c'), disaster('a')]);
    expect(rowIds()).toEqual(['b', 'c', 'a']); // server order
    (byTestId('sort-id-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(rowIds()).toEqual(['a', 'b', 'c']);
    (byTestId('sort-id-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(rowIds()).toEqual(['c', 'b', 'a']);
  });

  it('shows the server empty state and an error with Retry, never fake records', () => {
    expectList().flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(text('list-error')).toContain('not authorized');
    expect(text('kpi-total-alerts')).toBe('N/A');
    expect(byTestId('empty-state')).toBeNull();
    (byTestId('list-error')!.querySelector('button') as HTMLButtonElement).click();
    start([]);
    expect(text('empty-state')).toContain('The server returned no disaster records.');
    expect(text('kpi-total-alerts')).toBe('0');
  });

  it('rejects malformed records instead of guessing', () => {
    expect(() => parseDisaster({ ...disaster('x'), verificationStatus: 7 })).toThrow();
    expect(() => parseDisaster({ ...disaster('x'), titleEnglish: undefined })).toThrow();
    expect(parseDisaster({ ...disaster('x'), expiresAt: null }).expiresAt).toBeNull();
    start();
  });

  it('loads the detail from the admin detail endpoint and shows separate states for an unverified draft', () => {
    start();
    openDetail('c-draft');
    expect(byTestId('alert-details-view')).not.toBeNull();
    expect(text('detail-alert-id')).toBe('c-draft');
    expect(text('detail-verification-state')).toContain('Pending verification');
    expect(text('detail-publication-state')).toBe('Draft');
    expect(text('detail-expiry-status')).toBe('Not active');
    expect(text('detail-expiry')).toBe('No expiry specified');
    expect(text('detail-published')).toBe('Not published');
    expect(text('detail-district')).toBe('Not recorded');
    expect(text('detail-severity')).toBe('Not recorded');
    expect(text('detail-summary')).toBe('Summary c-draft');
    expect(byTestId('unverified-warning-banner')).not.toBeNull();
    expect(byTestId('expired-archive-banner')).toBeNull();
    const broadcast = byTestId('broadcast-btn') as HTMLButtonElement;
    expect(broadcast.disabled).toBe(true);
  });

  it('labels an expired record clearly in the detail view', () => {
    start();
    openDetail('b-expired');
    expect(text('detail-expiry-status')).toBe('Expired notice');
    expect(byTestId('expired-archive-banner')).not.toBeNull();
    expect(byTestId('unverified-warning-banner')).toBeNull();
  });

  it('shows a detail error (for example 404) without falling back to list data', () => {
    start();
    (byTestId('view-details-a-active') as HTMLButtonElement).click();
    http.expectOne(`${URL}/a-active`).flush({}, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(text('detail-error')).toContain('not found');
    expect(byTestId('detail-alert-id')).toBeNull();
  });

  it('navigates previous/next through the current results and returns to the list', () => {
    start();
    openDetail('a-active');
    expect(text('record-counter')).toBe('1 / 5');
    expect((byTestId('prev-record-btn') as HTMLButtonElement).disabled).toBe(true);
    (byTestId('next-record-btn') as HTMLButtonElement).click();
    http.expectOne(`${URL}/b-expired`).flush(records()[1]);
    fixture.detectChanges();
    expect(text('record-counter')).toBe('2 / 5');
    expect(text('detail-alert-id')).toBe('b-expired');
    (byTestId('back-to-list-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(byTestId('alert-details-view')).toBeNull();
    expect(rowIds().length).toBe(5);
  });

  it('does not open details when a table row is clicked', () => {
    start();
    (byTestId('row-a-active') as HTMLElement).click();
    fixture.detectChanges();
    expect(component.isDetailView()).toBe(false);
    http.expectNone(`${URL}/a-active`);
  });

  it('keeps w-full min-w-0 and no max-w-* or mx-auto on the page root', () => {
    start();
    const root = compiled.firstElementChild as HTMLElement;
    expect(root.classList.contains('w-full')).toBe(true);
    expect(root.classList.contains('min-w-0')).toBe(true);
    expect(root.className).not.toMatch(/max-w-/);
    expect(root.className).not.toMatch(/\bmx-auto\b/);
  });
});
