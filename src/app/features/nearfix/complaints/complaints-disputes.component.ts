import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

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
  imports: [CommonModule],
  templateUrl: './complaints-disputes.component.html',
  styleUrl: './complaints-disputes.component.css',
})
export class ComplaintsDisputesComponent {
  // Synthetic NearFix Job Complaints & Disputes records
  readonly allComplaints = signal<ComplaintRecord[]>([
    {
      id: 'CMP-1041',
      bookingId: 'NF-7210',
      serviceName: 'Plumbing Repair',
      customerPseudonym: 'Customer #C-4819',
      providerPseudonym: 'Provider #SP-2031',
      issueType: 'Workmanship Quality',
      status: 'Under Review',
      jobStatus: 'Completed',
      paymentStatus: 'Paid',
      submittedAt: 'Nov 20, 2026, 14:15',
      allegationSummary: 'Customer reports water leakage recurred around pipe joint within 24 hours of service completion.',
      verifiedFinding: 'Under Review: Awaiting on-site field re-inspection report from regional plumbing lead.',
      reviewHistory: [
        {
          timestamp: 'Nov 20, 2026, 14:15',
          reviewerId: 'SYS-AUTO',
          actionNote: 'Complaint submitted by customer. Linked to NearFix booking NF-7210.',
        },
        {
          timestamp: 'Nov 20, 2026, 16:00',
          reviewerId: 'ADM-02',
          actionNote: 'Initial review completed. Requested photo evidence and scheduled re-inspection.',
        },
      ],
    },
    {
      id: 'CMP-1042',
      bookingId: 'NF-7211',
      serviceName: 'Electrical Service',
      customerPseudonym: 'Customer #C-3102',
      providerPseudonym: 'Provider #SP-1094',
      issueType: 'Billing Discrepancy',
      status: 'Open',
      jobStatus: 'Completed',
      paymentStatus: 'Payment Held',
      submittedAt: 'Nov 21, 2026, 09:30',
      allegationSummary: 'Customer claims provider added unauthorized switch replacement fees beyond approved estimate.',
      verifiedFinding: null, // Allegation only; finding not yet established
      reviewHistory: [
        {
          timestamp: 'Nov 21, 2026, 09:30',
          reviewerId: 'SYS-AUTO',
          actionNote: 'Billing dispute lodged. Provider payout placed on administrative hold pending coordinator review.',
        },
      ],
    },
    {
      id: 'CMP-1043',
      bookingId: 'NF-7212',
      serviceName: 'Appliance Repair',
      customerPseudonym: 'Customer #C-7740',
      providerPseudonym: 'Provider #SP-4082',
      issueType: 'Unpunctual / No-Show',
      status: 'Resolved',
      jobStatus: 'Cancelled',
      paymentStatus: 'Payment Held',
      submittedAt: 'Nov 18, 2026, 11:00',
      allegationSummary: 'Service technician failed to arrive during the confirmed 2-hour appointment window.',
      verifiedFinding: 'Verified Finding: Provider vehicle breakdown confirmed via GPS logs without prior dispatch alert; job rescheduled with priority provider.',
      reviewHistory: [
        {
          timestamp: 'Nov 18, 2026, 11:00',
          reviewerId: 'SYS-AUTO',
          actionNote: 'No-show complaint recorded.',
        },
        {
          timestamp: 'Nov 18, 2026, 13:45',
          reviewerId: 'ADM-05',
          actionNote: 'Provider contacted. Verified breakdown. Reassigned job and issued provider notice.',
        },
      ],
    },
    {
      id: 'CMP-1044',
      bookingId: 'NF-7213',
      serviceName: 'Carpentry & Fitting',
      customerPseudonym: 'Customer #C-5529',
      providerPseudonym: 'Provider #SP-3180',
      issueType: 'Property Damage',
      status: 'Under Review',
      jobStatus: 'Completed',
      paymentStatus: 'Paid',
      submittedAt: 'Nov 19, 2026, 17:20',
      allegationSummary: 'Customer alleges entryway door frame was scratched during furniture assembly and placement.',
      verifiedFinding: 'Under Review: Pre-service condition photos and post-service claims under comparative review by supervisor.',
      reviewHistory: [
        {
          timestamp: 'Nov 19, 2026, 17:20',
          reviewerId: 'SYS-AUTO',
          actionNote: 'Property damage claim registered.',
        },
        {
          timestamp: 'Nov 20, 2026, 10:15',
          reviewerId: 'ADM-04',
          actionNote: 'High-resolution images received. Case routed to claims inspector.',
        },
      ],
    },
    {
      id: 'CMP-1045',
      bookingId: 'NF-7214',
      serviceName: 'Plumbing Repair',
      customerPseudonym: 'Customer #C-9041',
      providerPseudonym: 'Provider #SP-2031',
      issueType: 'Workmanship Quality',
      status: 'Resolved',
      jobStatus: 'Completed',
      paymentStatus: 'Paid',
      submittedAt: 'Nov 15, 2026, 08:45',
      allegationSummary: 'Customer reported low water pressure following new bathroom fixture installation.',
      verifiedFinding: 'Verified Finding: Aerator line sediment blockage confirmed; cleared during complimentary follow-up inspection.',
      reviewHistory: [
        {
          timestamp: 'Nov 15, 2026, 08:45',
          reviewerId: 'SYS-AUTO',
          actionNote: 'Workmanship query registered.',
        },
        {
          timestamp: 'Nov 15, 2026, 11:30',
          reviewerId: 'ADM-02',
          actionNote: 'Follow-up service scheduled at zero cost.',
        },
        {
          timestamp: 'Nov 16, 2026, 14:00',
          reviewerId: 'ADM-02',
          actionNote: 'Sediment cleared. Customer signed off on verified water pressure.',
        },
      ],
    },
    {
      id: 'CMP-1046',
      bookingId: 'NF-7215',
      serviceName: 'Electrical Service',
      customerPseudonym: 'Customer #C-6218',
      providerPseudonym: 'Provider #SP-1094',
      issueType: 'Billing Discrepancy',
      status: 'Open',
      jobStatus: 'In Progress',
      paymentStatus: 'Payment Pending',
      submittedAt: 'Nov 21, 2026, 10:45',
      allegationSummary: 'Customer disputes preliminary diagnostic fee charged prior to work authorization.',
      verifiedFinding: null, // Allegation only
      reviewHistory: [
        {
          timestamp: 'Nov 21, 2026, 10:45',
          reviewerId: 'SYS-AUTO',
          actionNote: 'Diagnostic fee dispute queued for billing coordinator review.',
        },
      ],
    },
  ]);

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
  readonly selectedComplaintId = signal<string>('CMP-1041');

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
