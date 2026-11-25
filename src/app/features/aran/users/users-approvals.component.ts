import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

export type PlatformWorkflow = 'NearFix' | 'RescueLink LK';
export type AccountStatus = 'Active' | 'Pending Review' | 'Suspended';
export type ReviewStatus = 'Pending' | 'Under Review' | 'Approved' | 'No Pending Change';

export interface SyntheticReviewHistoryEntry {
  timestamp: string;
  reviewerId: string;
  actionNote: string;
}

export interface UserApprovalAccount {
  id: string; // Synthetic account ID, e.g. 'ACC-1021' (no PII)
  workflow: PlatformWorkflow;
  currentRole: string;
  requestedRole: string | null;
  accountStatus: AccountStatus;
  reviewStatus: ReviewStatus;
  submissionDate: string;
  requestReason: string;
  reviewHistory: SyntheticReviewHistoryEntry[];
}

@Component({
  selector: 'app-users-approvals',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './users-approvals.component.html',
  styleUrl: './users-approvals.component.css',
})
export class UsersApprovalsComponent {
  // Full-Page Detail View State
  readonly isDetailView = signal<boolean>(false);
  readonly isDetailDialogOpen = computed(() => this.isDetailView());

  private savedScrollPosition = 0;
  private lastTriggerElement: HTMLElement | null = null;

  // Master Synthetic User Accounts (No PII, synthetic IDs only)
  readonly allAccounts = signal<UserApprovalAccount[]>([
    {
      id: 'ACC-1021',
      workflow: 'RescueLink LK',
      currentRole: 'Volunteer',
      requestedRole: 'Disaster Relief Coordinator', // Pending elevation differing from current role
      accountStatus: 'Active',
      reviewStatus: 'Pending',
      submissionDate: 'Today, 09:15 AM',
      requestReason: 'Requesting permission to coordinate field volunteers and shelter intake in Colombo district.',
      reviewHistory: [
        {
          timestamp: 'Today, 09:15 AM',
          reviewerId: 'SYS-AUTO',
          actionNote: 'Role elevation request logged. Pending coordinator verification.',
        },
      ],
    },
    {
      id: 'ACC-1022',
      workflow: 'NearFix',
      currentRole: 'Service Provider',
      requestedRole: 'Verified Provider',
      accountStatus: 'Pending Review',
      reviewStatus: 'Under Review',
      submissionDate: 'Yesterday, 04:30 PM',
      requestReason: 'Submitted verification documents for certified electrical repair badge.',
      reviewHistory: [
        {
          timestamp: 'Yesterday, 04:30 PM',
          reviewerId: 'SYS-AUTO',
          actionNote: 'Verification documents queued.',
        },
        {
          timestamp: 'Today, 08:00 AM',
          reviewerId: 'ADM-04',
          actionNote: 'Preliminary check logged; credentials routed to Service Providers verification pipeline.',
        },
      ],
    },
    {
      id: 'ACC-1023',
      workflow: 'RescueLink LK',
      currentRole: 'General User',
      requestedRole: 'Volunteer',
      accountStatus: 'Active',
      reviewStatus: 'Pending',
      submissionDate: 'Yesterday, 11:20 AM',
      requestReason: 'Applied to participate in flood relief supplies delivery in Galle district.',
      reviewHistory: [
        {
          timestamp: 'Yesterday, 11:20 AM',
          reviewerId: 'SYS-AUTO',
          actionNote: 'Volunteer application submitted.',
        },
      ],
    },
    {
      id: 'ACC-1024',
      workflow: 'NearFix',
      currentRole: 'Customer',
      requestedRole: null, // No requested change
      accountStatus: 'Active',
      reviewStatus: 'No Pending Change',
      submissionDate: '3 days ago',
      requestReason: 'Standard customer account registration for plumbing and home services.',
      reviewHistory: [
        {
          timestamp: '3 days ago',
          reviewerId: 'ADM-01',
          actionNote: 'Customer onboarding completed.',
        },
      ],
    },
    {
      id: 'ACC-1025',
      workflow: 'RescueLink LK',
      currentRole: 'Shelter Manager',
      requestedRole: null,
      accountStatus: 'Active',
      reviewStatus: 'Approved',
      submissionDate: '1 week ago',
      requestReason: 'Designated manager for Shelter A - Colombo Community Hall.',
      reviewHistory: [
        {
          timestamp: '1 week ago',
          reviewerId: 'ADM-07',
          actionNote: 'Shelter Manager privileges reviewed and confirmed by district authority.',
        },
      ],
    },
    {
      id: 'ACC-1026',
      workflow: 'NearFix',
      currentRole: 'Service Provider',
      requestedRole: null,
      accountStatus: 'Suspended',
      reviewStatus: 'No Pending Change',
      submissionDate: '2 weeks ago',
      requestReason: 'Account placed on administrative hold during complaint investigation.',
      reviewHistory: [
        {
          timestamp: '2 weeks ago',
          reviewerId: 'ADM-03',
          actionNote: 'Provider permissions held pending dispute review.',
        },
      ],
    },
  ]);

  // Filters & Search
  readonly searchAccountId = signal<string>('');
  readonly workflowFilter = signal<string>('all'); // 'all' | 'NearFix' | 'RescueLink LK'
  readonly reviewStatusFilter = signal<string>('all'); // 'all' | 'Pending' | 'Under Review' | 'Approved' | 'No Pending Change'
  readonly sortColumn = signal<'id' | 'workflow' | 'currentRole' | 'submissionDate' | 'reviewStatus'>('id');
  readonly sortDirection = signal<'asc' | 'desc'>('asc');

  // Selection
  readonly selectedAccountId = signal<string>('ACC-1021');

  // Derived KPI Counts
  readonly totalAccountsCount = computed(() => this.allAccounts().length);
  readonly pendingApprovalsCount = computed(
    () => this.allAccounts().filter((a) => a.reviewStatus === 'Pending').length
  );
  readonly underReviewCount = computed(
    () => this.allAccounts().filter((a) => a.reviewStatus === 'Under Review').length
  );
  readonly roleChangeRequestsCount = computed(
    () => this.allAccounts().filter((a) => a.requestedRole !== null && a.requestedRole !== a.currentRole).length
  );

  readonly hasActiveFilters = computed(
    () => !!this.searchAccountId().trim() || this.workflowFilter() !== 'all' || this.reviewStatusFilter() !== 'all'
  );

  // Filtered Accounts
  readonly filteredAccounts = computed(() => {
    let list = this.allAccounts();
    const query = this.searchAccountId().trim().toLowerCase();

    if (query) {
      list = list.filter(
        (a) =>
          a.id.toLowerCase().includes(query) ||
          a.workflow.toLowerCase().includes(query) ||
          a.currentRole.toLowerCase().includes(query) ||
          (a.requestedRole && a.requestedRole.toLowerCase().includes(query)) ||
          a.requestReason.toLowerCase().includes(query)
      );
    }

    const workflow = this.workflowFilter();
    if (workflow !== 'all') {
      list = list.filter((a) => a.workflow === workflow);
    }

    const status = this.reviewStatusFilter();
    if (status !== 'all') {
      list = list.filter((a) => a.reviewStatus === status);
    }

    return list;
  });

  // Sorted Accounts
  readonly sortedAccounts = computed(() => {
    const list = [...this.filteredAccounts()];
    const col = this.sortColumn();
    const dir = this.sortDirection();

    return list.sort((a, b) => {
      if (col === 'id') {
        const numA = parseInt(a.id.replace(/\D/g, ''), 10) || 0;
        const numB = parseInt(b.id.replace(/\D/g, ''), 10) || 0;
        return dir === 'asc' ? numA - numB : numB - numA;
      }
      const valA = a[col] || '';
      const valB = b[col] || '';
      const cmp = valA.localeCompare(valB, undefined, { sensitivity: 'base' });
      return dir === 'asc' ? cmp : -cmp;
    });
  });

  // Selected Account Record
  readonly selectedAccount = computed(() => {
    const list = this.sortedAccounts();
    const id = this.selectedAccountId();
    const found = list.find((a) => a.id === id);
    if (found) {
      return found;
    }
    return list.length > 0 ? list[0] : null;
  });

  readonly currentRecordIndex = computed(() => {
    const list = this.sortedAccounts();
    const currentId = this.selectedAccountId();
    return list.findIndex((a) => a.id === currentId);
  });
  readonly canNavigatePrevious = computed(() => this.currentRecordIndex() > 0);
  readonly canNavigateNext = computed(() => {
    const idx = this.currentRecordIndex();
    const list = this.sortedAccounts();
    return idx >= 0 && idx < list.length - 1;
  });

  toggleSort(column: 'id' | 'workflow' | 'currentRole' | 'submissionDate' | 'reviewStatus'): void {
    if (this.sortColumn() === column) {
      this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortColumn.set(column);
      this.sortDirection.set('asc');
    }
  }

  // User Actions
  openDetails(id: string, triggerBtn?: HTMLElement | EventTarget | null): void {
    if (typeof window !== 'undefined') {
      this.savedScrollPosition = window.scrollY;
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    if (triggerBtn instanceof HTMLElement) {
      this.lastTriggerElement = triggerBtn;
    }
    this.selectedAccountId.set(id);
    this.isDetailView.set(true);

    setTimeout(() => {
      const heading = document.getElementById('account-details-heading');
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
    const list = this.sortedAccounts();
    const currentId = this.selectedAccountId();
    const idx = list.findIndex(a => a.id === currentId);
    if (idx > 0) {
      this.selectedAccountId.set(list[idx - 1].id);
    }
  }

  selectNext(): void {
    const list = this.sortedAccounts();
    const currentId = this.selectedAccountId();
    const idx = list.findIndex(a => a.id === currentId);
    if (idx >= 0 && idx < list.length - 1) {
      this.selectedAccountId.set(list[idx + 1].id);
    }
  }

  selectAccount(id: string): void {
    this.openDetails(id);
  }

  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.searchAccountId.set(target.value);
  }

  onWorkflowFilterChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.workflowFilter.set(target.value);
  }

  onReviewStatusFilterChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.reviewStatusFilter.set(target.value);
  }

  clearFilters(): void {
    this.searchAccountId.set('');
    this.workflowFilter.set('all');
    this.reviewStatusFilter.set('all');
  }
}
