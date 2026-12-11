import { Component, computed, inject, OnInit, signal, WritableSignal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { describeAdminHttpError } from '../../core/services/admin-http-error';
import { NearFixAdminApi, NearFixMonthly, NearFixReport, NearFixReportKind } from '../nearfix/nearfix-admin-api.service';
import { ReliefReport, RescueLinkAdminApi } from '../rescuelink/rescuelink-admin-api.service';

export type ReportTab = 'nearfix' | 'rescuelink';
export type DateRange = 'all' | 'this-month' | 'last-month' | 'last-7-days';

/** 'unavailable' = the server does not provide this report (501), shown as Not available rather than as an error. */
export type ReportLoadState = 'loading' | 'loaded' | 'error' | 'unavailable';

export interface ReportSlot<T> {
  state: ReportLoadState;
  data: T | null;
  message: string | null;
}

/** Sri Lanka calendar date range: NearFix uses `YYYY-MM-DD`; RescueLink relief uses the same boundaries at +05:30. */
export interface ReportPeriod {
  from: string;
  toExclusive: string;
  label: string;
}

/** The NearFix report endpoints accept at most 3660 days, so "all" requests the last ten years. */
export const ALL_RECORDS_DAYS = 3650;
const SL_OFFSET_MS = 330 * 60_000;
const DAY_MS = 86_400_000;

function isoDate(utcMidnightMs: number): string {
  return new Date(utcMidnightMs).toISOString().slice(0, 10);
}

/** Computes the period for a range from the current Sri Lanka calendar date. */
export function reportPeriod(range: DateRange, nowMs: number): ReportPeriod {
  const sl = new Date(nowMs + SL_OFFSET_MS);
  const y = sl.getUTCFullYear();
  const m = sl.getUTCMonth();
  const today = Date.UTC(y, m, sl.getUTCDate());
  const tomorrow = today + DAY_MS;
  const monthName = (ms: number) => new Date(ms).toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  switch (range) {
    case 'this-month':
      return { from: isoDate(Date.UTC(y, m, 1)), toExclusive: isoDate(Date.UTC(y, m + 1, 1)), label: `This Month (${monthName(today)})` };
    case 'last-month':
      return { from: isoDate(Date.UTC(y, m - 1, 1)), toExclusive: isoDate(Date.UTC(y, m, 1)), label: `Last Month (${monthName(Date.UTC(y, m - 1, 1))})` };
    case 'last-7-days':
      return { from: isoDate(today - 6 * DAY_MS), toExclusive: isoDate(tomorrow), label: `Last 7 Days (${isoDate(today - 6 * DAY_MS)} to ${isoDate(today)})` };
    default:
      return { from: isoDate(tomorrow - ALL_RECORDS_DAYS * DAY_MS), toExclusive: isoDate(tomorrow), label: 'Last 10 Years (server maximum)' };
  }
}

/** One month in the NearFix monthly table; each figure comes from exactly one server series. */
export interface NearFixMonthRow {
  key: string;
  year: number;
  month: number;
  bookingsCreated: number;
  bookingsCancelled: number;
  jobsCompleted: number;
  jobsTerminated: number;
  complaints: number;
  realPaidCount: number;
  realPaidLkr: number;
  commissionCalculatedLkr: number;
  commissionCollectedLkr: number;
  simulatedPaidCount: number;
  simulatedPaidLkr: number;
}

const DATE_RANGES: readonly DateRange[] = ['all', 'this-month', 'last-month', 'last-7-days'];

@Component({
  selector: 'app-reports-analytics',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './reports-analytics.component.html',
  styleUrl: './reports-analytics.component.css',
})
export class ReportsAnalyticsComponent implements OnInit {
  private readonly nearFix = inject(NearFixAdminApi);
  private readonly rescueLink = inject(RescueLinkAdminApi);

  // Navigation & Filtering
  readonly activeTab = signal<ReportTab>('nearfix');
  readonly selectedDateRange = signal<DateRange>('all');
  /** Current time, captured on each load so the period is computed against today. */
  readonly now = signal(Date.now());
  readonly period = computed(() => reportPeriod(this.selectedDateRange(), this.now()));
  readonly rangeOptions = computed(() => DATE_RANGES.map((range) => ({ value: range, label: reportPeriod(range, this.now()).label })));

  // NearFix reports (kept separate from RescueLink records)
  readonly bookingsReport = signal<ReportSlot<NearFixReport>>(loadingSlot());
  readonly jobsReport = signal<ReportSlot<NearFixReport>>(loadingSlot());
  readonly financeReport = signal<ReportSlot<NearFixReport>>(loadingSlot());

  // RescueLink reports
  readonly sosReport = signal<ReportSlot<unknown>>(loadingSlot());
  readonly reliefReport = signal<ReportSlot<ReliefReport>>(loadingSlot());
  readonly donationsReport = signal<ReportSlot<unknown>>(loadingSlot());

  private generation = 0;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    const generation = ++this.generation;
    this.now.set(Date.now());
    const { from, toExclusive } = this.period();
    for (const [kind, slot] of [['bookings', this.bookingsReport], ['jobs', this.jobsReport], ['finance', this.financeReport]] as const) {
      this.track(slot, this.nearFix.report(kind as NearFixReportKind, from, toExclusive), generation, `load the NearFix ${kind} report`);
    }

    if (!this.rescueLink.available) {
      const slot: ReportSlot<never> = { state: 'error', data: null, message: 'The RescueLink admin API is not available.' };
      this.sosReport.set(slot);
      this.reliefReport.set(slot);
      this.donationsReport.set(slot);
      return;
    }
    // "All" sends no relief date filter, so the relief report covers every record.
    const all = this.selectedDateRange() === 'all';
    this.track(this.reliefReport,
      this.rescueLink.reliefReport(all ? null : `${from}T00:00:00+05:30`, all ? null : `${toExclusive}T00:00:00+05:30`),
      generation, 'load the relief report');
    // No 200 contract exists for these reports, so any success is treated as unsupported rather than guessed at.
    this.track(this.sosReport, this.rescueLink.sosReport(), generation, 'load the SOS report', true,
      'SOS reporting is not implemented by the backend.');
    this.track(this.donationsReport, this.rescueLink.donationsDeliveriesReport(), generation, 'load the donations and deliveries report', true,
      'Donation and delivery reporting is not implemented by the backend.');
  }

  private track<T>(slot: WritableSignal<ReportSlot<T>>, request: Observable<T>, generation: number, action: string, noContract = false,
    notImplementedMessage: string | null = null): void {
    slot.set(loadingSlot());
    request.subscribe({
      next: (data) => {
        if (generation !== this.generation) return;
        slot.set(noContract
          ? { state: 'unavailable', data: null, message: 'The server returned a report format this page does not support.' }
          : { state: 'loaded', data, message: null });
      },
      error: (error: unknown) => {
        if (generation !== this.generation) return;
        if (error instanceof HttpErrorResponse && error.status === 501) {
          const detail = typeof error.error?.detail === 'string' ? error.error.detail : null;
          slot.set({ state: 'unavailable', data: null, message: notImplementedMessage ?? detail ?? 'The server does not provide this report yet.' });
        } else {
          slot.set({ state: 'error', data: null, message: describeAdminHttpError(error, action) });
        }
      },
    });
  }

  // --- NearFix figures (sums of server series within the selected period) ---
  private seriesTotal(slot: ReportSlot<NearFixReport>, key: string, field: 'count' | 'amountLkr'): number | null {
    if (slot.state !== 'loaded' || !slot.data) return null;
    return slot.data.series[key].reduce((sum, row) => sum + row[field], 0);
  }

  readonly bookingsCreated = computed(() => this.seriesTotal(this.bookingsReport(), 'createdAtUtc', 'count'));
  readonly bookingsCancelled = computed(() => this.seriesTotal(this.bookingsReport(), 'cancelledAtUtc', 'count'));
  readonly completedJobsCount = computed(() => this.seriesTotal(this.jobsReport(), 'confirmedAtUtc', 'count'));
  readonly terminatedJobsCount = computed(() => this.seriesTotal(this.jobsReport(), 'terminatedAtUtc', 'count'));
  readonly complaintsCount = computed(() => this.seriesTotal(this.jobsReport(), 'complaintCreatedAtUtc', 'count'));
  readonly realPaidCount = computed(() => this.seriesTotal(this.financeReport(), 'realPaidAtUtc', 'count'));
  readonly realPaidLkr = computed(() => this.seriesTotal(this.financeReport(), 'realPaidAtUtc', 'amountLkr'));
  readonly commissionDueLkr = computed(() => this.seriesTotal(this.financeReport(), 'realCommissionCalculatedAtPaidUtc', 'amountLkr'));
  readonly commissionCollectedLkr = computed(() => this.seriesTotal(this.financeReport(), 'realCommissionCollectedAtUtc', 'amountLkr'));
  readonly simulatedPaidCount = computed(() => this.seriesTotal(this.financeReport(), 'simulatedPaidAtUtc', 'count'));
  readonly simulatedPaidLkr = computed(() => this.seriesTotal(this.financeReport(), 'simulatedPaidAtUtc', 'amountLkr'));
  readonly simulatedEarningsLkr = computed(() => this.seriesTotal(this.financeReport(), 'simulatedProviderEarningsAtPaidUtc', 'amountLkr'));
  readonly outstandingCommissionLkr = computed(() => {
    const slot = this.financeReport();
    return slot.state === 'loaded' ? slot.data?.currentRealOutstandingCommissionLkr ?? null : null;
  });

  readonly nearFixLoading = computed(() => [this.bookingsReport(), this.jobsReport(), this.financeReport()].some((s) => s.state === 'loading'));
  readonly nearFixErrors = computed(() =>
    [this.bookingsReport(), this.jobsReport(), this.financeReport()].filter((s) => s.state === 'error').map((s) => s.message!));

  /** Monthly rows across all NearFix series; a month with no rows in any loaded series is omitted. */
  readonly nearFixMonths = computed<NearFixMonthRow[]>(() => {
    const rows = new Map<string, NearFixMonthRow>();
    const add = (slot: ReportSlot<NearFixReport>, key: string, apply: (row: NearFixMonthRow, point: NearFixMonthly) => void) => {
      if (slot.state !== 'loaded' || !slot.data) return;
      for (const point of slot.data.series[key]) {
        const id = `${point.year}-${String(point.month).padStart(2, '0')}`;
        let row = rows.get(id);
        if (!row) {
          row = { key: id, year: point.year, month: point.month, bookingsCreated: 0, bookingsCancelled: 0, jobsCompleted: 0,
            jobsTerminated: 0, complaints: 0, realPaidCount: 0, realPaidLkr: 0, commissionCalculatedLkr: 0,
            commissionCollectedLkr: 0, simulatedPaidCount: 0, simulatedPaidLkr: 0 };
          rows.set(id, row);
        }
        apply(row, point);
      }
    };
    const bookings = this.bookingsReport();
    const jobs = this.jobsReport();
    const finance = this.financeReport();
    add(bookings, 'createdAtUtc', (r, p) => (r.bookingsCreated = p.count));
    add(bookings, 'cancelledAtUtc', (r, p) => (r.bookingsCancelled = p.count));
    add(jobs, 'confirmedAtUtc', (r, p) => (r.jobsCompleted = p.count));
    add(jobs, 'terminatedAtUtc', (r, p) => (r.jobsTerminated = p.count));
    add(jobs, 'complaintCreatedAtUtc', (r, p) => (r.complaints = p.count));
    add(finance, 'realPaidAtUtc', (r, p) => { r.realPaidCount = p.count; r.realPaidLkr = p.amountLkr; });
    add(finance, 'realCommissionCalculatedAtPaidUtc', (r, p) => (r.commissionCalculatedLkr = p.amountLkr));
    add(finance, 'realCommissionCollectedAtUtc', (r, p) => (r.commissionCollectedLkr = p.amountLkr));
    add(finance, 'simulatedPaidAtUtc', (r, p) => { r.simulatedPaidCount = p.count; r.simulatedPaidLkr = p.amountLkr; });
    return [...rows.values()].sort((a, b) => a.key.localeCompare(b.key));
  });

  // --- RescueLink figures ---
  readonly reliefRequestCount = computed(() => this.reliefReport().data?.requestCount ?? null);
  /** Requested quantities stay per (category, item, unit); rows with different units are never combined. */
  readonly reliefItems = computed(() => this.reliefReport().data?.itemSummary ?? []);
  readonly reliefStatuses = computed(() => this.reliefReport().data?.statusSummary ?? []);

  /** Text for a figure: value when loaded, otherwise a placeholder that never reads as zero. */
  display(slot: ReportSlot<unknown>, value: number | null, format: (v: number) => string = String): string {
    if (slot.state === 'loading') return '…';
    if (slot.state === 'unavailable') return 'Not available';
    if (slot.state === 'error' || value === null) return 'N/A';
    return format(value);
  }

  lkr = (value: number): string => `LKR ${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  monthLabel(row: NearFixMonthRow): string {
    return new Date(Date.UTC(row.year, row.month - 1, 1)).toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  }

  // UI Actions
  setTab(tab: ReportTab): void {
    this.activeTab.set(tab);
  }

  setDateRange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as DateRange;
    if (!DATE_RANGES.includes(value)) return;
    this.selectedDateRange.set(value);
    this.load();
  }

  resetDateRange(): void {
    this.selectedDateRange.set('all');
    this.load();
  }
}

function loadingSlot<T>(): ReportSlot<T> {
  return { state: 'loading', data: null, message: null };
}
