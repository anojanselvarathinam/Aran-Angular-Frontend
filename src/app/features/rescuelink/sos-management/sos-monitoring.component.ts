import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ThemeSettingsService } from '../../../core/services/theme-settings.service';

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
export class SosMonitoringComponent {
  readonly themeService = inject(ThemeSettingsService);

  // Master fixture dataset with acknowledged reports and 1 unacknowledged offline report
  readonly allIncidents = signal<SosIncident[]>([
    {
      id: 'SOS-1045',
      category: 'Flood',
      reportedUrgency: 'Critical',
      affectedCount: 4,
      approximateArea: 'Colombo 05 (Havelock zone)',
      serverReceiptTime: 'Today, 10:24 AM',
      reviewStatus: 'Awaiting review',
      serverAcknowledged: true,
      locationSource: 'GPS Sensor',
      locationCorrected: false,
      contactPseudonym: 'Report #412',
      situationSummary: 'Water level rising quickly in residential compound. Occupants moved to upper floor with essentials.',
    },
    {
      id: 'SOS-1046',
      category: 'Landslide',
      reportedUrgency: 'Critical',
      affectedCount: 6,
      approximateArea: 'Ratnapura (Kalu Ganga basin)',
      serverReceiptTime: 'Today, 09:55 AM',
      reviewStatus: 'Under review',
      serverAcknowledged: true,
      locationSource: 'Network Cell Triangulation',
      locationCorrected: true,
      correctionNotes: 'Coordinates adjusted 400m east based on reported landmark near stream bend.',
      contactPseudonym: 'Report #318',
      situationSummary: 'Mud and loose gravel embankment blocking rear egress pathway. Road access currently blocked.',
    },
    {
      id: 'SOS-1047',
      category: 'Medical Emergency',
      reportedUrgency: 'High',
      affectedCount: 1,
      approximateArea: 'Galle (Karapitiya lowlands)',
      serverReceiptTime: 'Today, 09:12 AM',
      reviewStatus: 'Awaiting review',
      serverAcknowledged: true,
      locationSource: 'GPS Sensor',
      locationCorrected: false,
      contactPseudonym: 'Report #552',
      situationSummary: 'Elderly resident requiring medical supply replenishment and safe transfer assistance.',
    },
    {
      id: 'SOS-1048',
      category: 'Cyclone',
      reportedUrgency: 'Moderate',
      affectedCount: 3,
      approximateArea: 'Matara (Nilwala river zone)',
      serverReceiptTime: 'Today, 08:40 AM',
      reviewStatus: 'Reviewed',
      serverAcknowledged: true,
      locationSource: 'User Declared Landmark',
      locationCorrected: true,
      correctionNotes: 'Cross-checked with municipal landmark registry at river bridge junction.',
      contactPseudonym: 'Report #720',
      situationSummary: 'Roof sheets detached due to gale force winds. Living space exposed to heavy rainfall.',
    },
    {
      id: 'SOS-1049',
      category: 'Flood',
      reportedUrgency: 'High',
      affectedCount: 5,
      approximateArea: 'Kalutara (Kalu Ganga estuary)',
      serverReceiptTime: 'Today, 08:15 AM',
      reviewStatus: 'Under review',
      serverAcknowledged: true,
      locationSource: 'Network Cell Triangulation',
      locationCorrected: false,
      contactPseudonym: 'Report #891',
      situationSummary: 'Submerged access roadway preventing vehicle departure. Water level stable at ~1.5 feet.',
    },
    {
      id: 'SOS-1050',
      category: 'Structural Collapse',
      reportedUrgency: 'Moderate',
      affectedCount: 2,
      approximateArea: 'Kandy (Peradeniya perimeter)',
      serverReceiptTime: 'Yesterday, 11:30 PM',
      reviewStatus: 'Reviewed',
      serverAcknowledged: true,
      locationSource: 'GPS Sensor',
      locationCorrected: false,
      contactPseudonym: 'Report #234',
      situationSummary: 'Perimeter masonry boundary wall collapsed into adjacent empty yard. Inhabitants safe inside.',
    },
    // Offline / Unacknowledged fixture: Must NEVER appear in acknowledged queue table or KPI summary counts
    {
      id: 'SOS-1099',
      category: 'Flood',
      reportedUrgency: 'Critical',
      affectedCount: 8,
      approximateArea: 'Badulla (Off-grid remote sector)',
      serverReceiptTime: 'Pending transmission',
      reviewStatus: 'Awaiting review',
      serverAcknowledged: false,
      locationSource: 'Network Cell Triangulation',
      locationCorrected: false,
      contactPseudonym: 'Offline Queue Item #999',
      situationSummary: 'Cached on client device while network was offline; server delivery handshake not established.',
    },
  ]);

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

  readonly selectedIncidentId = signal<string>('SOS-1045');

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
