import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  DateFormat,
  ThemeMode,
  ThemeSettingsService,
  TimeFormat,
} from '../../../core/services/theme-settings.service';

export type SettingsTab =
  | 'appearance'
  | 'notifications'
  | 'accessibility'
  | 'privacy'
  | 'security'
  | 'audit-logs';

export type AuditDomain = 'NearFix' | 'RescueLink LK' | 'Administration';
export type AuditSeverity = 'Info' | 'Warning' | 'Critical';
export type AuditResult = 'Success' | 'Under Review' | 'Rejected / Flagged';
export type ActionCategory =
  | 'Dispute & Complaints'
  | 'Verification & Onboarding'
  | 'Emergency Triage'
  | 'Relief Coordination'
  | 'System & Governance';
export type AuditDateRange = 'all' | 'today' | 'yesterday' | 'last-7-days';

export interface AuditEventRecord {
  id: string; // e.g. 'AUD-1041'
  timestamp: string; // ISO string format
  actorId: string; // e.g. 'SYS-AUTO', 'ADM-02'
  actorRole: string; // e.g. 'Automated Gateway', 'Senior Dispute Officer'
  domain: AuditDomain;
  actionCategory: ActionCategory;
  action: string;
  affectedModule: string;
  result: AuditResult;
  severity: AuditSeverity;
  previousState: string | null;
  newState: string | null;
  notes: string;
}

@Component({
  selector: 'app-settings-audit-logs',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './settings-audit-logs.component.html',
  styleUrl: './settings-audit-logs.component.css',
})
export class SettingsAuditLogsComponent {
  readonly themeService = inject(ThemeSettingsService);

  readonly activeTab = signal<SettingsTab>('appearance');

  // Privacy Dialog & Success State
  readonly showClearConfirmModal = signal<boolean>(false);
  readonly clearSuccessMessage = signal<boolean>(false);

  // Audit Logs Synthetic Records
  readonly allAuditEvents = signal<AuditEventRecord[]>([
    {
      id: 'AUD-1041',
      timestamp: '2026-11-21T10:30:00Z',
      actorId: 'SYS-AUTO',
      actorRole: 'Automated Audit Engine',
      domain: 'NearFix',
      actionCategory: 'Dispute & Complaints',
      action: 'Workmanship complaint CMP-1041 logged for booking NF-7210',
      affectedModule: 'Commercial Complaints & Dispute Pipeline',
      result: 'Under Review',
      severity: 'Warning',
      previousState: 'Booking NF-7210: Status Completed, Payment Paid',
      newState: 'Complaint CMP-1041 Created, Provider Payout Held Pending Inspection',
      notes: 'Customer reported pipe leakage. Provider payout placed on administrative hold.',
    },
    {
      id: 'AUD-1042',
      timestamp: '2026-11-21T09:15:00Z',
      actorId: 'ADM-04',
      actorRole: 'Senior Verification Officer',
      domain: 'NearFix',
      actionCategory: 'Verification & Onboarding',
      action: 'Provider SP-2031 plumbing credentials reviewed and approved',
      affectedModule: 'Service Provider Onboarding & Compliance',
      result: 'Success',
      severity: 'Info',
      previousState: 'Account ACC-1022: Role Pending Review',
      newState: 'Account ACC-1022: Role Verified Provider Badge Issued',
      notes: 'Trade license and national certification cross-checked against municipal records.',
    },
    {
      id: 'AUD-1043',
      timestamp: '2026-11-21T08:45:00Z',
      actorId: 'SYS-AUTO',
      actorRole: 'Humanitarian Emergency Ingestion Gateway',
      domain: 'RescueLink LK',
      actionCategory: 'Emergency Triage',
      action: 'Emergency report SOS-301 flash flood evacuation acknowledged by server',
      affectedModule: 'SOS Management & Field Triage',
      result: 'Success',
      severity: 'Critical',
      previousState: 'Client Device: Local Offline Form Saved (Not sent)',
      newState: 'Server Acknowledged: Queued for Human Operator Triage Review',
      notes: 'Server receipt recorded. Strict safeguard: Receipt is distinct from rescue dispatch. Offline drafts display "Not sent" until server acknowledgment.',
    },
    {
      id: 'AUD-1044',
      timestamp: '2026-11-20T16:20:00Z',
      actorId: 'ADM-07',
      actorRole: 'Disaster Relief Coordinator',
      domain: 'RescueLink LK',
      actionCategory: 'Emergency Triage',
      action: 'Disaster warning ALT-101 Kelani River rising water published',
      affectedModule: 'Public Alerts & Disaster Information',
      result: 'Success',
      severity: 'Warning',
      previousState: 'Community Observation Report (Unverified)',
      newState: 'Official Agency-Verified Flood Bulletin',
      notes: 'Cross-verified with Irrigation Department gauge telemetry data.',
    },
    {
      id: 'AUD-1045',
      timestamp: '2026-11-20T14:10:00Z',
      actorId: 'ADM-02',
      actorRole: 'Dispute & Resolution Specialist',
      domain: 'NearFix',
      actionCategory: 'Dispute & Complaints',
      action: 'Warranty dispute fee waiver and commission adjustment recorded',
      affectedModule: 'Commercial Commission Accounting',
      result: 'Success',
      severity: 'Info',
      previousState: 'Commission Due: LKR 800 (Booking NF-7213)',
      newState: 'Commission Reversed: LKR 0 (Customer signed off on revisit)',
      notes: 'Complaint CMP-1045 settled via complimentary re-service.',
    },
    {
      id: 'AUD-1046',
      timestamp: '2026-11-20T11:00:00Z',
      actorId: 'ADM-01',
      actorRole: 'Lead Administrator',
      domain: 'Administration',
      actionCategory: 'System & Governance',
      action: 'Administration appearance preferences updated',
      affectedModule: 'Enterprise Theme & Governance Config',
      result: 'Success',
      severity: 'Info',
      previousState: 'Appearance: System Theme, Standard Format',
      newState: 'Appearance: Dark Mode Enabled',
      notes: 'Browser-local preference adjusted. No backend or system-wide audit state modified.',
    },
    {
      id: 'AUD-1047',
      timestamp: '2026-11-19T13:40:00Z',
      actorId: 'ADM-08',
      actorRole: 'Relief Logistics Coordinator',
      domain: 'RescueLink LK',
      actionCategory: 'Relief Coordination',
      action: 'Proposed relief supply batch DON-201 intake confirmed',
      affectedModule: 'Donation Warehouse & Intake Protocol',
      result: 'Success',
      severity: 'Info',
      previousState: 'Pledged: 1,450 Dry Ration Packs (Pending Intake)',
      newState: 'Confirmed: 1,450 Dry Ration Packs (Ready for Volunteer Dispatch)',
      notes: 'Warehouse seal verified. Non-commercial humanitarian record.',
    },
    {
      id: 'AUD-1048',
      timestamp: '2026-11-18T15:30:00Z',
      actorId: 'SYS-AUTO',
      actorRole: 'Automated Quote Integrity Inspector',
      domain: 'NearFix',
      actionCategory: 'Dispute & Complaints',
      action: 'Billing discrepancy flagged on booking NF-7211 quote lines',
      affectedModule: 'NearFix Quotations & Payment Review',
      result: 'Rejected / Flagged',
      severity: 'Critical',
      previousState: 'Approved Estimate: LKR 50,000 (No extra parts agreed)',
      newState: 'Disputed Invoice: LKR 62,000 (Payment Held Pending Human Review)',
      notes: 'Excess unauthorized parts fee flagged; dispute CMP-1042 automatically triggered.',
    },
    {
      id: 'AUD-1049',
      timestamp: '2026-11-21T07:15:00Z',
      actorId: 'SYS-AUTO',
      actorRole: 'Automated AI Triage Assistant',
      domain: 'RescueLink LK',
      actionCategory: 'Emergency Triage',
      action: 'Automated anomaly tag attached to SOS-302 report; routed to human operator for review',
      affectedModule: 'Emergency Triage & Queue Validation',
      result: 'Under Review',
      severity: 'Warning',
      previousState: 'Server Acknowledged: Standard Triage Queue',
      newState: 'Flagged for Priority Human Review (AI assistance only; no automated rejection)',
      notes: 'Safeguard enforced: AI-generated anomaly tags flag records to assist human operators but never automatically reject emergency SOS requests. Offline SOS remains "Not sent" until server acknowledgment.',
    },
  ]);

  // Audit Filters & Sorting
  readonly searchQuery = signal<string>('');
  readonly domainFilter = signal<string>('all');
  readonly severityFilter = signal<string>('all');
  readonly resultFilter = signal<string>('all');
  readonly dateRangeFilter = signal<AuditDateRange>('all');
  readonly actionCategoryFilter = signal<string>('all');
  readonly sortColumn = signal<'id' | 'timestamp' | 'actorId' | 'domain' | 'severity' | 'result'>('timestamp');
  readonly sortDirection = signal<'asc' | 'desc'>('desc');

  // Pagination for Enterprise Audit Log
  readonly pageSize = signal<number>(10);
  readonly currentPage = signal<number>(1);

  // Selected Audit Event for Details Flyout
  readonly selectedEventId = signal<string>('AUD-1041');

  // Derived KPI Counts
  readonly totalEventsCount = computed(() => this.allAuditEvents().length);
  readonly administrativeCount = computed(
    () => this.allAuditEvents().filter((e) => e.domain === 'Administration').length
  );
  readonly securityCount = computed(
    () => this.allAuditEvents().filter((e) => e.severity === 'Critical').length
  );
  readonly reviewRequiredCount = computed(
    () => this.allAuditEvents().filter((e) => e.result === 'Under Review' || e.result === 'Rejected / Flagged').length
  );

  // Filtered Audit Records
  readonly filteredAuditEvents = computed(() => {
    let list = this.allAuditEvents();
    const query = this.searchQuery().trim().toLowerCase();

    if (query) {
      list = list.filter(
        (e) =>
          e.id.toLowerCase().includes(query) ||
          e.actorId.toLowerCase().includes(query) ||
          e.action.toLowerCase().includes(query)
      );
    }

    const domain = this.domainFilter();
    if (domain !== 'all') {
      list = list.filter((e) => e.domain === domain);
    }

    const severity = this.severityFilter();
    if (severity !== 'all') {
      list = list.filter((e) => e.severity === severity);
    }

    const result = this.resultFilter();
    if (result !== 'all') {
      list = list.filter((e) => e.result === result);
    }

    const dateRange = this.dateRangeFilter();
    if (dateRange !== 'all') {
      list = list.filter((e) => {
        const dateStr = e.timestamp.slice(0, 10);
        if (dateRange === 'today') return dateStr === '2026-11-21';
        if (dateRange === 'yesterday') return dateStr === '2026-11-20';
        if (dateRange === 'last-7-days') return dateStr >= '2026-11-15' && dateStr <= '2026-11-21';
        return true;
      });
    }

    const category = this.actionCategoryFilter();
    if (category !== 'all') {
      list = list.filter((e) => e.actionCategory === category);
    }

    return list;
  });

  // Sorted Audit Events
  readonly sortedAuditEvents = computed(() => {
    const list = [...this.filteredAuditEvents()];
    const col = this.sortColumn();
    const dir = this.sortDirection();

    return list.sort((a, b) => {
      if (col === 'id') {
        const numA = parseInt(a.id.replace(/\D/g, ''), 10) || 0;
        const numB = parseInt(b.id.replace(/\D/g, ''), 10) || 0;
        return dir === 'asc' ? numA - numB : numB - numA;
      }
      if (col === 'timestamp') {
        const timeA = new Date(a.timestamp).getTime();
        const timeB = new Date(b.timestamp).getTime();
        return dir === 'asc' ? timeA - timeB : timeB - timeA;
      }
      const valA = a[col] || '';
      const valB = b[col] || '';
      const cmp = valA.localeCompare(valB, undefined, { sensitivity: 'base' });
      return dir === 'asc' ? cmp : -cmp;
    });
  });

  // Pagination Computations
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.sortedAuditEvents().length / this.pageSize())));

  readonly paginatedAuditEvents = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.sortedAuditEvents().slice(start, start + this.pageSize());
  });

  readonly visibleRangeStart = computed(() => (this.sortedAuditEvents().length === 0 ? 0 : (this.currentPage() - 1) * this.pageSize() + 1));
  readonly visibleRangeEnd = computed(() => Math.min(this.currentPage() * this.pageSize(), this.sortedAuditEvents().length));

  readonly selectedEvent = computed(() => {
    const list = this.sortedAuditEvents();
    const id = this.selectedEventId();
    const found = list.find((e) => e.id === id);
    if (found) return found;
    return list.length > 0 ? list[0] : null;
  });

  // UI Actions
  setTab(tab: SettingsTab): void {
    this.activeTab.set(tab);
  }

  selectTheme(mode: ThemeMode): void {
    this.themeService.setTheme(mode);
  }

  toggleReducedMotion(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.themeService.setReducedMotion(target.checked);
  }

  selectTimeFormat(format: TimeFormat): void {
    this.themeService.setTimeFormat(format);
  }

  selectDateFormat(format: DateFormat): void {
    this.themeService.setDateFormat(format);
  }

  togglePrivacyMode(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.themeService.setPrivacyMode(target.checked);
  }

  resetAppearance(): void {
    this.themeService.resetAppearance();
  }

  openClearConfirmModal(): void {
    this.showClearConfirmModal.set(true);
  }

  closeClearConfirmModal(): void {
    this.showClearConfirmModal.set(false);
  }

  confirmClearPreferences(): void {
    this.themeService.clearAllSavedPreferences();
    this.showClearConfirmModal.set(false);
    this.clearSuccessMessage.set(true);
    setTimeout(() => {
      this.clearSuccessMessage.set(false);
    }, 4000);
  }

  selectEvent(id: string): void {
    this.selectedEventId.set(id);
  }

  toggleSort(column: 'id' | 'timestamp' | 'actorId' | 'domain' | 'severity' | 'result'): void {
    if (this.sortColumn() === column) {
      this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortColumn.set(column);
      this.sortDirection.set('desc');
    }
    this.currentPage.set(1);
  }

  setPage(page: number): void {
    if (page >= 1 && page <= this.totalPages()) {
      this.currentPage.set(page);
    }
  }

  nextPage(): void {
    if (this.currentPage() < this.totalPages()) {
      this.currentPage.set(this.currentPage() + 1);
    }
  }

  prevPage(): void {
    if (this.currentPage() > 1) {
      this.currentPage.set(this.currentPage() - 1);
    }
  }

  onPageSizeChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    const newSize = parseInt(target.value, 10) || 10;
    this.pageSize.set(newSize);
    this.currentPage.set(1);
  }

  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.searchQuery.set(target.value);
    this.currentPage.set(1);
  }

  onDomainFilterChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.domainFilter.set(target.value);
    this.currentPage.set(1);
  }

  onSeverityFilterChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.severityFilter.set(target.value);
    this.currentPage.set(1);
  }

  onResultFilterChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.resultFilter.set(target.value);
    this.currentPage.set(1);
  }

  onDateRangeFilterChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.dateRangeFilter.set(target.value as AuditDateRange);
    this.currentPage.set(1);
  }

  onActionCategoryFilterChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.actionCategoryFilter.set(target.value);
    this.currentPage.set(1);
  }

  clearAuditFilters(): void {
    this.searchQuery.set('');
    this.domainFilter.set('all');
    this.severityFilter.set('all');
    this.resultFilter.set('all');
    this.dateRangeFilter.set('all');
    this.actionCategoryFilter.set('all');
    this.currentPage.set(1);
  }

  formatTimestamp(iso: string): string {
    return this.themeService.formatDateTime(iso);
  }
}
