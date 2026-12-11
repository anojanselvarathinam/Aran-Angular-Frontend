import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Observable } from 'rxjs';
import { AdminLoadState, describeAdminHttpError } from '../../../core/services/admin-http-error';
import { PAGE_SIZE, PagedList } from '../nearfix-paged-list';
import {
  AdminBooking,
  AdminComplaint,
  AdminJob,
  AdminPage,
  COMPLAINANT_ROLES,
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  COMPLAINT_TEXT_MAX,
  COMPLAINT_TEXT_MIN,
  ComplaintStatus,
  NearFixAdminApi,
  humanizeNearFixEnum,
} from '../nearfix-admin-api.service';
import { CancellationRequestsComponent } from './cancellation-requests.component';

export type ComplaintAction = 'start-review' | 'resolve' | 'reject';

/**
 * NearFix complaints and disputes, connected to the administrator complaint API.
 * The complainant's description is an allegation; only an administrator's recorded decision is a finding.
 * Complaint, booking, job and payment statuses come from separate records.
 */
@Component({
  selector: 'app-complaints-disputes',
  standalone: true,
  imports: [CommonModule, CancellationRequestsComponent],
  templateUrl: './complaints-disputes.component.html',
  styleUrl: './complaints-disputes.component.css',
})
export class ComplaintsDisputesComponent implements OnInit {
  private readonly api = inject(NearFixAdminApi);

  readonly statuses = COMPLAINT_STATUSES;
  readonly categories = COMPLAINT_CATEGORIES;
  readonly roles = COMPLAINANT_ROLES;
  readonly textMin = COMPLAINT_TEXT_MIN;
  readonly textMax = COMPLAINT_TEXT_MAX;

  // Server-side filters
  readonly categoryFilter = signal<string>('');
  readonly roleFilter = signal<string>('');
  readonly hasActiveFilters = computed(() => !!(this.complaints.status() || this.categoryFilter() || this.roleFilter()));

  readonly complaints: PagedList<AdminComplaint> = new PagedList<AdminComplaint>(
    (page: number): Observable<AdminPage<AdminComplaint>> =>
      this.api.complaints(page, PAGE_SIZE, {
        status: this.complaints.status() || null,
        category: this.categoryFilter() || null,
        complainantRole: this.roleFilter() || null,
      }),
    'complaints'
  );

  // KPI counts from the server (never derived from one page)
  readonly counts = signal<Record<ComplaintStatus, number> | null>(null);
  readonly countsError = signal<string | null>(null);
  readonly totalCount = computed(() => {
    const c = this.counts();
    return c === null ? null : COMPLAINT_STATUSES.reduce((sum, s) => sum + c[s], 0);
  });

  // Detail
  readonly isDetailView = signal(false);
  readonly detailState = signal<AdminLoadState>('loading');
  readonly detailError = signal<string | null>(null);
  readonly selected = signal<AdminComplaint | null>(null);
  readonly job = signal<AdminJob | null>(null);
  readonly jobError = signal<string | null>(null);
  readonly booking = signal<AdminBooking | null>(null);
  readonly bookingError = signal<string | null>(null);
  private detailGeneration = 0;
  private savedScrollPosition = 0;
  private lastTriggerElement: HTMLElement | null = null;

  readonly currentRecordIndex = computed(() => this.complaints.items().findIndex((c) => c.complaintId === this.selected()?.complaintId));
  readonly canNavigatePrevious = computed(() => this.currentRecordIndex() > 0);
  readonly canNavigateNext = computed(() => {
    const index = this.currentRecordIndex();
    return index >= 0 && index < this.complaints.items().length - 1;
  });

  /** The most recent administrator decision (Resolved or Rejected) recorded in history, if any. */
  readonly decision = computed(() => {
    const history = this.selected()?.history ?? [];
    return [...history].reverse().find((h) => h.newStatus === 'Resolved' || h.newStatus === 'Rejected') ?? null;
  });

  // Actions (confirmation required)
  readonly pendingAction = signal<ComplaintAction | null>(null);
  readonly reason = signal('');
  readonly userResponse = signal('');
  readonly actionBusy = signal(false);
  readonly actionError = signal<string | null>(null);
  readonly actionMessage = signal<string | null>(null);
  readonly decisionValid = computed(() => validText(this.reason()) && validText(this.userResponse()));

  ngOnInit(): void {
    this.complaints.load();
    this.loadCounts();
  }

  label(value: string | null | undefined): string {
    return value ? humanizeNearFixEnum(value) : 'Not recorded';
  }

  short(id: string): string {
    return id.slice(0, 8);
  }

  onStatusFilterChange(event: Event): void {
    this.complaints.filter((event.target as HTMLSelectElement).value);
  }

  onCategoryFilterChange(event: Event): void {
    this.categoryFilter.set((event.target as HTMLSelectElement).value);
    this.complaints.filter(this.complaints.status());
  }

  onRoleFilterChange(event: Event): void {
    this.roleFilter.set((event.target as HTMLSelectElement).value);
    this.complaints.filter(this.complaints.status());
  }

  clearFilters(): void {
    this.categoryFilter.set('');
    this.roleFilter.set('');
    this.complaints.filter('');
  }

  openDetails(id: string, triggerBtn?: HTMLElement | EventTarget | null): void {
    if (typeof window !== 'undefined' && !this.isDetailView()) {
      this.savedScrollPosition = window.scrollY;
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    if (triggerBtn instanceof HTMLElement) this.lastTriggerElement = triggerBtn;
    this.isDetailView.set(true);
    this.resetAction();
    this.actionMessage.set(null);
    this.loadDetail(id);
    setTimeout(() => document.getElementById('complaint-details-heading')?.focus(), 50);
  }

  backToList(): void {
    this.detailGeneration++;
    this.isDetailView.set(false);
    this.selected.set(null);
    if (typeof window !== 'undefined') {
      setTimeout(() => {
        window.scrollTo({ top: this.savedScrollPosition, behavior: 'instant' });
        this.lastTriggerElement?.focus();
        this.lastTriggerElement = null;
      }, 50);
    }
  }

  selectPrevious(): void {
    if (this.canNavigatePrevious()) this.openDetails(this.complaints.items()[this.currentRecordIndex() - 1].complaintId);
  }

  selectNext(): void {
    if (this.canNavigateNext()) this.openDetails(this.complaints.items()[this.currentRecordIndex() + 1].complaintId);
  }

  /** Opens the confirmation step; nothing is sent until confirmAction(). */
  requestAction(action: ComplaintAction): void {
    this.pendingAction.set(action);
    this.actionError.set(null);
    this.actionMessage.set(null);
  }

  cancelAction(): void {
    this.resetAction();
  }

  onReasonInput(event: Event): void {
    this.reason.set((event.target as HTMLTextAreaElement).value);
  }

  onUserResponseInput(event: Event): void {
    this.userResponse.set((event.target as HTMLTextAreaElement).value);
  }

  confirmAction(): void {
    const complaint = this.selected();
    const action = this.pendingAction();
    if (!complaint || !action || this.actionBusy()) return;
    if (action !== 'start-review' && !this.decisionValid()) return;
    this.actionBusy.set(true);
    this.actionError.set(null);
    const request =
      action === 'start-review'
        ? this.api.startComplaintReview(complaint.complaintId)
        : this.api.decideComplaint(complaint.complaintId, action, this.reason(), this.userResponse());
    request.subscribe({
      next: (updated) => {
        this.actionBusy.set(false);
        this.selected.set(updated);
        this.resetAction();
        this.actionMessage.set(`Complaint is now ${this.label(updated.status)}.`);
        this.complaints.load();
        this.loadCounts();
      },
      error: (error: unknown) => {
        this.actionBusy.set(false);
        this.actionError.set(describeAdminHttpError(error, 'update this complaint'));
      },
    });
  }

  private resetAction(): void {
    this.pendingAction.set(null);
    this.reason.set('');
    this.userResponse.set('');
    this.actionError.set(null);
  }

  private loadCounts(): void {
    this.countsError.set(null);
    this.api.complaintCounts().subscribe({
      next: (counts) => this.counts.set(counts),
      error: (error: unknown) => {
        this.counts.set(null);
        this.countsError.set(describeAdminHttpError(error, 'load complaint counts'));
      },
    });
  }

  private loadDetail(id: string): void {
    const generation = ++this.detailGeneration;
    const current = (): boolean => generation === this.detailGeneration;
    this.detailState.set('loading');
    this.detailError.set(null);
    this.selected.set(null);
    this.job.set(null);
    this.jobError.set(null);
    this.booking.set(null);
    this.bookingError.set(null);
    this.api.complaint(id).subscribe({
      next: (complaint) => {
        if (!current()) return;
        this.selected.set(complaint);
        this.detailState.set('loaded');
        if (!complaint.jobId) return;
        this.api.job(complaint.jobId).subscribe({
          next: (job) => {
            if (!current()) return;
            this.job.set(job);
            this.api.booking(job.bookingId).subscribe({
              next: (booking) => current() && this.booking.set(booking),
              error: (error: unknown) => current() && this.bookingError.set(describeAdminHttpError(error, 'load the booking')),
            });
          },
          error: (error: unknown) => {
            if (!current()) return;
            this.jobError.set(describeAdminHttpError(error, 'load the job'));
            this.bookingError.set('Booking unavailable because the job could not be loaded.');
          },
        });
      },
      error: (error: unknown) => {
        if (!current()) return;
        this.detailError.set(describeAdminHttpError(error, 'load this complaint'));
        this.detailState.set('error');
      },
    });
  }
}

function validText(value: string): boolean {
  const length = value.trim().length;
  return length >= COMPLAINT_TEXT_MIN && length <= COMPLAINT_TEXT_MAX;
}
