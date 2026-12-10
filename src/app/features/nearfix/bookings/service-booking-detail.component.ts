import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Observable } from 'rxjs';
import { AdminLoadState, describeAdminHttpError } from '../../../core/services/admin-http-error';
import {
  humanizeNearFixEnum,
  AdminBooking,
  AdminJob,
  AdminPage,
  BOOKING_STATUSES,
  BOOKING_TYPES,
  CompletionReviewQueueItem,
  JOB_STATUSES,
  JobCase,
  NearFixAdminApi,
  REVIEW_QUEUE_STATUSES,
  StatusHistoryEntry,
} from '../nearfix-admin-api.service';

export type BookingsTab = 'bookings' | 'jobs' | 'reviews';

export interface TimelineStep {
  title: string;
  timeOrStatus: string;
  state: 'completed' | 'ongoing' | 'pending';
}

/** One paged, server-filtered list with its own load state. */
class PagedList<T> {
  readonly items = signal<T[]>([]);
  readonly state = signal<AdminLoadState>('loading');
  readonly error = signal<string | null>(null);
  readonly page = signal(1);
  readonly total = signal<number | null>(null);
  readonly status = signal<string>('');
  private generation = 0;

  readonly totalPages = computed(() => Math.max(1, Math.ceil((this.total() ?? 0) / PAGE_SIZE)));
  readonly rangeStart = computed(() => ((this.total() ?? 0) === 0 ? 0 : (this.page() - 1) * PAGE_SIZE + 1));
  readonly rangeEnd = computed(() => (this.page() - 1) * PAGE_SIZE + this.items().length);

  constructor(private readonly fetch: (page: number) => Observable<AdminPage<T>>, private readonly label: string) {}

  load(): void {
    const generation = ++this.generation;
    this.state.set('loading');
    this.error.set(null);
    this.fetch(this.page()).subscribe({
      next: (result) => {
        if (generation !== this.generation) return;
        this.items.set(result.items);
        this.total.set(result.totalCount);
        this.state.set('loaded');
      },
      error: (error: unknown) => {
        if (generation !== this.generation) return;
        this.items.set([]);
        this.total.set(null);
        this.error.set(describeAdminHttpError(error, `load ${this.label}`));
        this.state.set('error');
      },
    });
  }

  goTo(page: number): void {
    if (page < 1 || page > this.totalPages() || page === this.page()) return;
    this.page.set(page);
    this.load();
  }

  filter(status: string): void {
    this.status.set(status);
    this.page.set(1);
    this.load();
  }
}

export const PAGE_SIZE = 25;
const NOT_RECORDED = 'Not recorded';

/**
 * NearFix bookings area: live bookings, jobs and completion-review queue (read-only),
 * with the booking detail layout populated from the administrator APIs.
 */
@Component({
  selector: 'app-service-booking-detail',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './service-booking-detail.component.html',
  styleUrl: './service-booking-detail.component.css',
})
export class ServiceBookingDetailComponent implements OnInit {
  private readonly api = inject(NearFixAdminApi);

  readonly bookingStatuses = BOOKING_STATUSES;
  readonly bookingTypes = BOOKING_TYPES;
  readonly jobStatuses = JOB_STATUSES;
  readonly reviewStatuses = REVIEW_QUEUE_STATUSES;
  readonly label = (value: string | null | undefined): string => (value ? humanizeNearFixEnum(value) : NOT_RECORDED);

  readonly tab = signal<BookingsTab>('bookings');
  readonly bookingType = signal<string>('');
  readonly fromDate = signal<string>('');
  readonly toDate = signal<string>('');

  readonly bookings: PagedList<AdminBooking> = new PagedList<AdminBooking>(
    (page: number): Observable<AdminPage<AdminBooking>> =>
      this.api.bookings(page, PAGE_SIZE, {
        status: this.bookings.status() || null,
        type: this.bookingType() || null,
        fromUtc: this.fromDate() ? localDayStartUtc(this.fromDate(), 0) : null,
        toUtc: this.toDate() ? localDayStartUtc(this.toDate(), 1) : null,
      }),
    'bookings'
  );
  readonly jobs: PagedList<AdminJob> = new PagedList<AdminJob>(
    (page: number): Observable<AdminPage<AdminJob>> => this.api.jobs(page, PAGE_SIZE, { status: this.jobs.status() || null }),
    'jobs'
  );
  readonly reviews: PagedList<CompletionReviewQueueItem> = new PagedList<CompletionReviewQueueItem>(
    (page: number): Observable<AdminPage<CompletionReviewQueueItem>> => this.api.reviewQueue(page, PAGE_SIZE, this.reviews.status() || null),
    'the completion review queue'
  );

  // Detail view
  readonly selected = signal<AdminBooking | null>(null);
  readonly detailState = signal<AdminLoadState | null>(null);
  readonly detailError = signal<string | null>(null);
  readonly history = signal<StatusHistoryEntry[] | null>(null);
  readonly historyError = signal<string | null>(null);
  readonly job = signal<AdminJob | null>(null);
  readonly jobHistory = signal<StatusHistoryEntry[] | null>(null);
  readonly jobHistoryError = signal<string | null>(null);
  readonly jobCase = signal<JobCase | null>(null);
  readonly jobCaseError = signal<string | null>(null);
  readonly jobError = signal<string | null>(null);
  readonly customerName = signal<string | null>(null);
  readonly providerName = signal<string | null>(null);
  readonly serviceName = signal<string | null>(null);
  private detailGeneration = 0;

  readonly dateRangeInvalid = computed(() => !!this.fromDate() && !!this.toDate() && this.fromDate() > this.toDate());

  readonly timeline = computed<TimelineStep[]>(() =>
    (this.history() ?? []).map((entry, index, all) => ({
      title: entry.previousStatus
        ? `${this.label(entry.previousStatus)} → ${this.label(entry.newStatus)}`
        : this.label(entry.newStatus),
      timeOrStatus: entry.createdAtUtc,
      state: index === all.length - 1 ? 'ongoing' : 'completed',
    }))
  );

  ngOnInit(): void {
    this.bookings.load();
  }

  setTab(tab: BookingsTab): void {
    this.tab.set(tab);
    const list = this.listFor(tab);
    if (list.total() === null && list.state() !== 'error') list.load();
  }

  listFor(tab: BookingsTab): PagedList<unknown> {
    return (tab === 'bookings' ? this.bookings : tab === 'jobs' ? this.jobs : this.reviews) as PagedList<unknown>;
  }

  onStatusFilter(tab: BookingsTab, event: Event): void {
    this.listFor(tab).filter((event.target as HTMLSelectElement).value);
  }

  onTypeFilter(event: Event): void {
    this.bookingType.set((event.target as HTMLSelectElement).value);
    this.bookings.filter(this.bookings.status());
  }

  onDateFilter(which: 'from' | 'to', event: Event): void {
    (which === 'from' ? this.fromDate : this.toDate).set((event.target as HTMLInputElement).value);
    if (!this.dateRangeInvalid()) this.bookings.filter(this.bookings.status());
  }

  clearBookingFilters(): void {
    this.bookingType.set('');
    this.fromDate.set('');
    this.toDate.set('');
    this.bookings.filter('');
  }

  /** Opens the booking detail; jobs and review-queue rows open their booking. */
  openBooking(bookingId: string): void {
    const generation = ++this.detailGeneration;
    const current = (): boolean => generation === this.detailGeneration;
    this.selected.set(null);
    this.detailState.set('loading');
    this.detailError.set(null);
    this.history.set(null);
    this.historyError.set(null);
    this.job.set(null);
    this.jobHistory.set(null);
    this.jobHistoryError.set(null);
    this.jobCase.set(null);
    this.jobCaseError.set(null);
    this.jobError.set(null);
    this.customerName.set(null);
    this.providerName.set(null);
    this.serviceName.set(null);

    this.api.booking(bookingId).subscribe({
      next: (booking) => {
        if (!current()) return;
        this.selected.set(booking);
        this.detailState.set('loaded');
        this.api.customerName(booking.customerUserId).subscribe({
          next: (name) => current() && this.customerName.set(name),
          error: () => undefined,
        });
        this.api.providerAndService(booking.providerId, booking.serviceId).subscribe({
          next: (names) => {
            if (!current()) return;
            this.providerName.set(names.providerName);
            this.serviceName.set(names.serviceName);
          },
          error: () => undefined,
        });
        if (booking.jobId) this.loadJob(booking.jobId, current);
      },
      error: (error: unknown) => {
        if (!current()) return;
        this.detailError.set(describeAdminHttpError(error, 'load this booking'));
        this.detailState.set('error');
      },
    });
    this.api.bookingHistory(bookingId).subscribe({
      next: (history) => current() && this.history.set(history),
      error: (error: unknown) => current() && this.historyError.set(describeAdminHttpError(error, 'load the booking history')),
    });
  }

  private loadJob(jobId: string, current: () => boolean): void {
    this.api.job(jobId).subscribe({
      next: (job) => current() && this.job.set(job),
      error: (error: unknown) => current() && this.jobError.set(describeAdminHttpError(error, 'load the job')),
    });
    this.api.jobHistory(jobId).subscribe({
      next: (history) => current() && this.jobHistory.set(history),
      error: (error: unknown) => current() && this.jobHistoryError.set(describeAdminHttpError(error, 'load the job history')),
    });
    this.api.jobCase(jobId).subscribe({
      next: (jobCase) => current() && this.jobCase.set(jobCase),
      error: (error: unknown) => current() && this.jobCaseError.set(describeAdminHttpError(error, 'load the completion case')),
    });
  }

  backToList(): void {
    this.detailGeneration++;
    this.detailState.set(null);
    this.selected.set(null);
  }

  /** Payment is reported separately from job completion; absent means no payment record. */
  paymentLabel(job: AdminJob | null): string {
    if (!job) return 'No job';
    return job.paymentStatus ? this.label(job.paymentStatus) : 'No payment recorded';
  }

  cancellationLabel(booking: AdminBooking): string {
    if (booking.cancelledAtUtc) return 'Cancelled';
    return booking.status === 'Cancelled' ? 'Cancelled (time not recorded)' : 'Not cancelled';
  }

  money(value: number | null): string | null {
    return value === null ? null : `LKR ${value.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  short(id: string): string {
    return id.slice(0, 8);
  }
}

/**
 * Start of a calendar day in the browser's local timezone (the zone the table displays), as a UTC instant.
 * The backend filters CreatedAtUtc >= fromUtc and < toUtc, so the "to" day passes the next day's start.
 */
export function localDayStartUtc(date: string, addDays: 0 | 1): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day + addDays).toISOString();
}

export { ServiceBookingDetailComponent as ServiceBookingComponent };
