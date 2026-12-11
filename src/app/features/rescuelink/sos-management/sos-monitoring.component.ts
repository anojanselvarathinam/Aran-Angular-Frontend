import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AdminLoadState, describeAdminHttpError } from '../../../core/services/admin-http-error';
import {
  enumName,
  RescueLinkAdminApi,
  RescueLinkAdminSummary,
  SOS_MAX_PAGE_SIZE,
  SOS_REVIEW_STATUSES,
  SosApiReviewStatus,
  statusCount,
} from '../rescuelink-admin-api.service';

export type SosReviewStatus = 'Awaiting review' | 'Under review' | 'Reviewed';
/** Urgency values with dedicated badge styles; any other server value is displayed unchanged. */
export type SosUrgency = 'Critical' | 'High' | 'Moderate';
export type LocationSource =
  | 'Network Cell Triangulation'
  | 'GPS Sensor'
  | 'User Declared Landmark'
  // The admin API does not report how a location was captured; never present it as GPS.
  | 'Coordinates provided (source not reported)'
  | 'No coordinates (description only)';

const REVIEW_STATUS_LABELS: Record<SosApiReviewStatus, SosReviewStatus> = {
  AwaitingReview: 'Awaiting review',
  UnderReview: 'Under review',
  Reviewed: 'Reviewed',
};

const SOS_PAGE_SIZE = 25;

export interface SosIncident {
  id: string;
  /** Category exactly as submitted; free text on the server. */
  category: string;
  reportedUrgency: string;
  /** null when the reporter did not give a count; never shown as zero. */
  affectedCount: number | null;
  approximateArea: string;
  serverReceiptTime: string;
  reviewStatus: SosReviewStatus;
  serverAcknowledged: boolean;
  locationSource: LocationSource;
  locationCorrected: boolean;
  correctionNotes?: string;
  contactPseudonym: string;
  situationSummary: string;
}

/** Maps one admin SOS summary row. Category and urgency are shown as received, never substituted. */
export function mapSosIncident(row: Record<string, unknown>): SosIncident {
  const status = enumName(SOS_REVIEW_STATUSES, row['reviewStatus']);
  const hasCoordinates = row['latitude'] != null && row['longitude'] != null;
  return {
    id: String(row['id'] ?? ''),
    category: row['emergencyCategory']?.toString().trim() || 'Not specified',
    reportedUrgency: row['urgency']?.toString().trim() || 'Not specified',
    affectedCount: row['affectedPeopleCount'] == null ? null : Number(row['affectedPeopleCount']),
    approximateArea: row['locationDescription']?.toString()
      || row['nearbyLandmark']?.toString()
      || (hasCoordinates ? `${row['latitude']}, ${row['longitude']}` : 'Location unavailable'),
    serverReceiptTime: row['serverReceivedAtUtc']?.toString() ?? '',
    reviewStatus: status ? REVIEW_STATUS_LABELS[status] : 'Awaiting review',
    serverAcknowledged: row['serverReceiptStatus'] === 'Received',
    locationSource: hasCoordinates ? 'Coordinates provided (source not reported)' : 'No coordinates (description only)',
    locationCorrected: row['correctedLatitude'] != null && row['correctedLongitude'] != null,
    correctionNotes: row['locationCorrectionReason']?.toString(),
    contactPseudonym: row['reporterType'] === 'Guest' ? 'Authorized guest' : 'Registered account',
    situationSummary: row['description']?.toString() || 'No additional description provided.',
  };
}

@Component({
  selector: 'app-sos-monitoring',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './sos-monitoring.component.html',
  styleUrl: './sos-monitoring.component.css',
})
export class SosMonitoringComponent implements OnInit {
  private readonly api = inject(RescueLinkAdminApi);
  // Never pre-filled: live mode shows only server records, demo fixtures are loaded in demo mode only.
  readonly allIncidents = signal<SosIncident[]>([]);
  readonly isLiveData = signal(false);

  // Live paging and request state (GET /api/admin/sos is paged and returns the matching total)
  readonly loadState = signal<AdminLoadState>('loading');
  readonly loadError = signal<string | null>(null);
  readonly page = signal(1);
  readonly pageSize = SOS_PAGE_SIZE;
  readonly totalMatching = signal(0);
  readonly serverStatusFilter = signal<SosApiReviewStatus | null>(null);
  readonly summary = signal<RescueLinkAdminSummary | null>(null);
  readonly summaryError = signal<string | null>(null);
  readonly detailError = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalMatching() / this.pageSize)));
  readonly pageStart = computed(() => (this.totalMatching() === 0 ? 0 : (this.page() - 1) * this.pageSize + 1));
  readonly pageEnd = computed(() => Math.min(this.page() * this.pageSize, this.totalMatching()));
  private loadGeneration = 0;

  ngOnInit(): void {
    if (!this.api.available) {
      this.loadState.set('loaded');
      this.allIncidents.set([
      { id: 'SOS-1045', category: 'Flood', reportedUrgency: 'Critical', affectedCount: 12, approximateArea: 'Mannar', serverReceiptTime: '2026-11-20T09:00:00Z', reviewStatus: 'Awaiting review', serverAcknowledged: true, locationSource: 'GPS Sensor', locationCorrected: false, contactPseudonym: 'Registered account', situationSummary: 'Flooded low-lying homes.' },
      { id: 'SOS-1046', category: 'Medical Emergency', reportedUrgency: 'Critical', affectedCount: 1, approximateArea: 'Jaffna', serverReceiptTime: '2026-11-20T09:10:00Z', reviewStatus: 'Under review', serverAcknowledged: true, locationSource: 'Network Cell Triangulation', locationCorrected: true, correctionNotes: 'Coordinates adjusted 400m east', contactPseudonym: 'Registered account', situationSummary: 'Urgent medical assistance.' },
      { id: 'SOS-1047', category: 'Landslide', reportedUrgency: 'High', affectedCount: 4, approximateArea: 'Galle', serverReceiptTime: '2026-11-20T09:20:00Z', reviewStatus: 'Reviewed', serverAcknowledged: true, locationSource: 'User Declared Landmark', locationCorrected: false, contactPseudonym: 'Registered account', situationSummary: 'Road blocked by landslide.' },
      { id: 'SOS-1048', category: 'Structural Collapse', reportedUrgency: 'High', affectedCount: 3, approximateArea: 'Colombo', serverReceiptTime: '2026-11-20T09:30:00Z', reviewStatus: 'Awaiting review', serverAcknowledged: true, locationSource: 'GPS Sensor', locationCorrected: false, contactPseudonym: 'Authorized guest', situationSummary: 'Damaged structure.' },
      { id: 'SOS-1049', category: 'Cyclone', reportedUrgency: 'Moderate', affectedCount: 8, approximateArea: 'Mullaitivu', serverReceiptTime: '2026-11-20T09:40:00Z', reviewStatus: 'Under review', serverAcknowledged: true, locationSource: 'Network Cell Triangulation', locationCorrected: false, contactPseudonym: 'Registered account', situationSummary: 'Cyclone shelter request.' },
      { id: 'SOS-1050', category: 'Cyclone', reportedUrgency: 'Moderate', affectedCount: 2, approximateArea: 'Galle', serverReceiptTime: '2026-11-20T09:50:00Z', reviewStatus: 'Reviewed', serverAcknowledged: true, locationSource: 'GPS Sensor', locationCorrected: false, contactPseudonym: 'Registered account', situationSummary: 'House fire.' },
      { id: 'SOS-1099', category: 'Flood', reportedUrgency: 'Moderate', affectedCount: 1, approximateArea: 'Offline Test Area', serverReceiptTime: '', reviewStatus: 'Awaiting review', serverAcknowledged: false, locationSource: 'GPS Sensor', locationCorrected: false, contactPseudonym: 'Registered account', situationSummary: 'Offline Queue Item' },
      ]);
      return;
    }
    this.isLiveData.set(true);
    this.reload();
  }

  /** Loads the current page and the server-wide review totals. */
  reload(): void {
    if (!this.api.available) return;
    const generation = ++this.loadGeneration;
    this.loadState.set('loading');
    this.loadError.set(null);
    this.api.sosPage(this.page(), this.pageSize, this.serverStatusFilter()).subscribe({
      next: (result) => {
        if (generation !== this.loadGeneration) return;
        this.totalMatching.set(result.total);
        this.allIncidents.set(result.items.map(mapSosIncident));
        this.loadState.set('loaded');
        // A shrinking result set (e.g. after other admins review reports) can leave this page empty.
        if (result.items.length === 0 && result.total > 0 && this.page() > this.totalPages()) {
          this.page.set(this.totalPages());
          this.reload();
        }
      },
      error: (error) => {
        if (generation !== this.loadGeneration) return;
        this.allIncidents.set([]);
        this.totalMatching.set(0);
        this.loadError.set(describeAdminHttpError(error, 'load SOS reports'));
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
        this.summaryError.set(describeAdminHttpError(error, 'load SOS totals'));
      },
    });
  }

  goToPage(page: number): void {
    const target = Math.min(Math.max(1, page), this.totalPages());
    if (target === this.page() || this.loadState() === 'loading') return;
    this.page.set(target);
    this.reload();
  }

  reviewIncident(id: string, status: SosApiReviewStatus, note?: string): void {
    if (!this.api.available) return;
    this.actionError.set(null);
    this.api.reviewSos(id, status, note ?? null).subscribe({
      next: () => this.reload(),
      error: (error) => this.actionError.set(describeAdminHttpError(error, 'update the SOS review status')),
    });
  }

  correctIncidentLocation(id: string, latitude: number, longitude: number, reason: string): void {
    if (!this.api.available) return;
    this.actionError.set(null);
    this.api.correctSosLocation(id, latitude, longitude, reason).subscribe({
      next: () => this.reload(),
      error: (error) => this.actionError.set(describeAdminHttpError(error, 'correct the SOS location')),
    });
  }

  // Only acknowledged reports are admitted into the administrative monitoring queue
  readonly acknowledgedQueue = computed(() =>
    this.allIncidents().filter((item) => item.serverAcknowledged)
  );

  // KPI counts: server-wide totals in live mode (null when unavailable), fixture counts in demo mode.
  private liveReviewCount(status: SosApiReviewStatus): number | null {
    const summary = this.summary();
    return summary ? statusCount(summary.sos.byReviewStatus, status) : null;
  }

  private demoReviewCount(status: SosReviewStatus): number {
    return this.acknowledgedQueue().filter((i) => i.reviewStatus === status).length;
  }

  readonly totalReceivedCount = computed(() =>
    this.isLiveData() ? this.summary()?.sos.total ?? null : this.acknowledgedQueue().length
  );
  readonly awaitingReviewCount = computed(() =>
    this.isLiveData() ? this.liveReviewCount('AwaitingReview') : this.demoReviewCount('Awaiting review')
  );
  readonly underReviewCount = computed(() =>
    this.isLiveData() ? this.liveReviewCount('UnderReview') : this.demoReviewCount('Under review')
  );
  readonly reviewedCount = computed(() =>
    this.isLiveData() ? this.liveReviewCount('Reviewed') : this.demoReviewCount('Reviewed')
  );

  readonly emptyTitle = computed(() => {
    if (this.isLiveData() && this.loadState() === 'loading') return 'Loading SOS reports…';
    if (this.isLiveData() && this.loadState() === 'error') return 'SOS reports could not be loaded';
    return this.allIncidents().length === 0
      ? 'No SOS incident reports available'
      : 'No incident reports match the current search or filter criteria';
  });

  // Filter signals
  readonly searchQuery = signal<string>('');
  readonly statusFilter = signal<string>('all');
  readonly urgencyFilter = signal<string>('all');
  // Live urgency is a free-text value, so options come from the loaded reports rather than a fixed demo list.
  readonly urgencyOptions = computed(() =>
    this.isLiveData()
      ? [...new Set(this.allIncidents().map((item) => item.reportedUrgency))].sort()
      : ['Critical', 'High', 'Moderate']
  );

  // Sorting signals: Default to 'urgency' priority (Critical -> High -> Moderate)
  readonly sortColumn = signal<'urgency' | 'id' | 'affectedCount' | 'reviewStatus'>('urgency');
  readonly sortDirection = signal<'asc' | 'desc'>('asc');

  // Filtered list for the monitoring table
  readonly filteredIncidents = computed(() => {
    let list = this.acknowledgedQueue();
    const query = this.searchQuery().trim().toLowerCase();

    if (query) {
      list = list.filter(
        (item) =>
          item.id.toLowerCase().includes(query) ||
          item.approximateArea.toLowerCase().includes(query) ||
          item.category.toLowerCase().includes(query)
      );
    }

    const status = this.statusFilter();
    if (status !== 'all') {
      list = list.filter((item) => item.reviewStatus === status);
    }

    const urgency = this.urgencyFilter();
    if (urgency !== 'all') {
      list = list.filter((item) => item.reportedUrgency === urgency);
    }

    return list;
  });

  // Sorted list preserving humanitarian operational priority
  readonly sortedIncidents = computed(() => {
    const list = [...this.filteredIncidents()];
    const col = this.sortColumn();
    const dir = this.sortDirection();

    const urgencyWeights: Record<string, number> = {
      Critical: 3,
      High: 2,
      Moderate: 1,
    };

    return list.sort((a, b) => {
      if (col === 'urgency') {
        const weightA = urgencyWeights[a.reportedUrgency] || 0;
        const weightB = urgencyWeights[b.reportedUrgency] || 0;
        // In asc for urgency: Highest priority (Critical = 3) appears first
        return dir === 'asc' ? weightB - weightA : weightA - weightB;
      }
      if (col === 'id') {
        const numA = parseInt(a.id.replace(/\D/g, ''), 10) || 0;
        const numB = parseInt(b.id.replace(/\D/g, ''), 10) || 0;
        return dir === 'asc' ? numA - numB : numB - numA;
      }
      if (col === 'affectedCount') {
        const countA = a.affectedCount ?? -1;
        const countB = b.affectedCount ?? -1;
        return dir === 'asc' ? countA - countB : countB - countA;
      }
      const valA = a[col] || '';
      const valB = b[col] || '';
      const cmp = valA.localeCompare(valB, undefined, { sensitivity: 'base' });
      return dir === 'asc' ? cmp : -cmp;
    });
  });

  // Master-Detail view state: true = full-page detail view, false = list view
  readonly isDetailView = signal<boolean>(false);
  // Alias for backward compatibility with existing tests
  readonly isDetailDialogOpen = computed(() => this.isDetailView());

  readonly selectedIncidentId = signal<string>('');

  private lastTriggerElement: HTMLElement | null = null;
  private savedScrollPosition = 0;

  readonly selectedIncident = computed(() => {
    const list = this.sortedIncidents();
    const id = this.selectedIncidentId();
    const found = list.find((i) => i.id === id);
    if (found) {
      return found;
    }
    return list.length > 0 ? list[0] : null;
  });

  // Neighboring record navigation helpers respecting current sorted results
  readonly currentRecordIndex = computed(() => {
    const list = this.sortedIncidents();
    const current = this.selectedIncident();
    if (!current) return -1;
    return list.findIndex((i) => i.id === current.id);
  });

  readonly canNavigatePrevious = computed(() => this.currentRecordIndex() > 0);
  readonly canNavigateNext = computed(() => {
    const idx = this.currentRecordIndex();
    return idx >= 0 && idx < this.sortedIncidents().length - 1;
  });

  toggleSort(column: 'urgency' | 'id' | 'affectedCount' | 'reviewStatus'): void {
    if (this.sortColumn() === column) {
      this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortColumn.set(column);
      this.sortDirection.set('asc');
    }
  }

  // Open full-page details view for selected incident
  openDetails(id: string, triggerElement?: HTMLElement): void {
    this.selectedIncidentId.set(id);
    this.loadDetail(id);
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

  // Keep selectIncident backwards-compatible with row click and existing tests
  selectIncident(id: string): void {
    this.openDetails(id);
  }

  // Return to list view and restore scroll & focus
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

  // Navigate to previous record in current filtered results
  selectPrevious(): void {
    const idx = this.currentRecordIndex();
    const list = this.filteredIncidents();
    if (idx > 0) {
      this.selectedIncidentId.set(list[idx - 1].id);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    }
  }

  // Navigate to next record in current filtered results
  selectNext(): void {
    const idx = this.currentRecordIndex();
    const list = this.filteredIncidents();
    if (idx >= 0 && idx < list.length - 1) {
      this.selectedIncidentId.set(list[idx + 1].id);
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
      // Review status is filtered on the server so the page and total cover every matching report.
      const apiStatus = (Object.keys(REVIEW_STATUS_LABELS) as SosApiReviewStatus[])
        .find((key) => REVIEW_STATUS_LABELS[key] === target.value) ?? null;
      this.serverStatusFilter.set(apiStatus);
      this.page.set(1);
      this.reload();
    }
  }

  onUrgencyFilter(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.urgencyFilter.set(target.value);
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.statusFilter.set('all');
    this.urgencyFilter.set('all');
    if (this.isLiveData() && this.serverStatusFilter()) {
      this.serverStatusFilter.set(null);
      this.page.set(1);
      this.reload();
    }
  }

  /** The list endpoint returns summaries only; the description and correction details come from the detail endpoint. */
  private loadDetail(id: string): void {
    if (!this.isLiveData()) return;
    this.detailError.set(null);
    this.api.sosDetail(id).subscribe({
      next: (detail) => {
        const summary = detail['request'];
        if (!summary || typeof summary !== 'object') return;
        // Contact phone numbers in the detail response are intentionally not mapped or displayed.
        const merged = mapSosIncident({
          ...(summary as Record<string, unknown>),
          description: detail['description'],
          correctedLatitude: detail['correctedLatitude'],
          correctedLongitude: detail['correctedLongitude'],
          locationCorrectionReason: detail['locationCorrectionReason'],
        });
        this.allIncidents.update((list) => list.map((item) => (item.id === merged.id ? merged : item)));
      },
      error: (error) => this.detailError.set(describeAdminHttpError(error, 'load the full SOS report')),
    });
  }
}
