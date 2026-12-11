import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { PaymentsComponent } from './payments.component';
import { approvedCommissionLkr, parseCommission, parsePayment, parseProviderFinance } from '../nearfix-admin-api.service';

const BASE = '/api/admin/nearfix';

// Shapes of AdminPayment / AdminCommission / AdminProviderFinance / CommissionRates as the backend serialises them.
function payment(id: string, extra: Record<string, unknown> = {}) {
  return {
    paymentId: id, jobId: 'j1', providerId: 'p1', customerUserId: 'c1', method: 'Cash', status: 'Paid', isSimulated: false,
    labourLkr: 8000, transportLkr: 0, totalLkr: 8000, commissionLkr: 800, previousCommissionDeductedLkr: 0,
    netCardEarningsLkr: 0, commissionVersionId: 'v1', createdAtUtc: '2026-12-09T15:40:00Z', paidAtUtc: '2026-12-09T15:45:00Z',
    ...extra,
  };
}

function commission(paymentId: string, extra: Record<string, unknown> = {}) {
  return {
    paymentId, jobId: 'j1', providerId: 'p1', rateVersionId: 'v1', paidAtUtc: '2026-12-09T15:45:00Z',
    calculatedLkr: 800, dueLkr: 800, collectedLkr: 0, realOutstandingLkr: 800, simulatedDeductedLkr: 0, ...extra,
  };
}

const finance = {
  realPaidLabourLkr: 8000, realPaidTransportLkr: 0, realCommissionCalculatedLkr: 800, realCommissionCollectedLkr: 0,
  realOutstandingCommissionLkr: 800, simulatedCardPaymentsLkr: 0, simulatedCommissionDeductionsLkr: 0, simulatedProviderEarningsLkr: 0,
};

const rates = (extra: Record<string, unknown> = {}) => ({
  firstRatePercent: 10, secondRatePercent: 15, remainingRatePercent: 20, versionId: 'v1', effectiveAtUtc: '2026-01-01T00:00:00Z', ...extra,
});

const page = (items: unknown[], totalCount = items.length) => ({ items, page: 1, pageSize: 25, totalCount });

const job = (status: string) => ({
  jobId: 'j1', bookingId: 'b1', customerUserId: 'c1', providerId: 'p1', categoryId: 'k1', status, createdAtUtc: '2026-12-09T15:00:00Z',
});

describe('PaymentsComponent (live NearFix finance API)', () => {
  let fixture: ComponentFixture<PaymentsComponent>;
  let component: PaymentsComponent;
  let http: HttpTestingController;

  const byTestId = (id: string): HTMLElement | null => fixture.nativeElement.querySelector(`[data-testid="${id}"]`);
  const expectGet = (path: string): TestRequest => http.expectOne((r) => r.url === `${BASE}/${path}`);
  const start = (ratesBody: Record<string, unknown> = rates()) => {
    expectGet('settings/commission').flush(ratesBody);
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PaymentsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('lists real payments with no demo records, distinguishing cash, card and simulated', () => {
    start();
    expect(fixture.nativeElement.textContent).not.toContain('NF-6840');
    expectGet('payments').flush(page([payment('pay1'), payment('pay2', { method: 'Card', isSimulated: true, status: 'Pending', paidAtUtc: null })]));
    fixture.detectChanges();
    expect(byTestId('payment-row-pay1')!.textContent).toContain('Cash · Real');
    const simulated = byTestId('payment-row-pay2')!.textContent!;
    expect(simulated).toContain('Card · Simulated');
    expect(simulated).toContain('Not paid');
    expect(byTestId('rates-match')).not.toBeNull();
  });

  it('sends status, method, simulated and local-day date filters to the server', () => {
    start();
    expectGet('payments').flush(page([]));
    component.payments.filter('AwaitingCashConfirmation');
    expect(expectGet('payments').request.params.get('status')).toBe('AwaitingCashConfirmation');

    const sim = byTestId('simulated-filter') as HTMLSelectElement;
    sim.value = 'true';
    sim.dispatchEvent(new Event('change'));
    const req = expectGet('payments');
    expect(req.request.params.get('isSimulated')).toBe('true');
    expect(req.request.params.get('status')).toBe('AwaitingCashConfirmation');

    const to = byTestId('to-filter') as HTMLInputElement;
    to.value = '2026-12-10';
    to.dispatchEvent(new Event('change'));
    expect(expectGet('payments').request.params.get('toUtc')).toBe(new Date(2026, 11, 11).toISOString());
  });

  it('shows an error and no figures when the payments API fails', () => {
    start();
    expectGet('payments').flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(byTestId('list-error')?.textContent).toContain('not authorized');
    expect(byTestId('pagination')).toBeNull();
  });

  it('treats a missing amount as malformed, never as LKR 0', () => {
    start();
    const { totalLkr: _omitted, ...withoutTotal } = payment('pay1');
    expectGet('payments').flush(page([withoutTotal]));
    fixture.detectChanges();
    expect(component.payments.state()).toBe('error');
    expect(fixture.nativeElement.textContent).not.toContain('LKR 0.00');
  });

  it('reports rate settings that conflict with the approved model without overriding them', () => {
    start(rates({ secondRatePercent: 12 }));
    expectGet('payments').flush(page([]));
    fixture.detectChanges();
    expect(byTestId('rates-conflict')).not.toBeNull();
    expect(byTestId('rates')!.textContent).toContain('12%');
  });

  it('keeps a real cash commission outstanding until the backend records collection', () => {
    start();
    expectGet('payments').flush(page([payment('pay1')]));
    component.openPayment('j1', 'pay1');
    expectGet('payments').flush(page([payment('pay1')]));
    expectGet('jobs/j1').flush(job('Completed'));
    expectGet('commissions').flush(page([commission('pay1')]));
    fixture.detectChanges();
    expect(byTestId('detail-job-status')?.textContent).toContain('Completed');
    expect(byTestId('detail-payment-status')?.textContent).toContain('Paid');
    expect(byTestId('detail-method')?.textContent).toContain('Cash · Real');
    expect(byTestId('commission-calculated')?.textContent).toContain('800.00');
    expect(byTestId('commission-collected')?.textContent).toContain('LKR 0.00');
    expect(byTestId('commission-outstanding')?.textContent).toContain('800.00');
    expect(byTestId('commission-conflict')).toBeNull();
    expect(byTestId('detail-materials')?.textContent).toContain('Not recorded separately');
  });

  it('separates the backend commission basis from the job labour record and never claims compliance', () => {
    start();
    expectGet('payments').flush(page([]));
    component.openPayment('j1', 'pay1');
    // Mirrors the live record: quotation-based basis 2,500 (materials), booking labour 8,000, commission 250.
    expectGet('payments').flush(page([payment('pay1', { labourLkr: 2500, totalLkr: 2500, commissionLkr: 250 })]));
    expectGet('jobs/j1').flush({ ...job('Completed'), labourChargeLkr: 8000 });
    expectGet('commissions').flush(page([commission('pay1', { calculatedLkr: 250, dueLkr: 250, realOutstandingLkr: 250 })]));
    fixture.detectChanges();
    expect(byTestId('detail-labour')?.textContent).toContain('2,500.00');
    expect(byTestId('detail-job-labour')?.textContent).toContain('8,000.00');
    expect(byTestId('detail-eligible-labour')?.textContent).toContain('Not verifiable');
    expect(byTestId('basis-mismatch')).not.toBeNull();
    expect(byTestId('commission-rate-check')?.textContent).toContain('Compliance is not confirmed');
    expect(byTestId('commission-collected')?.textContent).toContain('LKR 0.00');
    expect(byTestId('commission-outstanding')?.textContent).toContain('250.00');
  });

  it('does not flag a basis mismatch when the job labour record is missing', () => {
    start();
    expectGet('payments').flush(page([]));
    component.openPayment('j1', 'pay1');
    expectGet('payments').flush(page([payment('pay1')]));
    expectGet('jobs/j1').flush(job('Completed'));
    expectGet('commissions').flush(page([commission('pay1')]));
    fixture.detectChanges();
    expect(byTestId('detail-job-labour')?.textContent).toContain('Not recorded');
    expect(byTestId('basis-mismatch')).toBeNull();
  });

  it('shows no commission for an unpaid attempt, even on a completed job', () => {
    start();
    expectGet('payments').flush(page([]));
    component.openPayment('j1', 'pay2');
    expectGet('payments').flush(page([payment('pay2', { status: 'AwaitingCashConfirmation', commissionLkr: 0, paidAtUtc: null })]));
    expectGet('jobs/j1').flush(job('Completed'));
    fixture.detectChanges();
    expect(byTestId('detail-job-status')?.textContent).toContain('Completed');
    expect(byTestId('detail-payment-status')?.textContent).toContain('Awaiting cash confirmation');
    expect(byTestId('commission-none')).not.toBeNull();
    expect(byTestId('commission-calculated')).toBeNull();
    http.expectNone((r) => r.url === `${BASE}/commissions`);
  });

  it('marks simulated card payments as not due and flags a commission that differs from the approved model', () => {
    start();
    expectGet('payments').flush(page([]));
    component.openPayment('j1', 'pay3');
    expectGet('payments').flush(page([payment('pay3', { method: 'Card', isSimulated: true, labourLkr: 60000, totalLkr: 60000, commissionLkr: 9000 })]));
    expectGet('jobs/j1').flush(job('Completed'));
    expectGet('commissions').flush(page([commission('pay3', { calculatedLkr: 9000, dueLkr: 0, collectedLkr: 0, realOutstandingLkr: 0, simulatedDeductedLkr: 9000 })]));
    fixture.detectChanges();
    expect(byTestId('simulated-notice')).not.toBeNull();
    expect(byTestId('commission-due')?.textContent).toContain('Not due (simulated)');
    // Approved: 1,000 + 6,000 + 2,000 = 9,000 → no conflict.
    expect(byTestId('commission-conflict')).toBeNull();
    component.commission.set(parseCommission(commission('pay3', { calculatedLkr: 9500 })));
    fixture.detectChanges();
    expect(byTestId('commission-conflict')?.textContent).toContain('9,000.00');
  });

  it('reports partial failures and a missing commission record separately', () => {
    start();
    expectGet('payments').flush(page([]));
    component.openPayment('j1', 'pay1');
    expectGet('payments').flush(page([payment('pay1')]));
    expectGet('jobs/j1').flush({}, { status: 500, statusText: 'Server Error' });
    expectGet('commissions').flush(page([]));
    fixture.detectChanges();
    expect(byTestId('detail-job-status')?.textContent).toContain('Unavailable');
    expect(byTestId('commission-missing')).not.toBeNull();

    component.openPayment('j1', 'pay1');
    expectGet('payments').flush(page([payment('pay1')]));
    expectGet('jobs/j1').flush(job('Completed'));
    expectGet('commissions').flush({}, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    expect(byTestId('commission-error')?.textContent).toContain('unknown');
  });

  it('loads per-provider outstanding balances on their tab', () => {
    start();
    expectGet('payments').flush(page([]));
    component.setTab('outstanding');
    expectGet('commissions/outstanding').flush(page([{ providerId: 'p1', finance, realNetEarningsLkr: 7200, paidCashReceipts: 1, paidSimulatedCards: 0 }]));
    fixture.detectChanges();
    const row = byTestId('outstanding-row-p1')!.textContent!;
    expect(row).toContain('800.00');
    expect(row).toContain('1 real cash · 0 simulated card');
  });
});

describe('NearFix finance parsing and approved commission model', () => {
  it('computes the approved progressive commission at the tier boundaries', () => {
    expect(approvedCommissionLkr(0)).toBe(0);
    expect(approvedCommissionLkr(8000)).toBe(800);
    expect(approvedCommissionLkr(10000)).toBe(1000);
    expect(approvedCommissionLkr(50000)).toBe(7000);
    expect(approvedCommissionLkr(60000)).toBe(9000);
    expect(approvedCommissionLkr(10000.05)).toBe(1000.01);
  });

  it('keeps confirmed zeros and rejects null or text amounts', () => {
    expect(parsePayment(payment('p', { transportLkr: 0 })).transportLkr).toBe(0);
    expect(() => parsePayment(payment('p', { transportLkr: null }))).toThrow();
    expect(() => parsePayment(payment('p', { totalLkr: '8000' }))).toThrow();
    expect(() => parsePayment(payment('p', { isSimulated: undefined }))).toThrow();
    expect(() => parseCommission(commission('p', { collectedLkr: null }))).toThrow();
    expect(() => parseProviderFinance({ providerId: 'p1', finance: {}, realNetEarningsLkr: 0, paidCashReceipts: 0, paidSimulatedCards: 0 })).toThrow();
  });
});
