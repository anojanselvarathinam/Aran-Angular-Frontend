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
  // Master synthetic dataset of community relief requests
  readonly allRequests = signal<ReliefRequest[]>([
    {
      id: 'RR-1001',
      category: 'Food & Water',
      district: 'Colombo',
      communityLabel: 'Colombo North Relief Point',
      submissionDate: 'Today, 08:30 AM',
      status: 'Pending',
      items: [
        { name: 'Food Packs', unit: 'packs', requested: 10, confirmedReceived: 0 },
        { name: 'Drinking Water (5L)', unit: 'bottles', requested: 10, confirmedReceived: 0 },
      ],
      notes: 'Initial community intake logged. Awaiting volunteer coordination and donor matching.',
    },
    {
      id: 'RR-1002',
      category: 'Blankets & Bedding',
      district: 'Galle',
      communityLabel: 'Galle Coastal Shelter',
      submissionDate: 'Today, 07:45 AM',
      status: 'In Coordination',
      items: [
        { name: 'Thermal Blankets', unit: 'blankets', requested: 20, confirmedReceived: 5 },
      ],
      notes: 'Partial delivery verified on site. Additional blankets required for emergency night shelter.',
    },
    {
      id: 'RR-1003',
      category: 'Medical Supplies',
      district: 'Kandy',
      communityLabel: 'Peradeniya Community Health Post',
      submissionDate: 'Yesterday, 04:30 PM',
      status: 'Fulfilled',
      items: [
        { name: 'First Aid Medicine Packs', unit: 'medicine packs', requested: 5, confirmedReceived: 5 },
      ],
      notes: 'All 5 medicine packs confirmed received on site by community representative.',
    },
    {
      id: 'RR-1004',
      category: 'Food & Water',
      district: 'Colombo',
      communityLabel: 'Shelter A - Colombo',
      submissionDate: 'Yesterday, 02:15 PM',
      status: 'In Coordination',
      items: [
        {
          name: 'Dry Ration Food Packs',
          unit: 'packs',
          requested: 100,
          confirmedReceived: 60,
          pendingHandover: 40,
        },
      ],
      donorHandovers: [
        {
          donorId: 'DON-2041',
          itemName: 'Dry Ration Food Packs',
          quantity: 40,
          unit: 'packs',
          destination: 'Shelter A - Colombo',
          status: 'Receiver confirmation pending',
          reportedAt: 'Yesterday, 06:20 PM',
        },
      ],
      notes:
        '60 packs confirmed received on site. Donor DON-2041 reported dispatch of 40 additional packs; physical receipt pending community sign-off. Remaining need stays 40 packs until verified.',
    },
    {
      id: 'RR-1005',
      category: 'Dry Rations',
      district: 'Kalutara',
      communityLabel: 'Kalutara Evacuation Center',
      submissionDate: 'Yesterday, 11:00 AM',
      status: 'Pending',
      items: [
        { name: 'Rice & Lentil Family Packs', unit: 'packs', requested: 50, confirmedReceived: 0 },
      ],
      notes: 'Family dry rations requested for 25 displaced households.',
    },
    {
      id: 'RR-1006',
      category: 'Water & Sanitation',
      district: 'Ratnapura',
      communityLabel: 'Ratnapura Basin Shelter',
      submissionDate: 'Yesterday, 09:15 AM',
      status: 'In Coordination',
      items: [
        { name: 'Drinking Water (5L)', unit: 'bottles', requested: 50, confirmedReceived: 30 },
        { name: 'Sanitation Kits', unit: 'kits', requested: 25, confirmedReceived: 10 },
      ],
      notes: '30 water bottles and 10 kits received. Additional clean water supplies actively needed.',
    },
  ]);

  // Simulated activity feed derived from the fixtures
  readonly simulatedActivities: CoordinationActivity[] = [
    {
      id: 'ACT-1',
      description: 'RR-1003 fulfilled – 5 medicine packs confirmed received.',
      timestamp: 'Today, 09:40 AM',
      type: 'fulfilled',
    },
    {
      id: 'ACT-2',
      description: 'RR-1004 in coordination – matching with available community donations.',
      timestamp: 'Today, 09:15 AM',
      type: 'coordination',
    },
    {
      id: 'ACT-3',
      description: 'Direct donation reported – 40 food packs to Shelter A (confirmation pending).',
      timestamp: 'Yesterday, 06:20 PM',
      type: 'handover',
    },
  ];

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
  readonly selectedRequestId = signal<string>('RR-1001');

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
