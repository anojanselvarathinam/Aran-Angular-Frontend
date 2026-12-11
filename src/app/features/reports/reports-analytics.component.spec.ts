import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { vi } from 'vitest';
import { ReportsAnalyticsComponent, reportPeriod } from './reports-analytics.component';

const NOW = Date.parse('2026-12-11T06:00:00Z'); // 11:30 on 11 Dec 2026 in Sri Lanka
const NF = '/api/admin/nearfix/reports';
const RL = '/api/rescuelink/admin/reports';

const month = (m: number, count: number, amountLkr = 0) => ({ year: 2026, month: m, count, amountLkr });

const bookings = (from: string, to: string) => ({
  from, toExclusive: to,
  series: { createdAtUtc: [month(11, 4), month(12, 2)], cancelledAtUtc: [month(11, 1)] },
});
const jobs = (from: string, to: string) => ({
  from, toExclusive: to,
  series: { confirmedAtUtc: [month(11, 3), month(12, 1)], terminatedAtUtc: [month(12, 1)], complaintCreatedAtUtc: [month(12, 2)] },
});
const finance = (from: string, to: string) => ({
  from, toExclusive: to,
  series: {
    realPaidAtUtc: [month(11, 2, 30000)],
    realCommissionCalculatedAtPaidUtc: [month(11, 2, 3500)],
    realCommissionCollectedAtUtc: [],
    simulatedPaidAtUtc: [month(12, 3, 45000)],
    simulatedProviderEarningsAtPaidUtc: [month(12, 3, 40000)],
  },
  currentRealOutstandingCommissionLkr: 3500,
});
const relief = {
  requestCount: 5,
  itemSummary: [
    { category: 'Food', itemName: 'Rice', unit: 'kg', requestLines: 3, requestedQuantity: 120 },
    { category: 'Food', itemName: 'Rice', unit: 'packs', requestLines: 1, requestedQuantity: 10 },
    { category: 'Water', itemName: 'Drinking water', unit: 'litres', requestLines: 2, requestedQuantity: 200 },
  ],
  statusSummary: [{ status: 'Submitted', count: 3 }, { status: 'Approved', count: 2 }],
  notes: 'requestedQuantity is the sum of request-line quantities only.',
};
const notImplemented = { status: 501, statusText: 'Not Implemented' };

describe('reportPeriod', () => {
  it('computes Sri Lanka calendar periods', () => {
    expect(reportPeriod('this-month', NOW)).toMatchObject({ from: '2026-12-01', toExclusive: '2027-01-01' });
    expect(reportPeriod('last-month', NOW)).toMatchObject({ from: '2026-11-01', toExclusive: '2026-12-01' });
    expect(reportPeriod('last-7-days', NOW)).toMatchObject({ from: '2026-12-05', toExclusive: '2026-12-12' });
    expect(reportPeriod('all', NOW)).toMatchObject({ toExclusive: '2026-12-12' });
    // 20:00 UTC on 30 Nov is already 1 Dec in Sri Lanka.
    expect(reportPeriod('this-month', Date.parse('2026-11-30T20:00:00Z')).from).toBe('2026-12-01');
  });
});


describe('ReportsAnalyticsComponent (live NearFix and RescueLink report APIs)', () => {
  let fixture: ComponentFixture<ReportsAnalyticsComponent>;
  let component: ReportsAnalyticsComponent;
  let http: HttpTestingController;
  let compiled: HTMLElement;

  const byTestId = (id: string): HTMLElement | null => compiled.querySelector(`[data-testid="${id}"]`);
  const text = (id: string) => byTestId(id)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const expectGet = (url: string): TestRequest => http.expectOne((r) => r.method === 'GET' && r.url === url);
  const render = () => fixture.detectChanges();

  /** Flushes every report request for the current period; overrides replace individual responses. */
  const flushAll = (overrides: Partial<Record<'bookings' | 'jobs' | 'finance' | 'relief', () => void>> = {}) => {
    const b = expectGet(`${NF}/bookings`);
    const { from, toExclusive } = { from: b.request.params.get('from')!, toExclusive: b.request.params.get('toExclusive')! };
    overrides.bookings ? (b.flush({}, { status: 500, statusText: 'Error' })) : b.flush(bookings(from, toExclusive));
    const j = expectGet(`${NF}/jobs`);
    overrides.jobs ? j.flush({}, { status: 500, statusText: 'Error' }) : j.flush(jobs(from, toExclusive));
    const f = expectGet(`${NF}/finance`);
    overrides.finance ? f.flush({}, { status: 500, statusText: 'Error' }) : f.flush(finance(from, toExclusive));
    const r = expectGet(`${RL}/relief`);
    overrides.relief ? r.flush({}, { status: 403, statusText: 'Forbidden' }) : r.flush(relief);
    expectGet(`${RL}/sos`).flush({ detail: 'SOS reporting is unavailable.' }, notImplemented);
    expectGet(`${RL}/donations-deliveries`).flush({ detail: 'Donations and delivery reporting is unavailable.' }, notImplemented);
    render();
  };

  beforeEach(async () => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW);
    await TestBed.configureTestingModule({
      imports: [ReportsAnalyticsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ReportsAnalyticsComponent);
    component = fixture.componentInstance;
    compiled = fixture.nativeElement as HTMLElement;
    render();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    http.verify();
  });

  describe('NearFix', () => {
    it('shows loading placeholders, never zeros, before the reports arrive', () => {
      expect(text('kpi-completed-jobs')).toBe('…');
      expect(text('kpi-commission-collected')).toBe('…');
      expect(byTestId('commercial-loading')).not.toBeNull();
      flushAll();
    });

    it('requests the reports for the selected Sri Lanka period and keeps relief unfiltered for "all"', () => {
      const b = expectGet(`${NF}/bookings`);
      expect(b.request.params.get('from')).toBe(reportPeriod('all', NOW).from);
      expect(b.request.params.get('toExclusive')).toBe('2026-12-12');
      b.flush(bookings('x', 'y'));
      expectGet(`${NF}/jobs`).flush(jobs('x', 'y'));
      expectGet(`${NF}/finance`).flush(finance('x', 'y'));
      const r = expectGet(`${RL}/relief`);
      expect(r.request.params.keys()).toEqual([]);
      r.flush(relief);
      expectGet(`${RL}/sos`).flush({}, notImplemented);
      expectGet(`${RL}/donations-deliveries`).flush({}, notImplemented);

      const select = byTestId('date-range-select') as HTMLSelectElement;
      select.value = 'last-month';
      select.dispatchEvent(new Event('change'));
      const nb = expectGet(`${NF}/bookings`);
      expect(nb.request.params.get('from')).toBe('2026-11-01');
      expect(nb.request.params.get('toExclusive')).toBe('2026-12-01');
      nb.flush(bookings('2026-11-01', '2026-12-01'));
      expectGet(`${NF}/jobs`).flush(jobs('x', 'y'));
      expectGet(`${NF}/finance`).flush(finance('x', 'y'));
      const nr = expectGet(`${RL}/relief`);
      expect(nr.request.params.get('from')).toBe('2026-11-01T00:00:00+05:30');
      expect(nr.request.params.get('to')).toBe('2026-12-01T00:00:00+05:30');
      nr.flush(relief);
      expectGet(`${RL}/sos`).flush({}, notImplemented);
      expectGet(`${RL}/donations-deliveries`).flush({}, notImplemented);
    });

    it('keeps completed jobs, real paid amounts, commission due, collected commission and simulated payments separate', () => {
      flushAll();
      expect(text('kpi-completed-jobs')).toBe('4');
      expect(text('kpi-real-paid-count')).toContain('2 real paid payment(s)');
      expect(text('kpi-real-paid')).toBe('LKR 30,000.00');
      expect(text('kpi-commission-due')).toBe('LKR 3,500.00');
      expect(text('kpi-commission-collected')).toBe('LKR 0.00');
      expect(text('kpi-outstanding-commission')).toContain('LKR 3,500.00');
      expect(text('kpi-simulated-paid')).toBe('LKR 45,000.00');
      expect(text('kpi-simulated-detail')).toContain('3 simulated payment(s)');
      expect(text('kpi-simulated-detail')).toContain('LKR 40,000.00');
      // Simulated card payments never enter real paid or collected figures.
      expect(text('kpi-real-paid')).not.toContain('75,000');
      expect(text('kpi-materials-excluded')).toBe('Not available');
      expect(text('kpi-outstanding-jobs')).toBe('Not available');
      expect(text('kpi-terminated-complaints')).toContain('1 terminated job(s), 2 complaint(s)');
      expect(compiled.textContent).not.toContain('Demo data');
    });

    it('shows the documented backend commission defect', () => {
      flushAll();
      expect(text('commission-defect-notice')).toContain('commission basis can include materials and parts');
    });

    it('builds the monthly table from server series without mixing real and simulated amounts', () => {
      flushAll();
      expect(text('month-row-2026-11')).toContain('4 / 1');
      expect(text('month-row-2026-11')).toContain('30,000.00');
      expect(text('month-row-2026-11')).toContain('3,500.00');
      expect(text('month-row-2026-12')).toContain('45,000.00');
      expect(text('month-row-2026-12')).toContain('3 simulated');
      expect(text('month-row-2026-12')).toContain('0 payment(s)');
    });

    it('shows N/A and an error for a failed report while other reports still load', () => {
      flushAll({ finance: () => undefined });
      expect(text('nearfix-report-error')).toContain('finance report');
      expect(text('kpi-commission-due')).toBe('N/A');
      expect(text('kpi-real-paid')).toBe('N/A');
      expect(text('kpi-completed-jobs')).toBe('4');
      expect(byTestId('commercial-error')).not.toBeNull();
    });

    it('shows an empty state when the server reports no activity', () => {
      expectGet(`${NF}/bookings`).flush({ from: 'a', toExclusive: 'b', series: { createdAtUtc: [], cancelledAtUtc: [] } });
      expectGet(`${NF}/jobs`).flush({ from: 'a', toExclusive: 'b', series: { confirmedAtUtc: [], terminatedAtUtc: [], complaintCreatedAtUtc: [] } });
      expectGet(`${NF}/finance`).flush({ from: 'a', toExclusive: 'b', series: {
        realPaidAtUtc: [], realCommissionCalculatedAtPaidUtc: [], realCommissionCollectedAtUtc: [],
        simulatedPaidAtUtc: [], simulatedProviderEarningsAtPaidUtc: [] }, currentRealOutstandingCommissionLkr: 0 });
      expectGet(`${RL}/relief`).flush({ requestCount: 0, itemSummary: [], statusSummary: [], notes: '' });
      expectGet(`${RL}/sos`).flush({}, notImplemented);
      expectGet(`${RL}/donations-deliveries`).flush({}, notImplemented);
      render();
      expect(byTestId('empty-commercial')).not.toBeNull();
      expect(text('kpi-completed-jobs')).toBe('0');
    });

    it('treats a report missing a series as malformed, not as zero', () => {
      expectGet(`${NF}/bookings`).flush({ from: 'a', toExclusive: 'b', series: { createdAtUtc: [] } });
      expectGet(`${NF}/jobs`).flush(jobs('a', 'b'));
      expectGet(`${NF}/finance`).flush(finance('a', 'b'));
      expectGet(`${RL}/relief`).flush(relief);
      expectGet(`${RL}/sos`).flush({}, notImplemented);
      expectGet(`${RL}/donations-deliveries`).flush({}, notImplemented);
      render();
      expect(component.bookingsReport().state).toBe('error');
    });
  });

  describe('RescueLink', () => {
    beforeEach(() => {
      component.setTab('rescuelink');
    });

    it('shows Not available for SOS and donation reports the server does not implement', () => {
      flushAll();
      expect(text('kpi-sos-server-received')).toBe('Not available');
      expect(text('kpi-sos-awaiting-review')).toBe('Not available');
      expect(text('kpi-confirmed-delivered')).toBe('Not available');
      expect(text('kpi-pending-deliveries')).toBe('Not available');
      expect(text('kpi-offline-drafts')).toBe('Not available');
      expect(text('sos-report-state')).toContain('SOS reporting is not implemented by the backend.');
      expect(text('sos-report-state')).not.toContain('unavailable');
      expect(text('donations-report-message')).toContain('Donation and delivery reporting is not implemented by the backend.');
      expect(text('donations-report-message')).not.toContain('unavailable');
    });

    it('lists relief items per unit without aggregating incompatible units', () => {
      flushAll();
      expect(text('kpi-relief-requests')).toBe('5');
      expect(text('relief-row-0')).toContain('120 kg');
      expect(text('relief-row-1')).toContain('10 packs');
      expect(text('relief-row-2')).toContain('200 litres');
      expect(compiled.textContent).not.toContain('130');
      expect(text('relief-status-summary')).toContain('Submitted 3');
      expect(text('relief-status-summary')).toContain('Approved 2');
    });

    it('shows an error, not an empty list, when the relief report fails', () => {
      flushAll({ relief: () => undefined });
      expect(text('relief-error')).toContain('not authorized');
      expect(text('kpi-relief-requests')).toBe('N/A');
      expect(byTestId('relief-empty')).toBeNull();
    });
  });

  it('keeps the full-width root layout', () => {
    flushAll();
    const rootDiv = compiled.firstElementChild as HTMLElement;
    expect(rootDiv.classList.contains('w-full')).toBe(true);
    expect(rootDiv.classList.contains('min-w-0')).toBe(true);
  });
});
