import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ThemeSettingsService } from '../../../core/services/theme-settings.service';

export type ActiveTab = 'donations' | 'volunteers';
export type DonationStatus = 'Accepted' | 'Pending Review' | 'Closed';
export type ReceiverConfirmationStatus = 'Confirmed' | 'Pending';
export type VolunteerStage = 'Proposed' | 'Assigned' | 'Picked up' | 'Delivered' | 'Receiver confirmed';

export interface DonationOffer {
  id: string; // e.g. 'DON-2041'
  donorPseudonym: string; // e.g. 'Donor #2041' (no PII)
  itemName: string;
  quantity: number;
  unit: string;
  district: string;
  targetDestination: string;
  status: DonationStatus;
  receiverConfirmation: ReceiverConfirmationStatus;
  offeredAt: string;
  notes: string;
}

export interface VolunteerAssignment {
  id: string; // e.g. 'ASG-3078'
  linkedDonationId: string; // e.g. 'DON-2041'
  itemName: string;
  totalQuantity: number;
  confirmedReceivedQuantity: number;
  unit: string;
  district: string;
  targetDestination: string;
  volunteerTeamPseudonym: string; // e.g. 'Volunteer Team #04'
  currentStage: VolunteerStage;
  receiverConfirmationState: 'Receiver confirmation pending' | 'Partial confirmation' | 'Confirmed Received' | 'Pending';
  plannedPickup: string;
  plannedDelivery: string;
  notes: string;
}

@Component({
  selector: 'app-donors-volunteers',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './donors-volunteers.component.html',
  styleUrl: './donors-volunteers.component.css',
})
export class DonorsVolunteersComponent {
  readonly themeService = inject(ThemeSettingsService);

  // Tab State: 'donations' | 'volunteers'
  readonly activeTab = signal<ActiveTab>('donations');

  // Full-Page Detail View States
  readonly isDonationDetailView = signal<boolean>(false);
  readonly isVolunteerDetailView = signal<boolean>(false);

  // Backward compatibility alias for modal/dialog checks
  readonly isDetailDialogOpen = computed(() => this.isDonationDetailView() || this.isVolunteerDetailView());

  private savedScrollPosition = 0;
  private lastTriggerElement: HTMLElement | null = null;

  readonly allDonations = signal<DonationOffer[]>([]);

  readonly allAssignments = signal<VolunteerAssignment[]>([]);

  // Donation Tab Filters & Sorting
  readonly donationSearch = signal<string>('');
  readonly donationStatusFilter = signal<string>('all');
  readonly donationSortColumn = signal<'id' | 'itemName' | 'quantity' | 'district' | 'status'>('id');
  readonly donationSortDirection = signal<'asc' | 'desc'>('asc');

  // Volunteer Tab Filters & Sorting
  readonly volunteerSearch = signal<string>('');
  readonly volunteerStageFilter = signal<string>('all');
  readonly volunteerSortColumn = signal<'id' | 'itemName' | 'totalQuantity' | 'district' | 'currentStage'>('id');
  readonly volunteerSortDirection = signal<'asc' | 'desc'>('asc');

  // Selected Records for Details Panel
  readonly selectedDonationId = signal<string>('');
  readonly selectedAssignmentId = signal<string>('');

  // Derived KPI Counts for Donation Offers
  readonly totalDonationsCount = computed(() => this.allDonations().length);
  readonly acceptedDonationsCount = computed(
    () => this.allDonations().filter((d) => d.status === 'Accepted').length
  );
  readonly pendingReviewDonationsCount = computed(
    () => this.allDonations().filter((d) => d.status === 'Pending Review').length
  );
  readonly closedDonationsCount = computed(
    () => this.allDonations().filter((d) => d.status === 'Closed').length
  );

  // Derived KPI Counts for Volunteer Assignments
  readonly totalAssignmentsCount = computed(() => this.allAssignments().length);
  readonly inProgressAssignmentsCount = computed(
    () =>
      this.allAssignments().filter(
        (a) => a.currentStage === 'Assigned' || a.currentStage === 'Picked up' || a.currentStage === 'Delivered'
      ).length
  );
  readonly pendingConfirmationAssignmentsCount = computed(
    () =>
      this.allAssignments().filter(
        (a) => a.receiverConfirmationState === 'Receiver confirmation pending' || a.receiverConfirmationState === 'Partial confirmation'
      ).length
  );
  readonly confirmedAssignmentsCount = computed(
    () => this.allAssignments().filter((a) => a.currentStage === 'Receiver confirmed').length
  );

  // Filtered Donations
  readonly filteredDonations = computed(() => {
    let list = this.allDonations();
    const query = this.donationSearch().trim().toLowerCase();

    if (query) {
      list = list.filter(
        (d) =>
          d.id.toLowerCase().includes(query) ||
          d.itemName.toLowerCase().includes(query) ||
          d.district.toLowerCase().includes(query) ||
          d.targetDestination.toLowerCase().includes(query)
      );
    }

    const status = this.donationStatusFilter();
    if (status !== 'all') {
      list = list.filter((d) => d.status === status);
    }

    return list;
  });

  // Sorted Donations
  readonly sortedDonations = computed(() => {
    const list = [...this.filteredDonations()];
    const col = this.donationSortColumn();
    const dir = this.donationSortDirection();

    return list.sort((a, b) => {
      if (col === 'id') {
        const numA = parseInt(a.id.replace(/\D/g, ''), 10) || 0;
        const numB = parseInt(b.id.replace(/\D/g, ''), 10) || 0;
        return dir === 'asc' ? numA - numB : numB - numA;
      }
      if (col === 'quantity') {
        return dir === 'asc' ? a.quantity - b.quantity : b.quantity - a.quantity;
      }
      const valA = a[col] || '';
      const valB = b[col] || '';
      const cmp = valA.localeCompare(valB, undefined, { sensitivity: 'base' });
      return dir === 'asc' ? cmp : -cmp;
    });
  });

  // Filtered Assignments
  readonly filteredAssignments = computed(() => {
    let list = this.allAssignments();
    const query = this.volunteerSearch().trim().toLowerCase();

    if (query) {
      list = list.filter(
        (a) =>
          a.id.toLowerCase().includes(query) ||
          a.linkedDonationId.toLowerCase().includes(query) ||
          a.itemName.toLowerCase().includes(query) ||
          a.district.toLowerCase().includes(query)
      );
    }

    const stage = this.volunteerStageFilter();
    if (stage !== 'all') {
      list = list.filter((a) => a.currentStage === stage);
    }

    return list;
  });

  // Sorted Assignments
  readonly sortedAssignments = computed(() => {
    const list = [...this.filteredAssignments()];
    const col = this.volunteerSortColumn();
    const dir = this.volunteerSortDirection();

    return list.sort((a, b) => {
      if (col === 'id') {
        const numA = parseInt(a.id.replace(/\D/g, ''), 10) || 0;
        const numB = parseInt(b.id.replace(/\D/g, ''), 10) || 0;
        return dir === 'asc' ? numA - numB : numB - numA;
      }
      if (col === 'totalQuantity') {
        return dir === 'asc' ? a.totalQuantity - b.totalQuantity : b.totalQuantity - a.totalQuantity;
      }
      const valA = a[col] || '';
      const valB = b[col] || '';
      const cmp = valA.localeCompare(valB, undefined, { sensitivity: 'base' });
      return dir === 'asc' ? cmp : -cmp;
    });
  });

  // Selected Donation Object
  readonly selectedDonation = computed(() => {
    const list = this.sortedDonations();
    const id = this.selectedDonationId();
    const found = list.find((d) => d.id === id);
    if (found) {
      return found;
    }
    return list.length > 0 ? list[0] : null;
  });

  // Selected Assignment Object
  readonly selectedAssignment = computed(() => {
    const list = this.sortedAssignments();
    const id = this.selectedAssignmentId();
    const found = list.find((a) => a.id === id);
    if (found) {
      return found;
    }
    return list.length > 0 ? list[0] : null;
  });

  readonly currentDonationIndex = computed(() => {
    const list = this.sortedDonations();
    const currentId = this.selectedDonationId();
    return list.findIndex((d) => d.id === currentId);
  });
  readonly canNavigatePreviousDonation = computed(() => this.currentDonationIndex() > 0);
  readonly canNavigateNextDonation = computed(() => {
    const idx = this.currentDonationIndex();
    const list = this.sortedDonations();
    return idx >= 0 && idx < list.length - 1;
  });

  readonly currentAssignmentIndex = computed(() => {
    const list = this.sortedAssignments();
    const currentId = this.selectedAssignmentId();
    return list.findIndex((a) => a.id === currentId);
  });
  readonly canNavigatePreviousAssignment = computed(() => this.currentAssignmentIndex() > 0);
  readonly canNavigateNextAssignment = computed(() => {
    const idx = this.currentAssignmentIndex();
    const list = this.sortedAssignments();
    return idx >= 0 && idx < list.length - 1;
  });

  toggleDonationSort(column: 'id' | 'itemName' | 'quantity' | 'district' | 'status'): void {
    if (this.donationSortColumn() === column) {
      this.donationSortDirection.set(this.donationSortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.donationSortColumn.set(column);
      this.donationSortDirection.set('asc');
    }
  }

  toggleVolunteerSort(column: 'id' | 'itemName' | 'totalQuantity' | 'district' | 'currentStage'): void {
    if (this.volunteerSortColumn() === column) {
      this.volunteerSortDirection.set(this.volunteerSortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.volunteerSortColumn.set(column);
      this.volunteerSortDirection.set('asc');
    }
  }

  // Stage Progression Array for 5-stage stepper
  readonly workflowStages: VolunteerStage[] = [
    'Proposed',
    'Assigned',
    'Picked up',
    'Delivered',
    'Receiver confirmed',
  ];

  isStageCompletedOrActive(currentStage: VolunteerStage, checkStage: VolunteerStage): boolean {
    const stageOrder: Record<VolunteerStage, number> = {
      Proposed: 1,
      Assigned: 2,
      'Picked up': 3,
      Delivered: 4,
      'Receiver confirmed': 5,
    };
    return stageOrder[currentStage] >= stageOrder[checkStage];
  }

  isStageCompleted(currentStage: VolunteerStage, checkStage: VolunteerStage): boolean {
    const stageOrder: Record<VolunteerStage, number> = {
      Proposed: 1,
      Assigned: 2,
      'Picked up': 3,
      Delivered: 4,
      'Receiver confirmed': 5,
    };
    return stageOrder[currentStage] > stageOrder[checkStage];
  }

  // Action methods
  setTab(tab: ActiveTab): void {
    this.activeTab.set(tab);
    this.isDonationDetailView.set(false);
    this.isVolunteerDetailView.set(false);
  }

  openDonationDetails(id: string, triggerBtn?: HTMLElement | EventTarget | null): void {
    if (typeof window !== 'undefined') {
      this.savedScrollPosition = window.scrollY;
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    if (triggerBtn instanceof HTMLElement) {
      this.lastTriggerElement = triggerBtn;
    }
    this.selectedDonationId.set(id);
    this.isDonationDetailView.set(true);

    setTimeout(() => {
      const heading = document.getElementById('donation-details-heading');
      if (heading) {
        heading.focus();
      }
    }, 50);
  }

  backToDonationsList(): void {
    this.isDonationDetailView.set(false);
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

  selectPreviousDonation(): void {
    const list = this.filteredDonations();
    const currentId = this.selectedDonationId();
    const idx = list.findIndex(d => d.id === currentId);
    if (idx > 0) {
      this.selectedDonationId.set(list[idx - 1].id);
    }
  }

  selectNextDonation(): void {
    const list = this.filteredDonations();
    const currentId = this.selectedDonationId();
    const idx = list.findIndex(d => d.id === currentId);
    if (idx >= 0 && idx < list.length - 1) {
      this.selectedDonationId.set(list[idx + 1].id);
    }
  }

  selectDonation(id: string): void {
    this.openDonationDetails(id);
  }

  openAssignmentDetails(id: string, triggerBtn?: HTMLElement | EventTarget | null): void {
    if (typeof window !== 'undefined') {
      this.savedScrollPosition = window.scrollY;
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    if (triggerBtn instanceof HTMLElement) {
      this.lastTriggerElement = triggerBtn;
    }
    this.selectedAssignmentId.set(id);
    this.isVolunteerDetailView.set(true);

    setTimeout(() => {
      const heading = document.getElementById('assignment-details-heading');
      if (heading) {
        heading.focus();
      }
    }, 50);
  }

  backToAssignmentsList(): void {
    this.isVolunteerDetailView.set(false);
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

  selectPreviousAssignment(): void {
    const list = this.filteredAssignments();
    const currentId = this.selectedAssignmentId();
    const idx = list.findIndex(a => a.id === currentId);
    if (idx > 0) {
      this.selectedAssignmentId.set(list[idx - 1].id);
    }
  }

  selectNextAssignment(): void {
    const list = this.filteredAssignments();
    const currentId = this.selectedAssignmentId();
    const idx = list.findIndex(a => a.id === currentId);
    if (idx >= 0 && idx < list.length - 1) {
      this.selectedAssignmentId.set(list[idx + 1].id);
    }
  }

  selectAssignment(id: string): void {
    this.openAssignmentDetails(id);
  }

  onDonationSearch(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.donationSearch.set(target.value);
  }

  onDonationStatusFilter(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.donationStatusFilter.set(target.value);
  }

  clearDonationFilters(): void {
    this.donationSearch.set('');
    this.donationStatusFilter.set('all');
  }

  onVolunteerSearch(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.volunteerSearch.set(target.value);
  }

  onVolunteerStageFilter(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.volunteerStageFilter.set(target.value);
  }

  clearVolunteerFilters(): void {
    this.volunteerSearch.set('');
    this.volunteerStageFilter.set('all');
  }
}
