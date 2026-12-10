import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CancellationRequestsComponent } from './cancellation-requests.component';

export type ComplaintStatus = 'Open' | 'Under Review' | 'Resolved';
export type IssueType =
  | 'Workmanship Quality'
  | 'Billing Discrepancy'
  | 'Unpunctual / No-Show'
  | 'Property Damage';
export type JobStatus = 'Completed' | 'In Progress' | 'Cancelled';
export type PaymentStatus = 'Paid' | 'Payment Held' | 'Payment Pending';

export interface SyntheticReviewHistoryEntry {
  timestamp: string;
  reviewerId: string;
  actionNote: string;
}

export interface ComplaintRecord {
  id: string; // e.g. 'CMP-1041'
  bookingId: string; // e.g. 'NF-7210'
  serviceName: string;
  customerPseudonym: string; // No PII
  providerPseudonym: string; // No PII
  issueType: IssueType;
  status: ComplaintStatus;
  jobStatus: JobStatus;
  paymentStatus: PaymentStatus;
  submittedAt: string;
  allegationSummary: string; // Customer report / allegation
  verifiedFinding: string | null; // Verified administrative / technical finding (or null if pending)
  reviewHistory: SyntheticReviewHistoryEntry[];
}

@Component({
  selector: 'app-complaints-disputes',
  standalone: true,
  imports: [CommonModule, CancellationRequestsComponent],
  templateUrl: './complaints-disputes.component.html',
  styleUrl: './complaints-disputes.component.css',
})
export class ComplaintsDisputesComponent {
  readonly allComplaints = signal<ComplaintRecord[]>([]);

  // Full-Page Detail View State
  readonly isDetailView = signal<boolean>(false);
  readonly isDetailDialogOpen = computed(() => this.isDetailView());

  private savedScrollPosition = 0;
  private lastTriggerElement: HTMLElement | null = null;

  // Search & Filter Signals
  readonly searchQuery = signal<string>('');
  readonly statusFilter = signal<string>('all'); // 'all' | 'Open' | 'Under Review' | 'Resolved'
  readonly issueTypeFilter = signal<string>('all'); // 'all' | 'Workmanship Quality' | ...

  // Sorting Signals
  readonly sortColumn = signal<'id' | 'customer' | 'serviceName' | 'submittedAt' | 'status'>('submittedAt');
  readonly sortDirection = signal<'asc' | 'desc'>('desc');

  // Selected Complaint ID
  readonly selectedComplaintId = signal<string>('');

  // Derived KPI Counts
  readonly totalComplaintsCount = computed(() => this.allComplaints().length);
  readonly openCount = computed(
    () => this.allComplaints().filter((c) => c.status === 'Open').length
  );
  readonly underReviewCount = computed(
    () => this.allComplaints().filter((c) => c.status === 'Under Review').length
  );
  readonly resolvedCount = computed(
    () => this.allComplaints().filter((c) => c.status === 'Resolved').length
  );

  // Filtered Complaint List
  readonly filteredComplaints = computed(() => {
    let list = this.allComplaints();
    const query = this.searchQuery().trim().toLowerCase();

    if (query) {
      list = list.filter(
        (c) =>
          c.id.toLowerCase().includes(query) ||
          c.bookingId.toLowerCase().includes(query) ||
          c.serviceName.toLowerCase().includes(query) ||
          c.customerPseudonym.toLowerCase().includes(query) ||
          c.providerPseudonym.toLowerCase().includes(query)
      );
    }

    const status = this.statusFilter();
    if (status !== 'all') {
      list = list.filter((c) => c.status === status);
    }

    const issueType = this.issueTypeFilter();
    if (issueType !== 'all') {
      list = list.filter((c) => c.issueType === issueType);
    }

    return list;
  });

  // Sorted Complaint List
  readonly sortedComplaints = computed(() => {
    const list = [...this.filteredComplaints()];
    const col = this.sortColumn();
    const dir = this.sortDirection();

    return list.sort((a, b) => {
      let valA: string = '';
      let valB: string = '';

      if (col === 'customer') {
        valA = a.customerPseudonym;
        valB = b.customerPseudonym;
      } else if (col === 'id') {
        const numA = parseInt(a.id.replace(/\D/g, ''), 10) || 0;
        const numB = parseInt(b.id.replace(/\D/g, ''), 10) || 0;
        return dir === 'asc' ? numA - numB : numB - numA;
      } else {
        valA = a[col] || '';
        valB = b[col] || '';
      }

      const cmp = valA.localeCompare(valB, undefined, { sensitivity: 'base' });
      return dir === 'asc' ? cmp : -cmp;
    });
  });

  readonly hasActiveFilters = computed(() => {
    return (
      this.searchQuery().trim() !== '' ||
      this.statusFilter() !== 'all' ||
      this.issueTypeFilter() !== 'all'
    );
  });

  readonly currentRecordIndex = computed(() => {
    const list = this.sortedComplaints();
    const currentId = this.selectedComplaintId();
    return list.findIndex((c) => c.id === currentId);
  });
  readonly canNavigatePrevious = computed(() => this.currentRecordIndex() > 0);
  readonly canNavigateNext = computed(() => {
    const idx = this.currentRecordIndex();
    const list = this.sortedComplaints();
    return idx >= 0 && idx < list.length - 1;
  });

  // Selected Complaint Record (falls back to first sorted item if current selection filtered out)
  readonly selectedComplaint = computed(() => {
    const list = this.sortedComplaints();
    const id = this.selectedComplaintId();
    const found = list.find((c) => c.id === id);
    if (found) {
      return found;
    }
    return list.length > 0 ? list[0] : null;
  });

  toggleSort(column: 'id' | 'customer' | 'serviceName' | 'submittedAt' | 'status'): void {
    if (this.sortColumn() === column) {
      this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortColumn.set(column);
      this.sortDirection.set('asc');
    }
  }

  // Actions
  openDetails(id: string, triggerBtn?: HTMLElement | EventTarget | null): void {
    if (typeof window !== 'undefined') {
      this.savedScrollPosition = window.scrollY;
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    if (triggerBtn instanceof HTMLElement) {
      this.lastTriggerElement = triggerBtn;
    }
    this.selectedComplaintId.set(id);
    this.isDetailView.set(true);

    setTimeout(() => {
      const heading = document.getElementById('complaint-details-heading');
      if (heading) {
        heading.focus();
      }
    }, 50);
  }

  backToList(): void {
    this.isDetailView.set(false);
    if (typeof window !== 'undefined') {
      setTimeout(() => {
        window.scrollTo({ top: this.savedScrollPosition, behavior: 'instant' });
        if (this.lastTriggerElement) {
          this.lastTriggerElement.focus();
          this.lastTriggerElement = null;
        }
      }, 50);
    }
  }

  selectPrevious(): void {
    const list = this.sortedComplaints();
    const currentId = this.selectedComplaintId();
    const idx = list.findIndex(c => c.id === currentId);
    if (idx > 0) {
      this.selectedComplaintId.set(list[idx - 1].id);
    }
  }

  selectNext(): void {
    const list = this.sortedComplaints();
    const currentId = this.selectedComplaintId();
    const idx = list.findIndex(c => c.id === currentId);
    if (idx >= 0 && idx < list.length - 1) {
      this.selectedComplaintId.set(list[idx + 1].id);
    }
  }

  selectComplaint(id: string): void {
    this.openDetails(id);
  }

  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.searchQuery.set(target.value);
  }

  onStatusFilterChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.statusFilter.set(target.value);
  }

  onIssueTypeFilterChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.issueTypeFilter.set(target.value);
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.statusFilter.set('all');
    this.issueTypeFilter.set('all');
  }
}
