import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  DateFormat,
  NotificationPreferences,
  ThemeMode,
  ThemeSettingsService,
  TimeFormat,
} from '../../../core/services/theme-settings.service';
import { ToastService } from '../../../core/services/toast.service';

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
  private readonly toastService = inject(ToastService);

  readonly activeTab = signal<SettingsTab>('audit-logs');
  readonly isDetailView = signal<boolean>(false);
  private lastTriggerElement: HTMLElement | null = null;

  // Privacy Dialog & Success State
  readonly showClearConfirmModal = signal<boolean>(false);
  readonly clearSuccessMessage = signal<boolean>(false);

  // Draft Notification Preferences (persisted only on Save Changes)
  readonly draftNotificationPrefs = signal<NotificationPreferences>({
    ...this.themeService.notificationPrefs(),
  });

  readonly hasUnsavedNotificationChanges = computed(() => {
    const draft = this.draftNotificationPrefs();
    const saved = this.themeService.notificationPrefs();
    return (Object.keys(saved) as (keyof NotificationPreferences)[]).some(
      (key) => draft[key] !== saved[key],
    );
  });

  readonly allAuditEvents = signal<AuditEventRecord[]>([]);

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
  readonly selectedEventId = signal<string>('');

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

  readonly currentRecordIndex = computed(() => {
    const selected = this.selectedEvent();
    if (!selected) return -1;
    return this.sortedAuditEvents().findIndex((e) => e.id === selected.id);
  });

  readonly canNavigatePrevious = computed(() => this.currentRecordIndex() > 0);
  readonly canNavigateNext = computed(() => {
    const idx = this.currentRecordIndex();
    return idx >= 0 && idx < this.sortedAuditEvents().length - 1;
  });

  // UI Actions
  setTab(tab: SettingsTab): void {
    this.isDetailView.set(false);
    this.activeTab.set(tab);
  }

  selectTheme(mode: ThemeMode): void {
    this.themeService.setTheme(mode);
    const label = mode === 'system' ? 'System' : mode === 'dark' ? 'Dark' : 'Light';
    this.toastService.success(`Theme set to ${label} mode.`, 'Appearance updated');
  }

  toggleReducedMotion(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.themeService.setReducedMotion(target.checked);
    this.toastService.info(
      `Reduced motion ${target.checked ? 'enabled' : 'disabled'}.`,
      'Accessibility updated',
    );
  }

  selectTimeFormat(format: TimeFormat): void {
    this.themeService.setTimeFormat(format);
    this.toastService.success(
      `Time format set to ${format === '12h' ? '12-hour' : '24-hour'}.`,
      'Display updated',
    );
  }

  selectDateFormat(format: DateFormat): void {
    this.themeService.setDateFormat(format);
    this.toastService.success(
      `Date format set to ${format === 'iso' ? 'ISO (YYYY-MM-DD)' : 'Standard'}.`,
      'Display updated',
    );
  }

  togglePrivacyMode(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.themeService.setPrivacyMode(target.checked);
    this.toastService.info(
      `Privacy mode ${target.checked ? 'enabled' : 'disabled'}.`,
      'Privacy updated',
    );
  }

  resetAppearance(): void {
    this.themeService.resetAppearance();
    this.toastService.info('Appearance preferences reset to system defaults.', 'Appearance reset');
  }

  openClearConfirmModal(): void {
    this.showClearConfirmModal.set(true);
  }

  closeClearConfirmModal(): void {
    this.showClearConfirmModal.set(false);
  }

  confirmClearPreferences(): void {
    this.themeService.clearAllSavedPreferences();
    this.draftNotificationPrefs.set({ ...this.themeService.notificationPrefs() });
    this.showClearConfirmModal.set(false);
    this.clearSuccessMessage.set(true);
    this.toastService.success(
      'All local preferences have been cleared and reset to defaults.',
      'Preferences cleared',
    );
    setTimeout(() => {
      this.clearSuccessMessage.set(false);
    }, 4000);
  }

  toggleDraftNotificationPref(key: keyof NotificationPreferences): void {
    this.draftNotificationPrefs.update((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }

  saveNotificationPreferences(): void {
    const saved = this.themeService.saveNotificationPrefs(this.draftNotificationPrefs());
    if (saved) {
      this.toastService.success(
        'Local notification preview preferences saved.',
        'Preferences saved',
      );
    } else {
      this.toastService.error(
        'Unable to persist notification preferences to browser storage.',
        'Save failed',
      );
    }
  }

  cancelNotificationPreferences(): void {
    this.draftNotificationPrefs.set({ ...this.themeService.notificationPrefs() });
    this.toastService.info(
      'Unsaved notification preference changes discarded.',
      'Changes cancelled',
    );
  }

  selectEvent(id: string): void {
    this.selectedEventId.set(id);
  }

  openDetails(id: string, triggerEl?: EventTarget | null): void {
    this.selectedEventId.set(id);
    this.isDetailView.set(true);
    this.lastTriggerElement = triggerEl instanceof HTMLElement ? triggerEl : null;

    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (typeof document !== 'undefined') {
      setTimeout(() => {
        const heading = document.getElementById('audit-details-heading');
        heading?.focus();
      }, 0);
    }
  }

  backToList(): void {
    this.isDetailView.set(false);
    if (typeof document !== 'undefined' && this.lastTriggerElement) {
      const target = this.lastTriggerElement;
      setTimeout(() => target.focus(), 0);
    }
  }

  selectPrevious(): void {
    const idx = this.currentRecordIndex();
    const list = this.sortedAuditEvents();
    if (idx > 0) {
      this.selectedEventId.set(list[idx - 1].id);
    }
  }

  selectNext(): void {
    const idx = this.currentRecordIndex();
    const list = this.sortedAuditEvents();
    if (idx >= 0 && idx < list.length - 1) {
      this.selectedEventId.set(list[idx + 1].id);
    }
  }

  getAuditReportFilename(record: AuditEventRecord): string {
    return `${record.id}-Audit-Report.html`;
  }

  buildAuditReportHtml(record: AuditEventRecord): string {
    const escapeHtml = (value: string | null | undefined): string =>
      (value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(record.id)}-Audit-Report</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 32px; color: #0f172a; line-height: 1.5; }
    .header { border-bottom: 2px solid #cbd5e1; padding-bottom: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .eyebrow { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #475569; margin: 0; }
    h1 { font-size: 22px; margin: 4px 0; }
    .notice { font-size: 13px; color: #475569; margin: 0; }
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 20px; background: #f8fafc; }
    .label { font-size: 12px; font-weight: 600; color: #64748b; display: block; }
    .value { font-size: 14px; font-weight: 600; color: #0f172a; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; margin-bottom: 12px; }
    .card h2 { font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; color: #475569; margin: 0 0 6px; }
    .card p { font-size: 14px; margin: 0; }
  </style>
</head>
<body>
  <header class="header">
    <div>
      <p class="eyebrow">ARAN Admin Console</p>
      <h1>Individual Audit Record Report</h1>
      <p class="notice">Simulated, read-only demonstration record. No live backend or system-wide audit state is represented.</p>
    </div>
    <div style="text-align:right">
      <div class="value mono">${escapeHtml(record.id)}</div>
      <div class="notice">${escapeHtml(this.getAuditReportFilename(record))}</div>
    </div>
  </header>
  <section class="grid">
    <div><span class="label">Event ID</span><span class="value mono">${escapeHtml(record.id)}</span></div>
    <div><span class="label">Timestamp</span><span class="value mono">${escapeHtml(this.formatTimestamp(record.timestamp))}</span></div>
    <div><span class="label">Actor ID &amp; Role</span><span class="value">${escapeHtml(record.actorId)} (${escapeHtml(record.actorRole)})</span></div>
    <div><span class="label">Workflow Domain</span><span class="value">${escapeHtml(record.domain)}</span></div>
    <div><span class="label">Affected Module</span><span class="value">${escapeHtml(record.affectedModule)}</span></div>
    <div><span class="label">Result &amp; Severity</span><span class="value">${escapeHtml(record.result)} · ${escapeHtml(record.severity)}</span></div>
  </section>
  <section class="card"><h2>Action Summary</h2><p>${escapeHtml(record.action)}</p></section>
  <section class="card"><h2>Simulated Previous State</h2><p class="mono">${escapeHtml(record.previousState ?? 'None')}</p></section>
  <section class="card"><h2>Simulated New State</h2><p class="mono">${escapeHtml(record.newState ?? 'None')}</p></section>
  <section class="card"><h2>Audit Notes</h2><p>${escapeHtml(record.notes)}</p></section>
</body>
</html>`;
  }

  downloadIndividualAuditReport(): void {
    const record = this.selectedEvent();
    if (!record) {
      this.toastService.warning('No audit record is currently selected.', 'Report unavailable');
      return;
    }

    const html = this.buildAuditReportHtml(record);
    const filename = this.getAuditReportFilename(record);

    if (typeof document !== 'undefined' && typeof Blob !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', filename);
      link.style.display = 'none';
      document.body.appendChild(link);
      try {
        link.click();
      } finally {
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }
    }

    this.toastService.success(
      `Downloaded individual audit report ${filename}.`,
      'Report downloaded',
    );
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
