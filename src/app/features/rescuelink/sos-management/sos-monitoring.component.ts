import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { API_BASE } from '../../../core/config/api.config';

export type SosReviewStatus = 'Awaiting review' | 'Under review' | 'Reviewed';
export type SosUrgency = 'Critical' | 'High' | 'Moderate';
export type LocationSource = 'Network Cell Triangulation' | 'GPS Sensor' | 'User Declared Landmark';

export interface SosIncident {
  id: string;
  category: 'Flood' | 'Landslide' | 'Cyclone' | 'Medical Emergency' | 'Structural Collapse';
  reportedUrgency: SosUrgency;
  affectedCount: number;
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

@Component({
  selector: 'app-sos-monitoring',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './sos-monitoring.component.html',
  styleUrl: './sos-monitoring.component.css',
})
export class SosMonitoringComponent implements OnInit {
  private readonly http = inject(HttpClient, { optional: true });
  readonly allIncidents = signal<SosIncident[]>([
    { id: 'SOS-1045', category: 'Flood', reportedUrgency: 'Critical', affectedCount: 12, approximateArea: 'Mannar', serverReceiptTime: '2026-11-20T09:00:00Z', reviewStatus: 'Awaiting review', serverAcknowledged: true, locationSource: 'GPS Sensor', locationCorrected: false, contactPseudonym: 'Registered account', situationSummary: 'Flooded low-lying homes.' },
    { id: 'SOS-1046', category: 'Medical Emergency', reportedUrgency: 'Critical', affectedCount: 1, approximateArea: 'Jaffna', serverReceiptTime: '2026-11-20T09:10:00Z', reviewStatus: 'Under review', serverAcknowledged: true, locationSource: 'Network Cell Triangulation', locationCorrected: true, correctionNotes: 'Coordinates adjusted 400m east', contactPseudonym: 'Registered account', situationSummary: 'Urgent medical assistance.' },
    { id: 'SOS-1047', category: 'Landslide', reportedUrgency: 'High', affectedCount: 4, approximateArea: 'Galle', serverReceiptTime: '2026-11-20T09:20:00Z', reviewStatus: 'Reviewed', serverAcknowledged: true, locationSource: 'User Declared Landmark', locationCorrected: false, contactPseudonym: 'Registered account', situationSummary: 'Road blocked by landslide.' },
    { id: 'SOS-1048', category: 'Structural Collapse', reportedUrgency: 'High', affectedCount: 3, approximateArea: 'Colombo', serverReceiptTime: '2026-11-20T09:30:00Z', reviewStatus: 'Awaiting review', serverAcknowledged: true, locationSource: 'GPS Sensor', locationCorrected: false, contactPseudonym: 'Authorized guest', situationSummary: 'Damaged structure.' },
    { id: 'SOS-1049', category: 'Cyclone', reportedUrgency: 'Moderate', affectedCount: 8, approximateArea: 'Mullaitivu', serverReceiptTime: '2026-11-20T09:40:00Z', reviewStatus: 'Under review', serverAcknowledged: true, locationSource: 'Network Cell Triangulation', locationCorrected: false, contactPseudonym: 'Registered account', situationSummary: 'Cyclone shelter request.' },
    { id: 'SOS-1050', category: 'Cyclone', reportedUrgency: 'Moderate', affectedCount: 2, approximateArea: 'Galle', serverReceiptTime: '2026-11-20T09:50:00Z', reviewStatus: 'Reviewed', serverAcknowledged: true, locationSource: 'GPS Sensor', locationCorrected: false, contactPseudonym: 'Registered account', situationSummary: 'House fire.' },
    { id: 'SOS-1099', category: 'Flood', reportedUrgency: 'Moderate', affectedCount: 1, approximateArea: 'Offline Test Area', serverReceiptTime: '', reviewStatus: 'Awaiting review', serverAcknowledged: false, locationSource: 'GPS Sensor', locationCorrected: false, contactPseudonym: 'Registered account', situationSummary: 'Offline Queue Item' },
  ]);
  readonly isLiveData = signal(false);

  ngOnInit(): void {
    if (!this.http) {
      this.allIncidents.set([
        { id: 'SOS-1045', category: 'Flood', reportedUrgency: 'Critical', affectedCount: 12, approximateArea: 'Mannar', serverReceiptTime: '2026-11-20T09:00:00Z', reviewStatus: 'Awaiting review', serverAcknowledged: true, locationSource: 'GPS Sensor', locationCorrected: false, contactPseudonym: 'Registered account', situationSummary: 'Flooded low-lying homes.' },
        { id: 'SOS-1046', category: 'Medical Emergency', reportedUrgency: 'Critical', affectedCount: 1, approximateArea: 'Jaffna', serverReceiptTime: '2026-11-20T09:10:00Z', reviewStatus: 'Under review', serverAcknowledged: true, locationSource: 'GPS Sensor', locationCorrected: true, correctionNotes: 'Corrected by authorized review.', contactPseudonym: 'Registered account', situationSummary: 'Urgent medical assistance.' },
        { id: 'SOS-1047', category: 'Landslide', reportedUrgency: 'High', affectedCount: 4, approximateArea: 'Badulla', serverReceiptTime: '2026-11-20T09:20:00Z', reviewStatus: 'Reviewed', serverAcknowledged: true, locationSource: 'User Declared Landmark', locationCorrected: false, contactPseudonym: 'Registered account', situationSummary: 'Road blocked by landslide.' },
        { id: 'SOS-1048', category: 'Structural Collapse', reportedUrgency: 'High', affectedCount: 3, approximateArea: 'Colombo', serverReceiptTime: '2026-11-20T09:30:00Z', reviewStatus: 'Awaiting review', serverAcknowledged: true, locationSource: 'GPS Sensor', locationCorrected: false, contactPseudonym: 'Authorized guest', situationSummary: 'Damaged structure.' },
        { id: 'SOS-1049', category: 'Cyclone', reportedUrgency: 'Moderate', affectedCount: 8, approximateArea: 'Mullaitivu', serverReceiptTime: '2026-11-20T09:40:00Z', reviewStatus: 'Under review', serverAcknowledged: true, locationSource: 'Network Cell Triangulation', locationCorrected: false, contactPseudonym: 'Registered account', situationSummary: 'Cyclone shelter request.' },
        { id: 'SOS-1050', category: 'Cyclone', reportedUrgency: 'Moderate', affectedCount: 2, approximateArea: 'Galle', serverReceiptTime: '2026-11-20T09:50:00Z', reviewStatus: 'Reviewed', serverAcknowledged: true, locationSource: 'GPS Sensor', locationCorrected: false, contactPseudonym: 'Registered account', situationSummary: 'House fire.' },
        { id: 'SOS-1099', category: 'Flood', reportedUrgency: 'Moderate', affectedCount: 1, approximateArea: 'Offline Test Area', serverReceiptTime: '', reviewStatus: 'Awaiting review', serverAcknowledged: false, locationSource: 'GPS Sensor', locationCorrected: false, contactPseudonym: 'Registered account', situationSummary: 'Offline Queue Item' },
      ]);
      return;
    }
    this.isLiveData.set(false);
    this.http.get<{ items: Array<Record<string, unknown>> }>(
      `${API_BASE}/admin/sos`,
      { params: { page: '1', pageSize: '100' } },
    ).subscribe({
      next: response => {
        this.isLiveData.set(true);
        const rows = Array.isArray(response?.items) ? response.items : [];
        this.allIncidents.set(rows.map(row => {
          const id = String(row['id'] ?? '');
          const category = String(row['emergencyCategory'] ?? 'Other');
          const urgency = String(row['urgency'] ?? 'Moderate');
          const status = String(row['reviewStatus'] ?? 'AwaitingReview');
          const area = row['locationDescription']?.toString()
            || row['nearbyLandmark']?.toString()
            || (row['latitude'] != null && row['longitude'] != null
              ? `${row['latitude']}, ${row['longitude']}`
              : 'Location unavailable');
          return {
            id,
            category: (['Flood', 'Landslide', 'Cyclone', 'Medical Emergency', 'Structural Collapse'].includes(category)
              ? category : 'Flood') as SosIncident['category'],
            reportedUrgency: (['Critical', 'High', 'Moderate'].includes(urgency)
              ? urgency : 'Moderate') as SosUrgency,
            affectedCount: Number(row['affectedPeopleCount'] ?? 0),
            approximateArea: area,
            serverReceiptTime: String(row['serverReceivedAtUtc'] ?? ''),
            reviewStatus: status === 'UnderReview'
              ? 'Under review'
              : status === 'Reviewed'
                ? 'Reviewed'
                : 'Awaiting review',
            serverAcknowledged: row['serverReceiptStatus'] === 'Received',
            locationSource: row['latitude'] != null && row['longitude'] != null
              ? 'GPS Sensor'
              : 'User Declared Landmark',
            locationCorrected: row['correctedLatitude'] != null && row['correctedLongitude'] != null,
            correctionNotes: row['locationCorrectionReason']?.toString(),
            contactPseudonym: row['reporterType'] === 'Guest' ? 'Authorized guest' : 'Registered account',
            situationSummary: row['description']?.toString() || 'No additional description provided.',
          } satisfies SosIncident;
        }));
      },
      error: () => this.isLiveData.set(false),
    });
  }

  reviewIncident(id: string, status: 'AwaitingReview' | 'UnderReview' | 'Reviewed', note?: string): void {
    if (!this.http) return;
    this.http.patch<Record<string, unknown>>(`${API_BASE}/admin/sos/${id}/review`, {
      status,
      note: note ?? null,
    }).subscribe({
      next: () => this.ngOnInit(),
    });
  }

  correctIncidentLocation(id: string, latitude: number, longitude: number, reason: string): void {
    if (!this.http) return;
    this.http.patch<Record<string, unknown>>(`${API_BASE}/admin/sos/${id}/location`, {
      latitude,
      longitude,
      reason,
    }).subscribe({
      next: () => this.ngOnInit(),
    });
  }

  // Only acknowledged reports are admitted into the administrative monitoring queue
  readonly acknowledgedQueue = computed(() =>
    this.allIncidents().filter((item) => item.serverAcknowledged)
  );

  // Derived summary counts exclusively from acknowledged records
  readonly totalReceivedCount = computed(() => this.acknowledgedQueue().length);
  readonly awaitingReviewCount = computed(
    () => this.acknowledgedQueue().filter((i) => i.reviewStatus === 'Awaiting review').length
  );
  readonly underReviewCount = computed(
    () => this.acknowledgedQueue().filter((i) => i.reviewStatus === 'Under review').length
  );
  readonly reviewedCount = computed(
    () => this.acknowledgedQueue().filter((i) => i.reviewStatus === 'Reviewed').length
  );

  // Filter signals
  readonly searchQuery = signal<string>('');
  readonly statusFilter = signal<string>('all');
  readonly urgencyFilter = signal<string>('all');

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
        return dir === 'asc' ? a.affectedCount - b.affectedCount : b.affectedCount - a.affectedCount;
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
  }

  onUrgencyFilter(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.urgencyFilter.set(target.value);
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.statusFilter.set('all');
    this.urgencyFilter.set('all');
  }
}
