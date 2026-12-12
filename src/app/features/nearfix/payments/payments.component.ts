import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Observable } from 'rxjs';
import { AdminLoadState, describeAdminHttpError } from '../../../core/services/admin-http-error';
import { PAGE_SIZE, PagedList, localDayStartUtc } from '../nearfix-paged-list';
import { ChargesSettingsComponent } from './charges-settings.component';
import {
  AdminCommission,
  AdminJob,
  AdminPage,
  AdminPayment,
  CommissionRates,
  NearFixAdminApi,
  NEARFIX_MAX_PAGE_SIZE,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  PaymentFilter,
  ProviderFinance,
  approvedCommissionLkr,
  humanizeNearFixEnum,
  ratesMatchApproved,
} from '../nearfix-admin-api.service';

export type PaymentsTab = 'payments' | 'commissions' | 'outstanding' | 'charges';

/** Difference smaller than half a cent is treated as equal. */
const CENT_TOLERANCE = 0.005;

/**
 * NearFix payments and commission (read-only). Job completion, customer payment, commission due,
 * commission collected and outstanding balances come from separate backend records and are never inferred.
 */
@Component({
  selector: 'app-payments',
  standalone: true,
  imports: [CommonModule, ChargesSettingsComponent],
  templateUrl: './payments.component.html',
  styleUrl: './payments.component.css',
})
export class PaymentsComponent implements OnInit {
  private readonly api = inject(NearFixAdminApi);

  readonly paymentStatuses = PAYMENT_STATUSES;
  readonly paymentMethods = PAYMENT_METHODS;

  readonly tab = signal<PaymentsTab>('payments');
  readonly method = signal<string>('');
  readonly simulated = signal<'' | 'true' | 'false'>('');
  readonly fromDate = signal<string>('');
  readonly toDate = signal<string>('');
  readonly dateRangeInvalid = computed(() => !!this.fromDate() && !!this.toDate() && this.fromDate() > this.toDate());

  readonly payments: PagedList<AdminPayment> = new PagedList<AdminPayment>(
    (page: number): Observable<AdminPage<AdminPayment>> =>
      this.api.payments(page, PAGE_SIZE, { ...this.sharedFilter(), status: this.payments.status() || null }),
    'payments'
  );
  readonly commissions: PagedList<AdminCommission> = new PagedList<AdminCommission>(
    (page: number): Observable<AdminPage<AdminCommission>> => this.api.commissions(page, PAGE_SIZE, this.sharedFilter()),
    'commissions'
  );
  readonly outstanding: PagedList<ProviderFinance> = new PagedList<ProviderFinance>(
    (page: number): Observable<AdminPage<ProviderFinance>> => this.api.outstanding(page, PAGE_SIZE),
    'outstanding commission balances'
  );

  readonly rates = signal<CommissionRates | null>(null);
  readonly ratesError = signal<string | null>(null);
  readonly ratesConflict = computed(() => {
    const rates = this.rates();
    return rates !== null && !ratesMatchApproved(rates);
  });

  // Payment detail
  readonly detailState = signal<AdminLoadState | null>(null);
  readonly detailError = signal<string | null>(null);
  readonly selected = signal<AdminPayment | null>(null);
  readonly attemptCount = signal<number | null>(null);
  readonly job = signal<AdminJob | null>(null);
  readonly jobError = signal<string | null>(null);
  readonly commission = signal<AdminCommission | null>(null);
  readonly commissionState = signal<AdminLoadState | 'none'>('loading');
  readonly commissionError = signal<string | null>(null);
  private detailGeneration = 0;

  ngOnInit(): void {
    this.payments.load();
    this.api.commissionRates().subscribe({
      next: (rates) => this.rates.set(rates),
      error: (error: unknown) => this.ratesError.set(describeAdminHttpError(error, 'load the commission rates')),
    });
  }

  label(value: string | null | undefined): string {
    return value ? humanizeNearFixEnum(value) : 'Not recorded';
  }

  /** Cash, card and simulated are distinguished from the backend's method and isSimulated fields. */
  methodLabel(payment: { method: string; isSimulated: boolean }): string {
    return `${this.label(payment.method)} · ${payment.isSimulated ? 'Simulated' : 'Real'}`;
  }

  money(value: number | null | undefined): string {
    return value === null || value === undefined
      ? 'Not recorded'
      : `LKR ${value.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  short(id: string): string {
    return id.slice(0, 8);
  }

  /** Approved-model commission for the recorded labour when it differs from the backend's figure; otherwise null. */
  commissionConflict(labourLkr: number, backendCommissionLkr: number): number | null {
    const expected = approvedCommissionLkr(labourLkr);
    return Math.abs(expected - backendCommissionLkr) < CENT_TOLERANCE ? null : expected;
  }

  /** True only when both figures are recorded and differ; never inferred from missing data. */
  readonly basisDiffersFromJobLabour = computed(() => {
    const payment = this.selected();
    const labour = this.job()?.labourChargeLkr ?? null;
    return payment !== null && labour !== null && Math.abs(payment.labourLkr - labour) >= CENT_TOLERANCE;
  });

  setTab(tab: PaymentsTab): void {
    this.tab.set(tab);
    if (tab === 'charges') return;
    const list = this.listFor(tab);
    if (list.total() === null && list.state() !== 'error') list.load();
  }

  listFor(tab: PaymentsTab): PagedList<unknown> {
    return (tab === 'payments' ? this.payments : tab === 'commissions' ? this.commissions : this.outstanding) as PagedList<unknown>;
  }

  onStatusFilter(event: Event): void {
    this.payments.filter((event.target as HTMLSelectElement).value);
  }

  onMethodFilter(event: Event): void {
    this.method.set((event.target as HTMLSelectElement).value);
    this.reloadFiltered();
  }

  onSimulatedFilter(event: Event): void {
    this.simulated.set((event.target as HTMLSelectElement).value as '' | 'true' | 'false');
    this.reloadFiltered();
  }

  onDateFilter(which: 'from' | 'to', event: Event): void {
    (which === 'from' ? this.fromDate : this.toDate).set((event.target as HTMLInputElement).value);
    if (!this.dateRangeInvalid()) this.reloadFiltered();
  }

  clearFilters(): void {
    this.method.set('');
    this.simulated.set('');
    this.fromDate.set('');
    this.toDate.set('');
    this.payments.status.set('');
    this.reloadFiltered();
  }

  /** Opens a payment with its job and commission record, each loaded and reported separately. */
  openPayment(jobId: string, paymentId: string): void {
    const generation = ++this.detailGeneration;
    const current = (): boolean => generation === this.detailGeneration;
    this.detailState.set('loading');
    this.detailError.set(null);
    this.selected.set(null);
    this.attemptCount.set(null);
    this.job.set(null);
    this.jobError.set(null);
    this.commission.set(null);
    this.commissionState.set('loading');
    this.commissionError.set(null);

    this.api.payments(1, NEARFIX_MAX_PAGE_SIZE, { jobId }).subscribe({
      next: (attempts) => {
        if (!current()) return;
        const payment = attempts.items.find((p) => p.paymentId === paymentId) ?? null;
        if (!payment) {
          this.detailError.set('This payment was not returned by the server.');
          this.detailState.set('error');
          return;
        }
        this.selected.set(payment);
        this.attemptCount.set(attempts.totalCount);
        this.detailState.set('loaded');
        if (payment.status !== 'Paid') {
          this.commissionState.set('none');
          return;
        }
        this.api.commissions(1, NEARFIX_MAX_PAGE_SIZE, { jobId }).subscribe({
          next: (rows) => {
            if (!current()) return;
            this.commission.set(rows.items.find((c) => c.paymentId === paymentId) ?? null);
            this.commissionState.set('loaded');
          },
          error: (error: unknown) => {
            if (!current()) return;
            this.commissionError.set(describeAdminHttpError(error, 'load the commission record'));
            this.commissionState.set('error');
          },
        });
      },
      error: (error: unknown) => {
        if (!current()) return;
        this.detailError.set(describeAdminHttpError(error, 'load this payment'));
        this.detailState.set('error');
      },
    });
    this.api.job(jobId).subscribe({
      next: (job) => current() && this.job.set(job),
      error: (error: unknown) => current() && this.jobError.set(describeAdminHttpError(error, 'load the job')),
    });
  }

  backToList(): void {
    this.detailGeneration++;
    this.detailState.set(null);
    this.selected.set(null);
  }

  private sharedFilter(): PaymentFilter {
    return {
      method: this.method() || null,
      isSimulated: this.simulated() || null,
      fromUtc: this.fromDate() ? localDayStartUtc(this.fromDate(), 0) : null,
      toUtc: this.toDate() ? localDayStartUtc(this.toDate(), 1) : null,
    };
  }

  /** Filters apply to both payment and commission lists; a list not yet opened loads when its tab is chosen. */
  private reloadFiltered(): void {
    this.payments.filter(this.payments.status());
    if (this.commissions.total() !== null || this.commissions.state() === 'error') this.commissions.filter('');
  }
}
