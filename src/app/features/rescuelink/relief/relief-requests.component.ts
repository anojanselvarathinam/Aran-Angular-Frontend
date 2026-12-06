import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

export type ReliefStatus = 'Pending' | 'In Coordination' | 'Fulfilled';

export interface ReliefItem {
  name: string;
  unit: string;
  requested: number;
  confirmedReceived: number;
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
  items: ReliefItem[];
  donorHandovers?: DonorHandover[];
  notes?: string;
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
export class ReliefRequestsComponent {
  readonly allRequests = signal<ReliefRequest[]>([]);

  readonly simulatedActivities: CoordinationActivity[] = [];

  // Derived KPI Counts computed dynamically from fixtures
  readonly totalRequestsCount = computed(() => this.allRequests().length);
  readonly pendingCount = computed(
    () => this.allRequests().filter((r) => r.status === 'Pending').length
  );
  readonly inCoordinationCount = computed(
    () => this.allRequests().filter((r) => r.status === 'In Coordination').length
  );
  readonly fulfilledCount = computed(
    () => this.allRequests().filter((r) => r.status === 'Fulfilled').length
  );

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
      list = list.filter((r) => r.status === status);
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
  calculateStillNeeded(item: ReliefItem): number {
    return Math.max(0, item.requested - item.confirmedReceived);
  }

  // Calculate percentage confirmed per item
  calculateConfirmedPercentage(item: ReliefItem): number {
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
  }
}
