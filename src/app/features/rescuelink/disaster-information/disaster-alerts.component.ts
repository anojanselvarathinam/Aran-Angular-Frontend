import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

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
export class DisasterAlertsComponent {
  readonly referenceTime = DEMO_REFERENCE_TIME;

  // Master synthetic alert fixtures
  readonly allAlerts = signal<DisasterAlert[]>([
    {
      id: 'DA-1001',
      title: 'Flood Warning – Kelani River Lower Basin',
      category: 'Flood',
      district: 'Colombo',
      severity: 'Warning',
      source: 'Public Hydrological Bulletin (Sample)',
      verificationState: 'Verified source',
      publishedAt: '2026-11-20T08:30:00Z',
      publishedDisplay: 'Today, 08:30 AM',
      expiresAt: '2026-11-20T18:00:00Z',
      expiresDisplay: 'Today, 06:00 PM',
      summary: 'Elevated water level observed in low-lying riverside compounds. Surface runoff draining slowly.',
      guidanceNotes:
        'Residents in flood-prone riverbank areas advised to monitor water markers and keep essential items elevated. (Simulated guidance · Demo only)',
    },
    {
      id: 'DA-1002',
      title: 'Heavy Rain Advisory – Southern Coastal Belt',
      category: 'Heavy Rain',
      district: 'Galle',
      severity: 'Advisory',
      source: 'Regional Weather Aggregator (Sample)',
      verificationState: 'Verified source',
      publishedAt: '2026-11-20T09:15:00Z',
      publishedDisplay: 'Today, 09:15 AM',
      expiresAt: '2026-11-21T09:00:00Z',
      expiresDisplay: 'Tomorrow, 09:00 AM',
      summary: 'Intermittent thundershowers forecast across coastal stretches with localized waterlogging on minor access roads.',
      guidanceNotes:
        'Exercise normal precautions during road travel. Avoid parking under large trees. (Simulated advisory · Demo only)',
    },
    {
      id: 'DA-1003',
      title: 'Unverified Slope Soil Movement – Peradeniya Sector',
      category: 'Landslide',
      district: 'Kandy',
      severity: 'Watch',
      source: 'Community Observer Submission (Demo)',
      verificationState: 'Unverified source',
      publishedAt: '2026-11-20T10:00:00Z',
      publishedDisplay: 'Today, 10:00 AM',
      expiresAt: '2026-11-20T16:00:00Z',
      expiresDisplay: 'Today, 04:00 PM',
      summary: 'Preliminary crowd report of minor soil slippage on road cutting. Pending multi-source ground verification.',
      guidanceNotes:
        'Draft record under review. Marked not for publication until multi-source verification completes. (Simulated · Demo only)',
    },
    {
      id: 'DA-1004',
      title: 'High Wind & Gust Advisory – Southern Inland',
      category: 'Strong Wind',
      district: 'Matara',
      severity: 'Advisory',
      source: 'Public Meteorological Bulletin (Sample)',
      verificationState: 'Verified source',
      publishedAt: '2026-11-19T14:00:00Z',
      publishedDisplay: 'Yesterday, 02:00 PM',
      expiresAt: '2026-11-20T08:00:00Z',
      expiresDisplay: 'Today, 08:00 AM',
      summary: 'Validity period elapsed. Gusty wind conditions have subsided to standard seasonal levels.',
      guidanceNotes:
        'Historical advisory archived. Expiry confirmed by time lapse. (Simulated record · Demo only)',
    },
    {
      id: 'DA-1005',
      title: 'River Basin Drainage Precaution – Kalu Ganga Reach',
      category: 'Flood',
      district: 'Ratnapura',
      severity: 'Warning',
      source: 'River Basin Sensor Aggregate (Sample)',
      verificationState: 'Verified source',
      publishedAt: '2026-11-20T07:00:00Z',
      publishedDisplay: 'Today, 07:00 AM',
      expiresAt: '2026-11-20T20:00:00Z',
      expiresDisplay: 'Today, 08:00 PM',
      summary: 'Upper catchment inflow causing moderate rise in mid-stream levels. Flood retention marsh functioning normally.',
      guidanceNotes:
        'Lowland agricultural zones near riverbanks may experience slow drainage backflow. (Simulated guidance · Demo only)',
    },
    {
      id: 'DA-1006',
      title: 'Uncorroborated Coastal Surge Claim – Kalutara Coast',
      category: 'Coastal Surge',
      district: 'Kalutara',
      severity: 'Watch',
      source: 'Uncorroborated Social Submission (Demo)',
      verificationState: 'Unverified source',
      publishedAt: '2026-11-19T18:00:00Z',
      publishedDisplay: 'Yesterday, 06:00 PM',
      expiresAt: '2026-11-19T23:59:00Z',
      expiresDisplay: 'Yesterday, 11:59 PM',
      summary: 'Unverified social media claim of unusual tidal action. Inspection of tide gauge showed normal sea levels.',
      guidanceNotes:
        'Archived discarded draft. Unverified submission past validity window. (Simulated · Demo only)',
    },
  ]);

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

  readonly selectedAlertId = signal<string>('DA-1001');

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
