import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  DateFormat,
  NotificationPreferences,
  ThemeMode,
  ThemeSettingsService,
  TimeFormat,
} from '../../../core/services/theme-settings.service';
import { ToastService } from '../../../core/services/toast.service';
import { AdminLoadState, describeAdminHttpError } from '../../../core/services/admin-http-error';
import {
  AUDIT_ACTIONS,
  AuditAction,
  AuditChanges,
  AuditLogApi,
  AuditLogEntry,
  AuditLogFilter,
  AuditModule,
} from './audit-log-api.service';

export type SettingsTab =
  | 'appearance'
  | 'notifications'
  | 'accessibility'
  | 'privacy'
  | 'security'
  | 'audit-logs';

export type AuditDomain = 'NearFix' | 'RescueLink LK' | 'Administration';
export type AuditDateRange = 'all' | 'today' | 'yesterday' | 'last-7-days';

/** Values the backend does not record. */
export const NOT_RECORDED = 'Not recorded';

/** One server audit entry, shaped for the existing table and detail view. */
export interface AuditEventRecord {
  /** Full server audit ID, used only for requests. */
  auditId: string;
  /** Short reference shown on screen. */
  id: string;
  timestamp: string;
  actorId: string;
  actorRole: string;
  domain: AuditDomain;
  action: string;
  affectedModule: string;
  result: string;
  severity: string;
  previousState: string | null;
  newState: string | null;
  notes: string;
}

const DOMAIN_BY_MODULE: Record<AuditModule, AuditDomain> = {
  Shared: 'Administration',
  NearFix: 'NearFix',
  RescueLink: 'RescueLink LK',
};
const MODULE_BY_DOMAIN: Record<AuditDomain, AuditModule> = {
  Administration: 'Shared',
  NearFix: 'NearFix',
  'RescueLink LK': 'RescueLink',
};

const SRI_LANKA_OFFSET_MS = 330 * 60_000;
const DAY_MS = 86_400_000;

/** Splits PascalCase server names into words: StatusChanged → Status changed. */
export function humanize(value: string): string {
  const words = value.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Inclusive Sri Lanka calendar-day bounds for the date filter, as ISO instants. */
export function auditDateBounds(range: AuditDateRange, nowMs: number): { from: string; to: string } | null {
  if (range === 'all') return null;
  const localMidnight = Math.floor((nowMs + SRI_LANKA_OFFSET_MS) / DAY_MS) * DAY_MS - SRI_LANKA_OFFSET_MS;
  const startDays = range === 'today' ? 0 : range === 'yesterday' ? 1 : 6;
  const endDays = range === 'yesterday' ? 0 : 1;
  return {
    from: new Date(localMidnight - startDays * DAY_MS).toISOString(),
    to: new Date(localMidnight + endDays * DAY_MS - 1).toISOString(),
  };
}

function describeChanges(changes: AuditChanges | null): string | null {
  if (!changes) return null;
  const shown = changes.fields.map((c) => `${c.field}: ${c.value}`);
  if (changes.withheld > 0) shown.push(`${changes.withheld} field(s) withheld`);
  return shown.length > 0 ? shown.join(' · ') : null;
}

export function toAuditRecord(entry: AuditLogEntry): AuditEventRecord {
  const entity = humanize(entry.entityType);
  return {
    auditId: entry.auditId,
    id: entry.auditId.slice(0, 8).toUpperCase(),
    timestamp: entry.createdAt,
    actorId: entry.actorRef ? `User ${entry.actorRef}` : 'System',
    actorRole: NOT_RECORDED,
    domain: DOMAIN_BY_MODULE[entry.module],
    action: `${humanize(entry.action)} · ${entity}`,
    affectedModule: entry.entityRef ? `${entity} ${entry.entityRef}` : entity,
    result: NOT_RECORDED,
    severity: NOT_RECORDED,
    previousState: describeChanges(entry.oldValues),
    newState: describeChanges(entry.newValues),
    notes: 'Only server-approved operational fields are shown. Identifiers are shortened, and personal details are not recorded in audit changes.',
  };
}

@Component({
  selector: 'app-settings-audit-logs',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './settings-audit-logs.component.html',
  styleUrl: './settings-audit-logs.component.css',
})
export class SettingsAuditLogsComponent implements OnInit {
  readonly themeService = inject(ThemeSettingsService);
  private readonly toastService = inject(ToastService);
  private readonly auditApi = inject(AuditLogApi);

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

  readonly auditActions = AUDIT_ACTIONS;
  readonly humanize = humanize;
  readonly notRecorded = NOT_RECORDED;

  // Current server page of audit records (newest first)
  readonly auditState = signal<AdminLoadState>('loading');
  readonly auditError = signal<string | null>(null);
  readonly allAuditEvents = signal<AuditEventRecord[]>([]);
  readonly totalRecords = signal<number>(0);
  private listGeneration = 0;

  // Unfiltered KPI counts from the server's totalCount; null when unavailable
  readonly kpiState = signal<AdminLoadState>('loading');
  readonly totalEventsCount = signal<number | null>(null);
  readonly administrativeCount = signal<number | null>(null);

  // Detail record loaded by ID
  readonly detailState = signal<AdminLoadState | null>(null);
  readonly detailError = signal<string | null>(null);
  private readonly detailRecord = signal<AuditEventRecord | null>(null);

  // Server-supported filters
  readonly domainFilter = signal<string>('all');
  readonly dateRangeFilter = signal<AuditDateRange>('all');
  readonly actionCategoryFilter = signal<string>('all');

  // Server pagination
  readonly pageSize = signal<number>(10);
  readonly currentPage = signal<number>(1);

  readonly selectedEventId = signal<string>('');

  readonly sortedAuditEvents = computed(() => this.allAuditEvents());
  readonly paginatedAuditEvents = this.sortedAuditEvents;
  readonly hasActiveFilters = computed(
    () => this.domainFilter() !== 'all' || this.dateRangeFilter() !== 'all' || this.actionCategoryFilter() !== 'all',
  );

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalRecords() / this.pageSize())));
  readonly visibleRangeStart = computed(() =>
    this.allAuditEvents().length === 0 ? 0 : (this.currentPage() - 1) * this.pageSize() + 1,
  );
  readonly visibleRangeEnd = computed(() =>
    this.allAuditEvents().length === 0 ? 0 : this.visibleRangeStart() + this.allAuditEvents().length - 1,
  );

  readonly selectedEvent = computed(() => {
    const id = this.selectedEventId();
    const detail = this.detailRecord();
    if (detail && detail.auditId === id) return detail;
    const list = this.allAuditEvents();
    return list.find((e) => e.auditId === id) ?? list[0] ?? null;
  });

  readonly currentRecordIndex = computed(() => {
    const selected = this.selectedEvent();
    return selected ? this.allAuditEvents().findIndex((e) => e.auditId === selected.auditId) : -1;
  });
  /** Position across all server pages, for the detail counter. */
  readonly currentRecordPosition = computed(() =>
    this.currentRecordIndex() < 0 ? 0 : (this.currentPage() - 1) * this.pageSize() + this.currentRecordIndex() + 1,
  );

  readonly canNavigatePrevious = computed(() => this.currentRecordIndex() > 0);
  readonly canNavigateNext = computed(() => {
    const idx = this.currentRecordIndex();
    return idx >= 0 && idx < this.allAuditEvents().length - 1;
  });

  ngOnInit(): void {
    this.loadAuditCounts();
    this.loadAuditPage();
  }

  /** Fetches the current server page with the active filters. */
  loadAuditPage(): void {
    const generation = ++this.listGeneration;
    this.auditState.set('loading');
    this.auditError.set(null);
    this.auditApi.list(this.currentPage(), this.pageSize(), this.serverFilter()).subscribe({
      next: (page) => {
        if (generation !== this.listGeneration) return;
        this.allAuditEvents.set(page.items.map(toAuditRecord));
        this.totalRecords.set(page.totalCount);
        this.auditState.set('loaded');
      },
      error: (error: unknown) => {
        if (generation !== this.listGeneration) return;
        this.allAuditEvents.set([]);
        this.totalRecords.set(0);
        this.auditError.set(describeAdminHttpError(error, 'load audit logs'));
        this.auditState.set('error');
      },
    });
  }

  /** KPI cards count every record, independent of the table filters. */
  loadAuditCounts(): void {
    this.kpiState.set('loading');
    let pending = 2;
    let failed = false;
    const done = (ok: boolean) => {
      failed ||= !ok;
      if (--pending === 0) this.kpiState.set(failed ? 'error' : 'loaded');
    };
    const count = (filter: AuditLogFilter, target: typeof this.totalEventsCount) =>
      this.auditApi.list(1, 1, filter).subscribe({
        next: (page) => { target.set(page.totalCount); done(true); },
        error: () => { target.set(null); done(false); },
      });
    count({}, this.totalEventsCount);
    count({ module: 'Shared' }, this.administrativeCount);
  }

  retryAudit(): void {
    this.loadAuditCounts();
    this.loadAuditPage();
  }

  kpiValue(value: number | null): string {
    if (this.kpiState() === 'loading' && value === null) return '…';
    return value === null ? 'N/A' : String(value);
  }

  private serverFilter(): AuditLogFilter {
    const domain = this.domainFilter();
    const action = this.actionCategoryFilter();
    const bounds = auditDateBounds(this.dateRangeFilter(), Date.now());
    return {
      module: domain === 'all' ? null : MODULE_BY_DOMAIN[domain as AuditDomain] ?? null,
      action: action === 'all' ? null : (AUDIT_ACTIONS.find((a) => a === action) as AuditAction | undefined) ?? null,
      from: bounds?.from ?? null,
      to: bounds?.to ?? null,
    };
  }

  private applyFilters(): void {
    this.currentPage.set(1);
    this.loadAuditPage();
  }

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

  /** Shows the record and refreshes it from GET /api/admin/audit-logs/{id}. */
  private loadDetail(auditId: string): void {
    this.selectedEventId.set(auditId);
    this.detailRecord.set(null);
    this.detailState.set('loading');
    this.detailError.set(null);
    this.auditApi.get(auditId).subscribe({
      next: (entry) => {
        if (this.selectedEventId() !== auditId) return;
        this.detailRecord.set(toAuditRecord(entry));
        this.detailState.set('loaded');
      },
      error: (error: unknown) => {
        if (this.selectedEventId() !== auditId) return;
        this.detailError.set(describeAdminHttpError(error, 'load this audit record'));
        this.detailState.set('error');
      },
    });
  }

  openDetails(id: string, triggerEl?: EventTarget | null): void {
    this.loadDetail(id);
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

  /** Previous and Next move within the current server page. */
  selectPrevious(): void {
    const idx = this.currentRecordIndex();
    if (idx > 0) this.loadDetail(this.allAuditEvents()[idx - 1].auditId);
  }

  selectNext(): void {
    const idx = this.currentRecordIndex();
    const list = this.allAuditEvents();
    if (idx >= 0 && idx < list.length - 1) this.loadDetail(list[idx + 1].auditId);
  }

  getAuditReportFilename(record: AuditEventRecord): string {
    return `AUD-${record.id}-Audit-Report.html`;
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
      <p class="notice">Read-only copy of one server audit record. Identifiers are shortened; withheld fields are not included.</p>
    </div>
    <div style="text-align:right">
      <div class="value mono">${escapeHtml(record.id)}</div>
      <div class="notice">${escapeHtml(this.getAuditReportFilename(record))}</div>
    </div>
  </header>
  <section class="grid">
    <div><span class="label">Event ID</span><span class="value mono">${escapeHtml(record.id)}</span></div>
    <div><span class="label">Timestamp</span><span class="value mono">${escapeHtml(this.formatTimestamp(record.timestamp))}</span></div>
    <div><span class="label">Actor</span><span class="value">${escapeHtml(record.actorId)}</span></div>
    <div><span class="label">Workflow Domain</span><span class="value">${escapeHtml(record.domain)}</span></div>
    <div><span class="label">Affected Record</span><span class="value">${escapeHtml(record.affectedModule)}</span></div>
    <div><span class="label">Result &amp; Severity</span><span class="value">${escapeHtml(NOT_RECORDED)}</span></div>
  </section>
  <section class="card"><h2>Action Summary</h2><p>${escapeHtml(record.action)}</p></section>
  <section class="card"><h2>Previous Values</h2><p class="mono">${escapeHtml(record.previousState ?? 'None')}</p></section>
  <section class="card"><h2>New Values</h2><p class="mono">${escapeHtml(record.newState ?? 'None')}</p></section>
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

  setPage(page: number): void {
    if (page >= 1 && page <= this.totalPages() && page !== this.currentPage()) {
      this.currentPage.set(page);
      this.loadAuditPage();
    }
  }

  nextPage(): void {
    this.setPage(this.currentPage() + 1);
  }

  prevPage(): void {
    this.setPage(this.currentPage() - 1);
  }

  onPageSizeChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.pageSize.set(parseInt(target.value, 10) || 10);
    this.applyFilters();
  }

  onDomainFilterChange(event: Event): void {
    this.domainFilter.set((event.target as HTMLSelectElement).value);
    this.applyFilters();
  }

  onDateRangeFilterChange(event: Event): void {
    this.dateRangeFilter.set((event.target as HTMLSelectElement).value as AuditDateRange);
    this.applyFilters();
  }

  onActionCategoryFilterChange(event: Event): void {
    this.actionCategoryFilter.set((event.target as HTMLSelectElement).value);
    this.applyFilters();
  }

  clearAuditFilters(): void {
    this.domainFilter.set('all');
    this.dateRangeFilter.set('all');
    this.actionCategoryFilter.set('all');
    this.applyFilters();
  }

  formatTimestamp(iso: string): string {
    return this.themeService.formatDateTime(iso);
  }
}
