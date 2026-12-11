import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ThemeSettingsService } from '../../../core/services/theme-settings.service';
import { AdminLoadState, describeAdminHttpError } from '../../../core/services/admin-http-error';
import {
  DONATION_DELIVERY_METHODS,
  DONATION_STATUSES,
  enumName,
  humanizeEnum,
  RescueLinkAdminApi,
} from '../rescuelink-admin-api.service';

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
  /** Exact backend status label; absent for demo fixtures. */
  statusLabel?: string;
}

const DONATION_STATUS_GROUP: Record<(typeof DONATION_STATUSES)[number], DonationStatus> = {
  Pending: 'Pending Review',
  Accepted: 'Accepted',
  AwaitingReceipt: 'Accepted',
  PartiallyReceived: 'Accepted',
  Received: 'Accepted',
  Rejected: 'Closed',
  Withdrawn: 'Closed',
};

/**
 * Maps one DonationResponse. The admin API deliberately returns no donor identity or district,
 * so those fields say so instead of showing invented values.
 */
export function mapDonation(row: Record<string, unknown>): DonationOffer {
  const apiStatus = enumName(DONATION_STATUSES, row['status']);
  const method = enumName(DONATION_DELIVERY_METHODS, row['deliveryMethod']);
  const items = Array.isArray(row['items']) ? (row['items'] as Array<Record<string, unknown>>) : [];
  const units = [...new Set(items.map((item) => item['unitOfMeasurement']?.toString() ?? ''))];
  const sameUnit = units.length === 1;
  const firstName = items[0]?.['name']?.toString() || 'Unnamed item';
  const statusLabel = apiStatus ? humanizeEnum(apiStatus) : `Unknown status (${String(row['status'] ?? 'missing')})`;
  const methodLabel = method ? humanizeEnum(method) : 'Not recorded';
  const reliefRequestId = row['reliefRequestId']?.toString();
  return {
    id: String(row['id'] ?? ''),
    donorPseudonym: 'Identity protected',
    itemName: items.length === 0 ? 'No items listed' : items.length === 1 ? firstName : `${firstName} + ${items.length - 1} more`,
    // Quantities are only added up when every line uses the same unit.
    quantity: sameUnit ? items.reduce((sum, item) => sum + Number(item['quantity'] ?? 0), 0) : items.length,
    unit: sameUnit ? units[0] : 'item lines',
    district: 'Not recorded',
    targetDestination: reliefRequestId ? `Relief request ${reliefRequestId}` : `Delivery method: ${methodLabel}`,
    status: apiStatus ? DONATION_STATUS_GROUP[apiStatus] : 'Closed',
    receiverConfirmation: apiStatus === 'Received' ? 'Confirmed' : 'Pending',
    offeredAt: row['createdAtUtc']?.toString() ?? '',
    notes: `Server status: ${statusLabel}. Delivery method: ${methodLabel}.`,
    statusLabel,
  };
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
export class DonorsVolunteersComponent implements OnInit {
  readonly themeService = inject(ThemeSettingsService);
  private readonly api = inject(RescueLinkAdminApi);

  // Tab State: 'donations' | 'volunteers'
  readonly activeTab = signal<ActiveTab>('donations');

  // Full-Page Detail View States
  readonly isDonationDetailView = signal<boolean>(false);
  readonly isVolunteerDetailView = signal<boolean>(false);

  // Backward compatibility alias for modal/dialog checks
  readonly isDetailDialogOpen = computed(() => this.isDonationDetailView() || this.isVolunteerDetailView());

  private savedScrollPosition = 0;
  private lastTriggerElement: HTMLElement | null = null;

  // Never pre-filled: live mode shows only server records, demo fixtures are loaded in demo mode only.
  readonly allDonations = signal<DonationOffer[]>([]);
  readonly allAssignments = signal<VolunteerAssignment[]>([]);
  readonly isLiveData = signal(false);
  readonly donationLoadState = signal<AdminLoadState>('loading');
  readonly donationLoadError = signal<string | null>(null);
  /** No administrator endpoint lists volunteer assignments; volunteer task APIs are volunteer-only. */
  readonly volunteerDataAvailable = computed(() => !this.isLiveData());
  private loadGeneration = 0;

  ngOnInit(): void {
    if (!this.api.available) {
      this.donationLoadState.set('loaded');
      this.allDonations.set([
      { id: 'DON-2041', donorPseudonym: 'Donor #2041', itemName: 'Dry Ration Food Packs', quantity: 40, unit: 'packs', district: 'Colombo', targetDestination: 'Shelter A - Colombo', status: 'Accepted', receiverConfirmation: 'Pending', offeredAt: '2026-11-23', notes: 'Demo fixture' },
      { id: 'DON-2042', donorPseudonym: 'Donor #2042', itemName: 'Drinking Water', quantity: 100, unit: 'bottles', district: 'Galle', targetDestination: 'Galle Relief Hub', status: 'Pending Review', receiverConfirmation: 'Pending', offeredAt: '2026-11-24', notes: 'Demo fixture' },
      { id: 'DON-2043', donorPseudonym: 'Donor #2043', itemName: 'First Aid Medicine Packs', quantity: 25, unit: 'packs', district: 'Kandy', targetDestination: 'Peradeniya Community Health Post', status: 'Accepted', receiverConfirmation: 'Confirmed', offeredAt: '2026-11-25', notes: 'Demo fixture' },
      { id: 'DON-2044', donorPseudonym: 'Donor #2044', itemName: 'Blankets', quantity: 50, unit: 'pieces', district: 'Jaffna', targetDestination: 'Jaffna Relief Hub', status: 'Accepted', receiverConfirmation: 'Pending', offeredAt: '2026-11-26', notes: 'Demo fixture' },
      { id: 'DON-2045', donorPseudonym: 'Donor #2045', itemName: 'Tents', quantity: 10, unit: 'tents', district: 'Mullaitivu', targetDestination: 'Mullaitivu Relief Hub', status: 'Closed', receiverConfirmation: 'Confirmed', offeredAt: '2026-11-27', notes: 'Demo fixture' },
      ]);
      this.allAssignments.set([
      { id: 'ASG-3078', linkedDonationId: 'DON-2041', itemName: 'Dry Ration Food Packs', totalQuantity: 40, confirmedReceivedQuantity: 0, unit: 'packs', district: 'Colombo', targetDestination: 'Shelter A - Colombo', volunteerTeamPseudonym: 'Volunteer Team #04', currentStage: 'Delivered', receiverConfirmationState: 'Receiver confirmation pending', plannedPickup: '2026-11-24', plannedDelivery: '2026-11-24', notes: 'Demo fixture' },
      { id: 'ASG-3079', linkedDonationId: 'DON-2042', itemName: 'Drinking Water', totalQuantity: 100, confirmedReceivedQuantity: 60, unit: 'bottles', district: 'Galle', targetDestination: 'Galle Relief Hub', volunteerTeamPseudonym: 'Volunteer Team #02', currentStage: 'Delivered', receiverConfirmationState: 'Partial confirmation', plannedPickup: '2026-11-25', plannedDelivery: '2026-11-25', notes: 'Demo fixture' },
      { id: 'ASG-3080', linkedDonationId: 'DON-2043', itemName: 'First Aid Medicine Packs', totalQuantity: 25, confirmedReceivedQuantity: 25, unit: 'packs', district: 'Kandy', targetDestination: 'Peradeniya Community Health Post', volunteerTeamPseudonym: 'Volunteer Team #06', currentStage: 'Receiver confirmed', receiverConfirmationState: 'Confirmed Received', plannedPickup: '2026-11-26', plannedDelivery: '2026-11-26', notes: 'Demo fixture' },
      { id: 'ASG-3081', linkedDonationId: 'DON-2044', itemName: 'Blankets', totalQuantity: 50, confirmedReceivedQuantity: 50, unit: 'pieces', district: 'Jaffna', targetDestination: 'Jaffna Relief Hub', volunteerTeamPseudonym: 'Volunteer Team #07', currentStage: 'Assigned', receiverConfirmationState: 'Receiver confirmation pending', plannedPickup: '2026-11-27', plannedDelivery: '2026-11-28', notes: 'Demo fixture' },
      ]);
      return;
    }
    this.isLiveData.set(true);
    this.loadDonations();
  }

  loadDonations(): void {
    if (!this.api.available) return;
    const generation = ++this.loadGeneration;
    this.donationLoadState.set('loading');
    this.donationLoadError.set(null);
    this.api.donations().subscribe({
      next: (rows) => {
        if (generation !== this.loadGeneration) return;
        this.allDonations.set(rows.map(mapDonation));
        this.donationLoadState.set('loaded');
      },
      error: (error) => {
        if (generation !== this.loadGeneration) return;
        this.allDonations.set([]);
        this.donationLoadError.set(describeAdminHttpError(error, 'load donation offers'));
        this.donationLoadState.set('error');
      },
    });
  }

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
  // Live counts are null until the list has loaded, so a failed request is never shown as zero.
  readonly totalDonationsCount = computed(() =>
    this.isLiveData() && this.donationLoadState() !== 'loaded' ? null : this.allDonations().length
  );
  readonly acceptedDonationsCount = computed(
    () => this.donationCount('Accepted')
  );
  readonly pendingReviewDonationsCount = computed(
    () => this.donationCount('Pending Review')
  );
  readonly closedDonationsCount = computed(
    () => this.donationCount('Closed')
  );

  // Derived KPI Counts for Volunteer Assignments
  readonly donationEmptyTitle = computed(() => {
    if (this.isLiveData() && this.donationLoadState() === 'loading') return 'Loading donation offers…';
    if (this.isLiveData() && this.donationLoadState() === 'error') return 'Donation offers could not be loaded';
    return this.allDonations().length === 0 ? 'No donation offers available' : 'No donation offers match your criteria';
  });
  readonly donationEmptyBody = computed(() => {
    if (this.isLiveData() && this.donationLoadState() !== 'loaded') return 'No records are shown until the server responds.';
    return this.allDonations().length === 0
      ? 'There are currently no donation offers recorded.'
      : 'Try adjusting your search query or donation status filter.';
  });
  readonly volunteerEmptyTitle = computed(() => {
    if (!this.volunteerDataAvailable()) return 'Volunteer assignments unavailable';
    return this.allAssignments().length === 0 ? 'No volunteer assignments available' : 'No volunteer assignments match your criteria';
  });
  readonly volunteerEmptyBody = computed(() => {
    if (!this.volunteerDataAvailable()) return 'The backend does not provide an administrator listing of volunteer assignments.';
    return this.allAssignments().length === 0
      ? 'There are currently no volunteer assignments recorded.'
      : 'Try adjusting your search query or assignment stage filter.';
  });

  private donationCount(status: DonationStatus): number | null {
    if (this.isLiveData() && this.donationLoadState() !== 'loaded') return null;
    return this.allDonations().filter((d) => d.status === status).length;
  }

  readonly totalAssignmentsCount = computed(() => (this.volunteerDataAvailable() ? this.allAssignments().length : null));
  readonly inProgressAssignmentsCount = computed(
    () =>
      !this.volunteerDataAvailable() ? null : this.allAssignments().filter(
        (a) => a.currentStage === 'Assigned' || a.currentStage === 'Picked up' || a.currentStage === 'Delivered'
      ).length
  );
  readonly pendingConfirmationAssignmentsCount = computed(
    () =>
      !this.volunteerDataAvailable() ? null : this.allAssignments().filter(
        (a) => a.receiverConfirmationState === 'Receiver confirmation pending' || a.receiverConfirmationState === 'Partial confirmation'
      ).length
  );
  readonly confirmedAssignmentsCount = computed(
    () => !this.volunteerDataAvailable() ? null : this.allAssignments().filter((a) => a.currentStage === 'Receiver confirmed').length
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
