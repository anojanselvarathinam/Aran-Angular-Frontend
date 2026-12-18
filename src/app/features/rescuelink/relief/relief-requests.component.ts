import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { forkJoin } from 'rxjs';
import { AdminLoadState, describeAdminHttpError } from '../../../core/services/admin-http-error';
import {
  enumName,
  humanizeEnum,
  RELIEF_ADMIN_TRANSITIONS,
  RELIEF_MAX_TAKE,
  RELIEF_REVIEWABLE,
  RELIEF_STATUSES,
  RELIEF_URGENCIES,
  ReliefApiStatus,
  RescueLinkAdminApi,
  RescueLinkAdminSummary,
  statusCount,
} from '../rescuelink-admin-api.service';

/** Display group used by the KPI cards and badge colours; `apiStatus` keeps the exact backend status. */
export type ReliefStatus = 'Pending' | 'In Coordination' | 'Fulfilled' | 'Closed';

const RELIEF_STATUS_GROUP: Record<ReliefApiStatus, ReliefStatus> = {
  Submitted: 'Pending',
  UnderReview: 'Pending',
  Approved: 'In Coordination',
  PartiallyFulfilled: 'In Coordination',
  Fulfilled: 'Fulfilled',
  Rejected: 'Closed',
  Cancelled: 'Closed',
};

const REVIEW_NOTES_MAX = 2000;
const STATUS_NOTE_MAX = 1000;

export interface ReliefItem {
  name: string;
  /** Item category from the request (the same value donors see). */
  category?: string;
  unit: string;
  requested: number;
  /** null when the server does not report received quantities. */
  confirmedReceived: number | null;
  pendingHandover?: number;
}

export interface DonorHandover {
  donorId: string;
  itemName: string;
  quantity: number;
  unit: string;
  destination: string;
  status: 'Receiver confirmation pending' | 'Confirmed';
  reportedAt: string;
}

export interface ReliefRequest {
  id: string;
  category: string;
  district: string;
  communityLabel: string;
  submissionDate: string;
  status: ReliefStatus;
  /** Exact backend status; absent for demo fixtures. */
  apiStatus?: ReliefApiStatus;
  statusLabel?: string;
  urgency?: string;
  items: ReliefItem[];
  donorHandovers?: DonorHandover[];
  notes?: string;
}

/** Maps one ReliefRequestAdminResponseDto row; enums may arrive as numbers or names. */
export function mapReliefRequest(row: Record<string, unknown>): ReliefRequest {
  const apiStatus = enumName(RELIEF_STATUSES, row['status']);
  const urgency = enumName(RELIEF_URGENCIES, row['urgency']);
  const items = Array.isArray(row['items']) ? (row['items'] as Array<Record<string, unknown>>) : [];
  const affected = Number(row['affectedPersonCount']);
  return {
    id: String(row['id'] ?? ''),
    category: items[0]?.['category']?.toString() || 'Not specified',
    district: row['locationDescription']?.toString() || 'Location not provided',
    communityLabel: Number.isFinite(affected) ? `Affected people: ${affected}` : 'Affected people: not provided',
    submissionDate: row['createdAt']?.toString() ?? '',
    // An unknown status is shown as such, never silently counted as pending.
    status: apiStatus ? RELIEF_STATUS_GROUP[apiStatus] : 'Closed',
    apiStatus: apiStatus ?? undefined,
    statusLabel: apiStatus ? humanizeEnum(apiStatus) : `Unknown status (${String(row['status'] ?? 'missing')})`,
    urgency: urgency ?? undefined,
    items: items.map((item) => ({
      name: item['itemName']?.toString() || 'Unnamed item',
      category: item['category']?.toString() || undefined,
      unit: item['unit']?.toString() ?? '',
      requested: Number(item['quantity'] ?? 0),
      // The admin API does not report received quantities; never present them as a confirmed zero.
      confirmedReceived: null,
    })),
    donorHandovers: [],
    notes: row['adminNotes']?.toString() || undefined,
  };
}

export interface CoordinationActivity {
  id: string;
  description: string;
  timestamp: string;
  type: 'fulfilled' | 'coordination' | 'handover';
}

@Component({
  selector: 'app-relief-requests',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './relief-requests.component.html',
  styleUrl: './relief-requests.component.css',
})
export class ReliefRequestsComponent implements OnInit, OnDestroy {
  private readonly api = inject(RescueLinkAdminApi);
  // Never pre-filled: live mode shows only server records, demo fixtures are loaded in demo mode only.
  readonly allRequests = signal<ReliefRequest[]>([]);
  readonly isLiveData = signal(false);

  // Live request state
  readonly loadState = signal<AdminLoadState>('loading');
  readonly loadError = signal<string | null>(null);
  readonly summary = signal<RescueLinkAdminSummary | null>(null);
  readonly summaryError = signal<string | null>(null);
  readonly serverStatusFilter = signal<ReliefApiStatus | null>(null);
  readonly requestLimit = RELIEF_MAX_TAKE;
  /** True when the server returned a full page, so older matching requests may exist beyond it. */
  readonly limitReached = computed(() => this.isLiveData() && this.allRequests().length >= this.requestLimit);
  readonly liveStatusOptions = RELIEF_STATUSES.map((status) => ({ value: status, label: humanizeEnum(status) }));

  // Admin action state
  readonly actionInFlight = signal(false);
  readonly actionError = signal<string | null>(null);
  readonly actionMessage = signal<string | null>(null);
  readonly reviewNotes = signal('');
  readonly statusNote = signal('');
  readonly pendingTransition = signal<ReliefApiStatus | null>(null);
  readonly reviewNotesMax = REVIEW_NOTES_MAX;
  readonly statusNoteMax = STATUS_NOTE_MAX;
  private loadGeneration = 0;

  ngOnInit(): void {
    if (!this.api.available) {
      this.loadState.set('loaded');
      this.allRequests.set([
        { id: 'RR-1001', category: 'Drinking Water', district: 'Mannar', communityLabel: 'Community A', submissionDate: '2026-11-20', status: 'Pending', items: [{ name: 'Food Packs', unit: 'packs', requested: 10, confirmedReceived: 0 }, { name: 'Drinking Water (5L)', unit: 'bottles', requested: 10, confirmedReceived: 0 }], notes: 'Demo fixture' },
        { id: 'RR-1002', category: 'Blankets & Bedding', district: 'Galle', communityLabel: 'Galle Coastal Shelter', submissionDate: '2026-11-21', status: 'In Coordination', items: [{ name: 'Blankets', unit: 'pieces', requested: 50, confirmedReceived: 20 }], notes: 'Demo fixture' },
        { id: 'RR-1003', category: 'Medical Supplies', district: 'Colombo', communityLabel: 'Community C', submissionDate: '2026-11-22', status: 'Fulfilled', items: [{ name: 'Medical Kits', unit: 'kits', requested: 5, confirmedReceived: 5 }] },
        { id: 'RR-1004', category: 'Food', district: 'Badulla', communityLabel: 'Community D', submissionDate: '2026-11-23', status: 'In Coordination', items: [{ name: 'Dry Ration Food Packs', unit: 'packs', requested: 100, confirmedReceived: 60, pendingHandover: 40 }], donorHandovers: [{ donorId: 'DON-2041', itemName: 'Dry Ration Food Packs', quantity: 40, unit: 'packs', destination: 'Badulla Relief Hub', status: 'Receiver confirmation pending', reportedAt: '2026-11-23' }] },
        { id: 'RR-1005', category: 'Clothing', district: 'Colombo', communityLabel: 'Community E', submissionDate: '2026-11-24', status: 'In Coordination', items: [{ name: 'Blankets', unit: 'pieces', requested: 50, confirmedReceived: 10 }] },
        { id: 'RR-1006', category: 'Shelter Supplies', district: 'Mullaitivu', communityLabel: 'Community F', submissionDate: '2026-11-25', status: 'Pending', items: [{ name: 'Tents', unit: 'tents', requested: 20, confirmedReceived: 0 }] },
      ]);
      return;
    }
    this.isLiveData.set(true);
    this.reload();
    // Auto refresh every second so a new request shows up right away.
    this.autoRefreshTimer = setInterval(() => this.silentRefresh(), 1000);
  }

  ngOnDestroy(): void {
    if (this.autoRefreshTimer) clearInterval(this.autoRefreshTimer);
  }

  private autoRefreshTimer?: ReturnType<typeof setInterval>;
  private silentRefreshInFlight = false;

  /** Background refresh: updates the list and totals without the loading state or clearing on errors. */
  private silentRefresh(): void {
    if (!this.api.available || this.silentRefreshInFlight || this.actionInFlight() || this.loadState() === 'loading') return;
    this.silentRefreshInFlight = true;
    const generation = this.loadGeneration;
    forkJoin({
      rows: this.api.reliefRequests(this.serverStatusFilter(), this.requestLimit),
      summary: this.api.summary(),
    }).subscribe({
      next: ({ rows, summary }) => {
        this.silentRefreshInFlight = false;
        if (generation !== this.loadGeneration) return;
        this.allRequests.set(rows.map(mapReliefRequest));
        this.summary.set(summary);
        this.loadState.set('loaded');
      },
      error: () => {
        this.silentRefreshInFlight = false; // keep the last list; the next tick retries
      },
    });
  }

  /** Loads the relief list and the server-side status totals together. */
  reload(): void {
    if (!this.api.available) return;
    const generation = ++this.loadGeneration;
    this.loadState.set('loading');
    this.loadError.set(null);
    this.api.reliefRequests(this.serverStatusFilter(), this.requestLimit).subscribe({
      next: (rows) => {
        if (generation !== this.loadGeneration) return;
        this.allRequests.set(rows.map(mapReliefRequest));
        this.loadState.set('loaded');
      },
      error: (error) => {
        if (generation !== this.loadGeneration) return;
        this.allRequests.set([]);
        this.loadError.set(describeAdminHttpError(error, 'load relief requests'));
        this.loadState.set('error');
      },
    });
    this.api.summary().subscribe({
      next: (summary) => {
        if (generation !== this.loadGeneration) return;
        this.summary.set(summary);
        this.summaryError.set(null);
      },
      error: (error) => {
        if (generation !== this.loadGeneration) return;
        this.summary.set(null);
        this.summaryError.set(describeAdminHttpError(error, 'load relief totals'));
      },
    });
  }

  /** True when the selected request can still receive review notes. */
  canReview(request: ReliefRequest | null): boolean {
    return !!request?.apiStatus && RELIEF_REVIEWABLE.includes(request.apiStatus);
  }

  allowedTransitions(request: ReliefRequest | null): readonly ReliefApiStatus[] {
    return request?.apiStatus ? RELIEF_ADMIN_TRANSITIONS[request.apiStatus] : [];
  }

  statusLabel(status: ReliefApiStatus): string {
    return humanizeEnum(status);
  }

  onReviewNotesInput(event: Event): void {
    this.reviewNotes.set((event.target as HTMLTextAreaElement).value);
  }

  onStatusNoteInput(event: Event): void {
    this.statusNote.set((event.target as HTMLTextAreaElement).value);
  }

  requestTransition(status: ReliefApiStatus): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.pendingTransition.set(status);
  }

  cancelTransition(): void {
    this.pendingTransition.set(null);
  }

  submitReview(request: ReliefRequest): void {
    const notes = this.reviewNotes().trim();
    if (!this.canReview(request) || !notes || notes.length > REVIEW_NOTES_MAX || this.actionInFlight()) return;
    this.runAction(this.api.reviewRelief(request.id, notes), 'save review notes', 'Review notes saved.');
  }

  confirmTransition(request: ReliefRequest): void {
    const next = this.pendingTransition();
    const note = this.statusNote().trim();
    if (!next || !this.allowedTransitions(request).includes(next) || note.length > STATUS_NOTE_MAX || this.actionInFlight()) return;
    this.runAction(
      this.api.updateReliefStatus(request.id, next, note || null),
      'update the request status',
      `Status changed to ${humanizeEnum(next)}.`,
    );
  }

  private runAction(request: ReturnType<RescueLinkAdminApi['reviewRelief']>, action: string, success: string): void {
    this.actionInFlight.set(true);
    this.actionError.set(null);
    this.actionMessage.set(null);
    request.subscribe({
      next: () => {
        this.actionInFlight.set(false);
        this.actionMessage.set(success);
        this.reviewNotes.set('');
        this.statusNote.set('');
        this.pendingTransition.set(null);
        // Re-read the server state so the list, detail and totals reflect the persisted change.
        this.reload();
      },
      error: (error) => {
        this.actionInFlight.set(false);
        this.actionError.set(describeAdminHttpError(error, action));
      },
    });
  }

  readonly simulatedActivities: CoordinationActivity[] = [];

  // KPI counts: server-wide totals in live mode (null when unavailable), fixture counts in demo mode.
  private liveCount(...statuses: ReliefApiStatus[]): number | null {
    const summary = this.summary();
    if (!summary) return null;
    return statuses.reduce((sum, status) => sum + statusCount(summary.reliefByStatus, status), 0);
  }

  private demoCount(status: ReliefStatus): number {
    return this.allRequests().filter((r) => r.status === status).length;
  }

  readonly totalRequestsCount = computed(() =>
    this.isLiveData() ? this.summary()?.reliefRequests ?? null : this.allRequests().length
  );
  readonly pendingCount = computed(() =>
    this.isLiveData() ? this.liveCount('Submitted', 'UnderReview') : this.demoCount('Pending')
  );
  readonly inCoordinationCount = computed(() =>
    this.isLiveData() ? this.liveCount('Approved', 'PartiallyFulfilled') : this.demoCount('In Coordination')
  );
  readonly fulfilledCount = computed(() =>
    this.isLiveData() ? this.liveCount('Fulfilled') : this.demoCount('Fulfilled')
  );

  readonly emptyTitle = computed(() => {
    if (this.isLiveData() && this.loadState() === 'loading') return 'Loading relief requests…';
    if (this.isLiveData() && this.loadState() === 'error') return 'Relief requests could not be loaded.';
    if (this.isLiveData() && this.allRequests().length === 0) {
      return this.serverStatusFilter() ? 'No relief requests have this status.' : 'No relief requests have been submitted.';
    }
    return 'No requests match the selected filters.';
  });

  /** Distinct values for the need-type and location filters, taken from the loaded records. */
  readonly needTypeOptions = computed(() => [...new Set(this.allRequests().map((r) => r.category))].sort());
  readonly districtOptions = computed(() => [...new Set(this.allRequests().map((r) => r.district))].sort());

  // Filter signals
  readonly searchQuery = signal<string>('');
  readonly statusFilter = signal<string>('all');
  readonly needTypeFilter = signal<string>('all');
  readonly districtFilter = signal<string>('all');

  // Sorting signals
  readonly sortColumn = signal<'id' | 'district' | 'category' | 'submissionDate' | 'status'>('id');
  readonly sortDirection = signal<'asc' | 'desc'>('asc');

  // Filtered requests
  readonly filteredRequests = computed(() => {
    let list = this.allRequests();
    const query = this.searchQuery().trim().toLowerCase();

    if (query) {
      list = list.filter(
        (r) =>
          r.id.toLowerCase().includes(query) ||
          r.district.toLowerCase().includes(query) ||
          r.category.toLowerCase().includes(query) ||
          r.communityLabel.toLowerCase().includes(query)
      );
    }

    const status = this.statusFilter();
    if (status !== 'all') {
      list = list.filter((r) => r.status === status || r.apiStatus === status);
    }

    const needType = this.needTypeFilter();
    if (needType !== 'all') {
      list = list.filter((r) => r.category === needType);
    }

    const district = this.districtFilter();
    if (district !== 'all') {
      list = list.filter((r) => r.district === district);
    }

    return list;
  });

  // Sorted requests
  readonly sortedRequests = computed(() => {
    const list = [...this.filteredRequests()];
    const col = this.sortColumn();
    const dir = this.sortDirection();

    return list.sort((a, b) => {
      let valA = a[col] || '';
      let valB = b[col] || '';

      if (col === 'id') {
        const numA = parseInt(a.id.replace(/\D/g, ''), 10) || 0;
        const numB = parseInt(b.id.replace(/\D/g, ''), 10) || 0;
        return dir === 'asc' ? numA - numB : numB - numA;
      }

      const cmp = valA.localeCompare(valB, undefined, { sensitivity: 'base' });
      return dir === 'asc' ? cmp : -cmp;
    });
  });

  readonly hasActiveFilters = computed(() => {
    return (
      this.searchQuery().trim() !== '' ||
      this.statusFilter() !== 'all' ||
      this.needTypeFilter() !== 'all' ||
      this.districtFilter() !== 'all'
    );
  });

  // Master-Detail view state: true = full-page detail view, false = list view
  readonly isDetailView = signal<boolean>(false);
  // Alias for backward compatibility with existing tests
  readonly isDetailDialogOpen = computed(() => this.isDetailView());
  readonly selectedRequestId = signal<string>('');

  private lastTriggerElement: HTMLElement | null = null;
  private savedScrollPosition = 0;

  readonly selectedRequest = computed(() => {
    const list = this.sortedRequests();
    const id = this.selectedRequestId();
    const found = list.find((r) => r.id === id);
    if (found) {
      return found;
    }
    return list.length > 0 ? list[0] : null;
  });

  // Neighboring record navigation helpers respecting current sorted results
  readonly currentRecordIndex = computed(() => {
    const list = this.sortedRequests();
    const current = this.selectedRequest();
    if (!current) return -1;
    return list.findIndex((r) => r.id === current.id);
  });

  readonly canNavigatePrevious = computed(() => this.currentRecordIndex() > 0);
  readonly canNavigateNext = computed(() => {
    const idx = this.currentRecordIndex();
    return idx >= 0 && idx < this.sortedRequests().length - 1;
  });

  toggleSort(column: 'id' | 'district' | 'category' | 'submissionDate' | 'status'): void {
    if (this.sortColumn() === column) {
      this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortColumn.set(column);
      this.sortDirection.set('asc');
    }
  }

  // Calculate still needed per item: pending handovers NEVER reduce remaining need
  calculateStillNeeded(item: ReliefItem): number | null {
    if (item.confirmedReceived === null) return null;
    return Math.max(0, item.requested - item.confirmedReceived);
  }

  // Calculate percentage confirmed per item
  calculateConfirmedPercentage(item: ReliefItem): number | null {
    if (item.confirmedReceived === null) return null;
    if (item.requested <= 0) return 100;
    return Math.min(100, Math.round((item.confirmedReceived / item.requested) * 100));
  }

  // Formats item summary for table column keeping units separate
  getItemSummary(items: ReliefItem[]): string {
    return items
      .map((item) => `${item.requested} ${item.unit} (${item.name})`)
      .join(' + ');
  }

  // Open full-page detail view for selected record
  openDetails(id: string, triggerElement?: HTMLElement): void {
    this.resetActionState();
    this.selectedRequestId.set(id);
    this.isDetailView.set(true);
    if (triggerElement) {
      this.lastTriggerElement = triggerElement;
    } else if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      this.lastTriggerElement = document.activeElement;
    }
    if (typeof window !== 'undefined') {
      this.savedScrollPosition = window.scrollY;
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    setTimeout(() => {
      const heading = document.getElementById('details-heading');
      if (heading) {
        heading.focus();
      }
    }, 0);
  }

  // Keep selectRequest backwards-compatible with row selection and existing tests
  selectRequest(id: string): void {
    this.openDetails(id);
  }

  // Return to full-width list view and restore scroll & focus
  backToList(): void {
    this.isDetailView.set(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: this.savedScrollPosition, behavior: 'instant' });
    }
    if (this.lastTriggerElement && typeof this.lastTriggerElement.focus === 'function') {
      setTimeout(() => {
        this.lastTriggerElement?.focus();
      }, 0);
    }
  }

  // Backward-compatible alias
  closeDetails(): void {
    this.backToList();
  }

  // Navigate to previous record in current sorted results
  selectPrevious(): void {
    const idx = this.currentRecordIndex();
    const list = this.sortedRequests();
    if (idx > 0) {
      this.resetActionState();
      this.selectedRequestId.set(list[idx - 1].id);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    }
  }

  // Navigate to next record in current sorted results
  selectNext(): void {
    const idx = this.currentRecordIndex();
    const list = this.sortedRequests();
    if (idx >= 0 && idx < list.length - 1) {
      this.resetActionState();
      this.selectedRequestId.set(list[idx + 1].id);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    }
  }

  onSearch(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.searchQuery.set(target.value);
  }

  onStatusFilter(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.statusFilter.set(target.value);
    if (this.isLiveData()) {
      // Status is filtered on the server so requests beyond the loaded page are included.
      this.serverStatusFilter.set(enumName(RELIEF_STATUSES, target.value));
      this.reload();
    }
  }

  onNeedTypeFilter(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.needTypeFilter.set(target.value);
  }

  onDistrictFilter(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.districtFilter.set(target.value);
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.statusFilter.set('all');
    this.needTypeFilter.set('all');
    this.districtFilter.set('all');
    if (this.isLiveData() && this.serverStatusFilter()) {
      this.serverStatusFilter.set(null);
      this.reload();
    }
  }

  private resetActionState(): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.reviewNotes.set('');
    this.statusNote.set('');
    this.pendingTransition.set(null);
  }
}
