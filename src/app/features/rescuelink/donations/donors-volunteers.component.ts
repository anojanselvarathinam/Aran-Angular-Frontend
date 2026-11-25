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

  // Master Synthetic Donation Offers (DON-2041 matches Relief Requests: 40 food packs, Shelter A, pending confirmation)
  readonly allDonations = signal<DonationOffer[]>([
    {
      id: 'DON-2041',
      donorPseudonym: 'Donor #2041',
      itemName: 'Dry Ration Food Packs',
      quantity: 40,
      unit: 'packs',
      district: 'Colombo',
      targetDestination: 'Shelter A - Colombo',
      status: 'Accepted',
      receiverConfirmation: 'Pending',
      offeredAt: 'Today, 09:10 AM',
      notes: 'Essential food packs for displaced residents at Shelter A. Handover in transit.',
    },
    {
      id: 'DON-2042',
      donorPseudonym: 'Donor #2042',
      itemName: 'Thermal Blankets',
      quantity: 20,
      unit: 'blankets',
      district: 'Galle',
      targetDestination: 'Galle Coastal Shelter',
      status: 'Pending Review',
      receiverConfirmation: 'Pending',
      offeredAt: 'Today, 08:45 AM',
      notes: 'Offered by local community group. Intake review pending volunteer route availability.',
    },
    {
      id: 'DON-2043',
      donorPseudonym: 'Donor #2043',
      itemName: 'First Aid Medicine Packs',
      quantity: 5,
      unit: 'packs',
      district: 'Kandy',
      targetDestination: 'Peradeniya Community Health Post',
      status: 'Accepted',
      receiverConfirmation: 'Confirmed',
      offeredAt: 'Yesterday, 03:20 PM',
      notes: 'All 5 medicine packs delivered and physical receipt confirmed by health post representative.',
    },
    {
      id: 'DON-2044',
      donorPseudonym: 'Donor #2044',
      itemName: 'Drinking Water (5L)',
      quantity: 50,
      unit: 'bottles',
      district: 'Ratnapura',
      targetDestination: 'Ratnapura Basin Shelter',
      status: 'Accepted',
      receiverConfirmation: 'Pending',
      offeredAt: 'Yesterday, 11:30 AM',
      notes: 'Bottled water consignment offered. Delivery coordination underway.',
    },
    {
      id: 'DON-2045',
      donorPseudonym: 'Donor #2045',
      itemName: 'Sanitation Kits',
      quantity: 15,
      unit: 'kits',
      district: 'Kalutara',
      targetDestination: 'Kalutara Evacuation Center',
      status: 'Closed',
      receiverConfirmation: 'Pending',
      offeredAt: 'Yesterday, 09:00 AM',
      notes: 'Closed: Shelter reached category capacity. Stock redirected to regional intake depot.',
    },
  ]);

  // Master Synthetic Volunteer Assignments (ASG-3078 linked to DON-2041, Delivered · Receiver confirmation pending)
  readonly allAssignments = signal<VolunteerAssignment[]>([
    {
      id: 'ASG-3078',
      linkedDonationId: 'DON-2041',
      itemName: 'Dry Ration Food Packs',
      totalQuantity: 40,
      confirmedReceivedQuantity: 0,
      unit: 'packs',
      district: 'Colombo',
      targetDestination: 'Shelter A - Colombo',
      volunteerTeamPseudonym: 'Volunteer Team #04',
      currentStage: 'Delivered',
      receiverConfirmationState: 'Receiver confirmation pending',
      plannedPickup: 'Today, 02:00 PM',
      plannedDelivery: 'Today, 04:00 PM',
      notes:
        '40 food packs unloaded at shelter intake point. Physical verification by shelter volunteer pending. Excluded from confirmed receipts until confirmed.',
    },
    {
      id: 'ASG-3079',
      linkedDonationId: 'DON-2044',
      itemName: 'Drinking Water (5L)',
      totalQuantity: 50,
      confirmedReceivedQuantity: 30,
      unit: 'bottles',
      district: 'Ratnapura',
      targetDestination: 'Ratnapura Basin Shelter',
      volunteerTeamPseudonym: 'Volunteer Team #08',
      currentStage: 'Picked up',
      receiverConfirmationState: 'Partial confirmation',
      plannedPickup: 'Yesterday, 01:00 PM',
      plannedDelivery: 'Today, 11:00 AM',
      notes:
        'Partial receipt verified: 30 of 50 bottles confirmed received on site. Second vehicle scheduled with remaining 20 bottles.',
    },
    {
      id: 'ASG-3080',
      linkedDonationId: 'DON-2043',
      itemName: 'First Aid Medicine Packs',
      totalQuantity: 5,
      confirmedReceivedQuantity: 5,
      unit: 'packs',
      district: 'Kandy',
      targetDestination: 'Peradeniya Community Health Post',
      volunteerTeamPseudonym: 'Volunteer Team #02',
      currentStage: 'Receiver confirmed',
      receiverConfirmationState: 'Confirmed Received',
      plannedPickup: 'Yesterday, 02:30 PM',
      plannedDelivery: 'Yesterday, 04:30 PM',
      notes: 'Completed and verified. Full consignment confirmed received on site.',
    },
    {
      id: 'ASG-3081',
      linkedDonationId: 'DON-2042',
      itemName: 'Thermal Blankets',
      totalQuantity: 20,
      confirmedReceivedQuantity: 0,
      unit: 'blankets',
      district: 'Galle',
      targetDestination: 'Galle Coastal Shelter',
      volunteerTeamPseudonym: 'Volunteer Team #06',
      currentStage: 'Assigned',
      receiverConfirmationState: 'Pending',
      plannedPickup: 'Tomorrow, 09:00 AM',
      plannedDelivery: 'Tomorrow, 12:00 PM',
      notes: 'Driver assigned for morning collection from donor depot.',
    },
  ]);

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
  readonly selectedDonationId = signal<string>('DON-2041');
  readonly selectedAssignmentId = signal<string>('ASG-3078');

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
