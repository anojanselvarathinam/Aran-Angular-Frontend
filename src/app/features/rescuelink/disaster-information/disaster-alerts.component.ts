import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { API_BASE } from '../../../core/config/api.config';

export type AlertVerificationState = 'Verified source' | 'Unverified source';
export type AlertSeverity = 'Warning' | 'Advisory' | 'Watch';

export interface DisasterAlert {
  id: string;
  title: string;
  category: string;
  district: string;
  severity: AlertSeverity;
  source: string;
  verificationState: AlertVerificationState;
  publishedAt: string;
  publishedDisplay: string;
  expiresAt: string;
  expiresDisplay: string;
  summary: string;
  guidanceNotes: string;
}

// Fixed demo reference time so active and expired states are 100% deterministic and reproducible
export const DEMO_REFERENCE_TIME = new Date('2026-11-20T12:00:00Z');

@Component({
  selector: 'app-disaster-alerts',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './disaster-alerts.component.html',
  styleUrl: './disaster-alerts.component.css',
})
export class DisasterAlertsComponent implements OnInit {
  private readonly http = inject(HttpClient, { optional: true });
  readonly referenceTime = DEMO_REFERENCE_TIME;

  readonly allAlerts = signal<DisasterAlert[]>([
    { id: 'DA-1001', title: 'Flood Advisory', category: 'Flood', district: 'Colombo', severity: 'Warning', source: 'Public Hydrological Bulletin (Sample)', verificationState: 'Verified source', publishedAt: '2026-11-20T09:00:00Z', publishedDisplay: '20 Nov 2026', expiresAt: '2026-11-21T12:00:00Z', expiresDisplay: '21 Nov 2026', summary: 'Flood advisory fixture.', guidanceNotes: 'Follow local safety guidance.' },
    { id: 'DA-1002', title: 'Landslide Watch', category: 'Landslide', district: 'Galle', severity: 'Watch', source: 'Olympus Demo Source', verificationState: 'Verified source', publishedAt: '2026-11-19T09:00:00Z', publishedDisplay: '19 Nov 2026', expiresAt: '2026-11-21T12:00:00Z', expiresDisplay: '21 Nov 2026', summary: 'Landslide watch fixture.', guidanceNotes: 'Avoid unstable slopes.' },
    { id: 'DA-1003', title: 'Medical Advisory', category: 'Medical', district: 'Mannar', severity: 'Advisory', source: 'Unverified Demo Source', verificationState: 'Unverified source', publishedAt: '2026-11-18T09:00:00Z', publishedDisplay: '18 Nov 2026', expiresAt: '2026-11-21T12:00:00Z', expiresDisplay: '21 Nov 2026', summary: 'Medical advisory fixture.', guidanceNotes: 'Not for publication.' },
    { id: 'DA-1004', title: 'Expired Weather Notice', category: 'Weather', district: 'Galle', severity: 'Advisory', source: 'Olympus Demo Source', verificationState: 'Verified source', publishedAt: '2026-11-10T09:00:00Z', publishedDisplay: '10 Nov 2026', expiresAt: '2026-11-11T12:00:00Z', expiresDisplay: '11 Nov 2026', summary: 'Expired fixture.', guidanceNotes: 'Expired.' },
    { id: 'DA-1005', title: 'Cyclone Watch', category: 'Cyclone', district: 'Mullaitivu', severity: 'Warning', source: 'Olympus Demo Source', verificationState: 'Verified source', publishedAt: '2026-11-20T10:00:00Z', publishedDisplay: '20 Nov 2026', expiresAt: '2026-11-22T12:00:00Z', expiresDisplay: '22 Nov 2026', summary: 'Cyclone watch fixture.', guidanceNotes: 'Prepare emergency supplies.' },
    { id: 'DA-1006', title: 'Expired Unverified Notice', category: 'General', district: 'Jaffna', severity: 'Advisory', source: 'Unverified Demo Source', verificationState: 'Unverified source', publishedAt: '2026-11-09T09:00:00Z', publishedDisplay: '9 Nov 2026', expiresAt: '2026-11-10T12:00:00Z', expiresDisplay: '10 Nov 2026', summary: 'Expired unverified fixture.', guidanceNotes: 'Not for publication.' },
  ]);
  readonly isLiveData = signal(false);

  ngOnInit(): void {
    if (!this.http) {
      this.allAlerts.set([
        { id: 'DA-1001', title: 'Flood Advisory', category: 'Flood', district: 'Colombo', severity: 'Warning', source: 'Public Hydrological Bulletin (Sample)', verificationState: 'Verified source', publishedAt: '2026-11-20T09:00:00Z', publishedDisplay: '20 Nov 2026', expiresAt: '2026-11-21T12:00:00Z', expiresDisplay: '21 Nov 2026', summary: 'Flood advisory fixture.', guidanceNotes: 'Follow local safety guidance.' },
        { id: 'DA-1002', title: 'Landslide Watch', category: 'Landslide', district: 'Galle', severity: 'Watch', source: 'Olympus Demo Source', verificationState: 'Verified source', publishedAt: '2026-11-19T09:00:00Z', publishedDisplay: '19 Nov 2026', expiresAt: '2026-11-21T12:00:00Z', expiresDisplay: '21 Nov 2026', summary: 'Landslide watch fixture.', guidanceNotes: 'Avoid unstable slopes.' },
        { id: 'DA-1003', title: 'Medical Advisory', category: 'Medical', district: 'Mannar', severity: 'Advisory', source: 'Unverified Demo Source', verificationState: 'Unverified source', publishedAt: '2026-11-18T09:00:00Z', publishedDisplay: '18 Nov 2026', expiresAt: '2026-11-21T12:00:00Z', expiresDisplay: '21 Nov 2026', summary: 'Medical advisory fixture.', guidanceNotes: 'Not for publication.' },
        { id: 'DA-1004', title: 'Expired Weather Notice', category: 'Weather', district: 'Galle', severity: 'Advisory', source: 'Olympus Demo Source', verificationState: 'Verified source', publishedAt: '2026-11-10T09:00:00Z', publishedDisplay: '10 Nov 2026', expiresAt: '2026-11-11T12:00:00Z', expiresDisplay: '11 Nov 2026', summary: 'Expired fixture.', guidanceNotes: 'Expired.' },
        { id: 'DA-1005', title: 'Cyclone Watch', category: 'Cyclone', district: 'Mullaitivu', severity: 'Warning', source: 'Olympus Demo Source', verificationState: 'Verified source', publishedAt: '2026-11-20T10:00:00Z', publishedDisplay: '20 Nov 2026', expiresAt: '2026-11-22T12:00:00Z', expiresDisplay: '22 Nov 2026', summary: 'Cyclone watch fixture.', guidanceNotes: 'Prepare emergency supplies.' },
        { id: 'DA-1006', title: 'Expired Unverified Notice', category: 'General', district: 'Jaffna', severity: 'Advisory', source: 'Unverified Demo Source', verificationState: 'Unverified source', publishedAt: '2026-11-09T09:00:00Z', publishedDisplay: '9 Nov 2026', expiresAt: '2026-11-10T12:00:00Z', expiresDisplay: '10 Nov 2026', summary: 'Expired unverified fixture.', guidanceNotes: 'Not for publication.' },
      ]);
      return;
    }
    this.isLiveData.set(false);
    this.http.get<Array<Record<string, unknown>>>(`${API_BASE}/rescuelink/disasters`)
      .subscribe({
        next: rows => this.allAlerts.set((Array.isArray(rows) ? rows : []).map(row => {
          this.isLiveData.set(true);
          const expiresAt = row['expiresAt']?.toString() ?? '';
          return {
            id: String(row['id'] ?? ''),
            title: String(row['titleEnglish'] ?? row['title'] ?? 'Disaster update'),
            category: String(row['category'] ?? 'General'),
            district: String(row['district'] ?? 'National'),
            severity: 'Advisory',
            source: String(row['sourceAttribution'] ?? 'Source not specified'),
            verificationState: row['verificationStatus'] === 'Verified'
              ? 'Verified source'
              : 'Unverified source',
            publishedAt: String(row['publishedAt'] ?? row['createdAt'] ?? ''),
            publishedDisplay: String(row['publishedAt'] ?? row['createdAt'] ?? ''),
            expiresAt,
            expiresDisplay: expiresAt || 'No expiry',
            summary: String(row['contentEnglish'] ?? row['summary'] ?? ''),
            guidanceNotes: String(row['contentEnglish'] ?? ''),
          } satisfies DisasterAlert;
        })),
        error: () => this.isLiveData.set(false),
      });
  }

  createAlert(payload: Record<string, unknown>): void {
    if (!this.http) return;
    this.http.post<Record<string, unknown>>(`${API_BASE}/rescuelink/admin/disasters`, payload)
      .subscribe({ next: () => this.ngOnInit() });
  }

  updateAlert(id: string, payload: Record<string, unknown>): void {
    if (!this.http) return;
    this.http.put<Record<string, unknown>>(`${API_BASE}/rescuelink/admin/disasters/${id}`, payload)
      .subscribe({ next: () => this.ngOnInit() });
  }

  updateAlertStatus(id: string, verificationStatus: number, publicationStatus: number): void {
    if (!this.http) return;
    this.http.patch<Record<string, unknown>>(
      `${API_BASE}/rescuelink/admin/disasters/${id}/status`,
      { verificationStatus, publicationStatus },
    ).subscribe({ next: () => this.ngOnInit() });
  }

  // Helper to determine if an alert is currently active relative to the fixed reference time
  isAlertActive(alert: DisasterAlert): boolean {
    return new Date(alert.expiresAt).getTime() > this.referenceTime.getTime();
  }

  // Derived KPI Counts computed dynamically from fixtures
  readonly totalAlertsCount = computed(() => this.allAlerts().length);
  readonly activeAlertsCount = computed(
    () => this.allAlerts().filter((a) => this.isAlertActive(a)).length
  );
  readonly unverifiedAlertsCount = computed(
    () => this.allAlerts().filter((a) => a.verificationState === 'Unverified source').length
  );
  readonly expiredAlertsCount = computed(
    () => this.allAlerts().filter((a) => !this.isAlertActive(a)).length
  );

  // Filter signals
  readonly searchQuery = signal<string>('');
  readonly districtFilter = signal<string>('all');
  readonly statusFilter = signal<string>('all'); // 'all' | 'Active' | 'Expired'

  // Sorting signals
  readonly sortColumn = signal<'id' | 'severity' | 'publishedAt' | 'district'>('id');
  readonly sortDirection = signal<'asc' | 'desc'>('asc');

  // Filtered alerts
  readonly filteredAlerts = computed(() => {
    let list = this.allAlerts();
    const query = this.searchQuery().trim().toLowerCase();

    if (query) {
      list = list.filter(
        (a) =>
          a.id.toLowerCase().includes(query) ||
          a.title.toLowerCase().includes(query) ||
          a.category.toLowerCase().includes(query) ||
          a.district.toLowerCase().includes(query)
      );
    }

    const district = this.districtFilter();
    if (district !== 'all') {
      list = list.filter((a) => a.district === district);
    }

    const status = this.statusFilter();
    if (status === 'Active') {
      list = list.filter((a) => this.isAlertActive(a));
    } else if (status === 'Expired') {
      list = list.filter((a) => !this.isAlertActive(a));
    }

    return list;
  });

  // Sorted alerts
  readonly sortedAlerts = computed(() => {
    const list = [...this.filteredAlerts()];
    const col = this.sortColumn();
    const dir = this.sortDirection();

    const severityWeights: Record<string, number> = {
      Warning: 3,
      Advisory: 2,
      Watch: 1,
    };

    return list.sort((a, b) => {
      if (col === 'severity') {
        const weightA = severityWeights[a.severity] || 0;
        const weightB = severityWeights[b.severity] || 0;
        return dir === 'asc' ? weightB - weightA : weightA - weightB;
      }
      if (col === 'id') {
        const numA = parseInt(a.id.replace(/\D/g, ''), 10) || 0;
        const numB = parseInt(b.id.replace(/\D/g, ''), 10) || 0;
        return dir === 'asc' ? numA - numB : numB - numA;
      }
      if (col === 'publishedAt') {
        const dateA = new Date(a.publishedAt).getTime();
        const dateB = new Date(b.publishedAt).getTime();
        return dir === 'asc' ? dateA - dateB : dateB - dateA;
      }
      const valA = a[col] || '';
      const valB = b[col] || '';
      const cmp = valA.localeCompare(valB, undefined, { sensitivity: 'base' });
      return dir === 'asc' ? cmp : -cmp;
    });
  });

  readonly hasActiveFilters = computed(() => {
    return (
      this.searchQuery().trim() !== '' ||
      this.districtFilter() !== 'all' ||
      this.statusFilter() !== 'all'
    );
  });

  // Master-Detail view state: true = full-page detail view, false = list view
  readonly isDetailView = signal<boolean>(false);
  // Alias for backward compatibility with existing tests
  readonly isDetailDialogOpen = computed(() => this.isDetailView());

  readonly selectedAlertId = signal<string>('');

  private lastTriggerElement: HTMLElement | null = null;
  private savedScrollPosition = 0;

  readonly selectedAlert = computed(() => {
    const list = this.sortedAlerts();
    const id = this.selectedAlertId();
    const found = list.find((a) => a.id === id);
    if (found) {
      return found;
    }
    return list.length > 0 ? list[0] : null;
  });

  // Neighboring record navigation helpers respecting current sorted results
  readonly currentRecordIndex = computed(() => {
    const list = this.sortedAlerts();
    const current = this.selectedAlert();
    if (!current) return -1;
    return list.findIndex((a) => a.id === current.id);
  });

  readonly canNavigatePrevious = computed(() => this.currentRecordIndex() > 0);
  readonly canNavigateNext = computed(() => {
    const idx = this.currentRecordIndex();
    return idx >= 0 && idx < this.sortedAlerts().length - 1;
  });

  toggleSort(column: 'id' | 'severity' | 'publishedAt' | 'district'): void {
    if (this.sortColumn() === column) {
      this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortColumn.set(column);
      this.sortDirection.set('asc');
    }
  }

  // Open full-page detail view for selected alert
  openDetails(id: string, triggerElement?: HTMLElement): void {
    this.selectedAlertId.set(id);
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

  // Keep selectAlert backwards-compatible with row click and existing tests
  selectAlert(id: string): void {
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

  // Navigate to previous record in current sorted results
  selectPrevious(): void {
    const idx = this.currentRecordIndex();
    const list = this.sortedAlerts();
    if (idx > 0) {
      this.selectedAlertId.set(list[idx - 1].id);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    }
  }

  // Navigate to next record in current sorted results
  selectNext(): void {
    const idx = this.currentRecordIndex();
    const list = this.sortedAlerts();
    if (idx >= 0 && idx < list.length - 1) {
      this.selectedAlertId.set(list[idx + 1].id);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    }
  }

  onSearch(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.searchQuery.set(target.value);
  }

  onDistrictFilter(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.districtFilter.set(target.value);
  }

  onStatusFilter(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.statusFilter.set(target.value);
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.districtFilter.set('all');
    this.statusFilter.set('all');
  }
}
