import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { API_BASE } from '../../../core/config/api.config';

export interface CancellationRequestView {
  requestId: string;
  bookingId: string;
  requesterRole: 'Customer' | 'Provider';
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  adminNote: string | null;
  createdAtUtc: string;
  decidedAtUtc: string | null;
}

export interface CancellationRequestItem {
  request: CancellationRequestView;
  bookingType: string;
  bookingStatus: string;
  jobStatus: string | null;
  preferredAtUtc: string;
  cancellationDeadlineAtUtc: string | null;
  arrivalVerified: boolean;
  customerName: string | null;
  providerName: string | null;
  serviceName: string | null;
}

interface CancellationRequestPage {
  items: CancellationRequestItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

/**
 * Live NearFix cancellation requests sent after the cancellation period (or
 * after provider arrival). The booking stays active until an Admin approves
 * or rejects the request here.
 */
@Component({
  selector: 'app-cancellation-requests',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './cancellation-requests.component.html',
})
export class CancellationRequestsComponent implements OnInit {
  private readonly http = inject(HttpClient);

  readonly items = signal<CancellationRequestItem[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly statusFilter = signal<'Pending' | 'Approved' | 'Rejected' | 'all'>('Pending');
  readonly notes = signal<Record<string, string>>({});
  readonly busyId = signal<string | null>(null);
  readonly pendingCount = computed(
    () => this.items().filter((x) => x.request.status === 'Pending').length
  );

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    const status = this.statusFilter();
    const params: Record<string, string> = { page: '1', pageSize: '50' };
    if (status !== 'all') params['status'] = status;
    this.http
      .get<CancellationRequestPage>(`${API_BASE}/admin/nearfix/cancellation-requests`, { params })
      .subscribe({
        next: (page) => {
          this.items.set(page.items ?? []);
          this.loading.set(false);
        },
        error: () => {
          this.error.set('Cancellation requests could not be loaded.');
          this.loading.set(false);
        },
      });
  }

  onFilterChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as
      | 'Pending'
      | 'Approved'
      | 'Rejected'
      | 'all';
    this.statusFilter.set(value);
    this.load();
  }

  noteFor(id: string): string {
    return this.notes()[id] ?? '';
  }

  onNoteInput(id: string, event: Event): void {
    const value = (event.target as HTMLTextAreaElement).value;
    this.notes.update((all) => ({ ...all, [id]: value }));
  }

  noteValid(id: string): boolean {
    const length = this.noteFor(id).trim().length;
    return length >= 3 && length <= 1000;
  }

  decide(item: CancellationRequestItem, approve: boolean): void {
    const id = item.request.requestId;
    if (!this.noteValid(id) || this.busyId()) return;
    this.busyId.set(id);
    this.error.set(null);
    const action = approve ? 'approve' : 'reject';
    this.http
      .patch<CancellationRequestView>(
        `${API_BASE}/admin/nearfix/cancellation-requests/${id}/${action}`,
        { note: this.noteFor(id).trim() }
      )
      .subscribe({
        next: () => {
          this.busyId.set(null);
          this.notes.update((all) => {
            const next = { ...all };
            delete next[id];
            return next;
          });
          this.load();
        },
        error: (err: HttpErrorResponse) => {
          this.busyId.set(null);
          const detail = (err.error as { detail?: string } | null)?.detail;
          this.error.set(detail || 'The decision could not be saved.');
          this.load();
        },
      });
  }

  shortId(id: string): string {
    return id.slice(0, 8).toUpperCase();
  }
}
