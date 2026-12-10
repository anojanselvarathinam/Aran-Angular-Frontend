import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AdminLoadState, describeAdminHttpError } from '../../../core/services/admin-http-error';
import { AdminDisaster, RescueLinkAdminApi, humanizeEnum } from '../rescuelink-admin-api.service';

/** Expiry is separate from verification and publication: a record without an expiry date has none specified. */
export type ExpiryState = 'Expired' | 'NotExpired' | 'NoExpiry';

/**
 * RescueLink disaster information for administrators, from GET /api/rescuelink/admin/disasters (every state).
 * The backend records no district or severity, so those are shown as "Not recorded" and cannot be filtered or sorted.
 */
@Component({
  selector: 'app-disaster-alerts',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './disaster-alerts.component.html',
  styleUrl: './disaster-alerts.component.css',
})
export class DisasterAlertsComponent implements OnInit {
  private readonly api = inject(RescueLinkAdminApi);

  readonly allAlerts = signal<AdminDisaster[]>([]);
  readonly state = signal<AdminLoadState>('loading');
  readonly error = signal<string | null>(null);
  /** Current time, refreshed on each load so expiry is judged against now. */
  readonly now = signal(Date.now());

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.state.set('loading');
    this.error.set(null);
    if (!this.api.available) {
      this.allAlerts.set([]);
      this.error.set('The RescueLink admin API is not available.');
      this.state.set('error');
      return;
    }
    this.api.disasters().subscribe({
      next: (alerts) => {
        this.now.set(Date.now());
        this.allAlerts.set(alerts);
        this.state.set('loaded');
      },
      error: (error: unknown) => {
        this.allAlerts.set([]);
        this.error.set(describeAdminHttpError(error, 'load disaster alerts'));
        this.state.set('error');
      },
    });
  }

  label(value: string): string {
    return humanizeEnum(value);
  }

  short(id: string): string {
    return id.slice(0, 8);
  }

  expiryState(alert: AdminDisaster): ExpiryState {
    if (alert.expiresAt === null) return 'NoExpiry';
    return new Date(alert.expiresAt).getTime() <= this.now() ? 'Expired' : 'NotExpired';
  }

  /** Active means published, verified and not expired (the same rule as public visibility). */
  isAlertActive(alert: AdminDisaster): boolean {
    return alert.publicationStatus === 'Published'
      && alert.verificationStatus === 'Verified'
      && this.expiryState(alert) !== 'Expired';
  }

  // KPI counts from the complete admin list
  readonly totalAlertsCount = computed(() => this.allAlerts().length);
  readonly activeAlertsCount = computed(() => this.allAlerts().filter((a) => this.isAlertActive(a)).length);
  readonly unverifiedAlertsCount = computed(() => this.allAlerts().filter((a) => a.verificationStatus !== 'Verified').length);
  readonly expiredAlertsCount = computed(() => this.allAlerts().filter((a) => this.expiryState(a) === 'Expired').length);

  // Filters (district is not recorded by the backend, so it is not filterable)
  readonly searchQuery = signal<string>('');
  readonly statusFilter = signal<string>('all'); // 'all' | 'Active' | 'Expired'

  // Sorting: null keeps the server order (most recently updated first)
  readonly sortColumn = signal<'id' | null>(null);
  readonly sortDirection = signal<'asc' | 'desc'>('asc');

  readonly filteredAlerts = computed(() => {
    let list = this.allAlerts();
    const query = this.searchQuery().trim().toLowerCase();
    if (query) {
      list = list.filter(
        (a) => a.id.toLowerCase().includes(query) || a.title.toLowerCase().includes(query) || a.category.toLowerCase().includes(query)
      );
    }
    const status = this.statusFilter();
    if (status === 'Active') list = list.filter((a) => this.isAlertActive(a));
    else if (status === 'Expired') list = list.filter((a) => this.expiryState(a) === 'Expired');
    return list;
  });

  readonly sortedAlerts = computed(() => {
    const list = [...this.filteredAlerts()];
    if (this.sortColumn() !== 'id') return list;
    const dir = this.sortDirection() === 'asc' ? 1 : -1;
    return list.sort((a, b) => dir * a.id.localeCompare(b.id));
  });

  readonly hasActiveFilters = computed(() => this.searchQuery().trim() !== '' || this.statusFilter() !== 'all');

  // Master-detail
  readonly isDetailView = signal<boolean>(false);
  readonly isDetailDialogOpen = computed(() => this.isDetailView());
  readonly selectedAlertId = signal<string>('');
  readonly detail = signal<AdminDisaster | null>(null);
  readonly detailState = signal<AdminLoadState>('loading');
  readonly detailError = signal<string | null>(null);
  private detailGeneration = 0;

  private lastTriggerElement: HTMLElement | null = null;
  private savedScrollPosition = 0;

  readonly currentRecordIndex = computed(() => this.sortedAlerts().findIndex((a) => a.id === this.selectedAlertId()));
  readonly canNavigatePrevious = computed(() => this.currentRecordIndex() > 0);
  readonly canNavigateNext = computed(() => {
    const idx = this.currentRecordIndex();
    return idx >= 0 && idx < this.sortedAlerts().length - 1;
  });

  toggleSort(column: 'id'): void {
    if (this.sortColumn() === column) {
      this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortColumn.set(column);
      this.sortDirection.set('asc');
    }
  }

  openDetails(id: string, triggerElement?: HTMLElement): void {
    this.isDetailView.set(true);
    this.loadDetail(id);
    if (triggerElement) {
      this.lastTriggerElement = triggerElement;
    } else if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      this.lastTriggerElement = document.activeElement;
    }
    if (typeof window !== 'undefined') {
      this.savedScrollPosition = window.scrollY;
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    setTimeout(() => document.getElementById('details-heading')?.focus(), 0);
  }

  backToList(): void {
    this.detailGeneration++;
    this.isDetailView.set(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: this.savedScrollPosition, behavior: 'instant' });
    }
    if (this.lastTriggerElement && typeof this.lastTriggerElement.focus === 'function') {
      setTimeout(() => this.lastTriggerElement?.focus(), 0);
    }
  }

  closeDetails(): void {
    this.backToList();
  }

  selectPrevious(): void {
    if (this.canNavigatePrevious()) this.navigateTo(this.sortedAlerts()[this.currentRecordIndex() - 1].id);
  }

  selectNext(): void {
    if (this.canNavigateNext()) this.navigateTo(this.sortedAlerts()[this.currentRecordIndex() + 1].id);
  }

  onSearch(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
  }

  onStatusFilter(event: Event): void {
    this.statusFilter.set((event.target as HTMLSelectElement).value);
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.statusFilter.set('all');
  }

  private navigateTo(id: string): void {
    this.loadDetail(id);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'instant' });
  }

  /** Loads the record from GET /api/rescuelink/admin/disasters/{id}; stale responses are ignored. */
  private loadDetail(id: string): void {
    const generation = ++this.detailGeneration;
    this.selectedAlertId.set(id);
    this.detail.set(null);
    this.detailError.set(null);
    this.detailState.set('loading');
    this.api.disaster(id).subscribe({
      next: (alert) => {
        if (generation !== this.detailGeneration) return;
        this.now.set(Date.now());
        this.detail.set(alert);
        this.detailState.set('loaded');
      },
      error: (error: unknown) => {
        if (generation !== this.detailGeneration) return;
        this.detailError.set(describeAdminHttpError(error, 'load this disaster alert'));
        this.detailState.set('error');
      },
    });
  }
}
