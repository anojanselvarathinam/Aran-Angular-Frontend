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

export type DonationStatus = 'Accepted' | 'Pending Review' | 'Closed';
export type ReceiverConfirmationStatus = 'Confirmed' | 'Pending';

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

  // Full-Page Detail View State
  readonly isDonationDetailView = signal<boolean>(false);

  // Backward compatibility alias for modal/dialog checks
  readonly isDetailDialogOpen = computed(() => this.isDonationDetailView());

  private savedScrollPosition = 0;
  private lastTriggerElement: HTMLElement | null = null;

  // Never pre-filled: live mode shows only server records, demo fixtures are loaded in demo mode only.
  readonly allDonations = signal<DonationOffer[]>([]);
  readonly isLiveData = signal(false);
  readonly donationLoadState = signal<AdminLoadState>('loading');
  readonly donationLoadError = signal<string | null>(null);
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

  // Donation Filters & Sorting
  readonly donationSearch = signal<string>('');
  readonly donationStatusFilter = signal<string>('all');
  readonly donationSortColumn = signal<'id' | 'itemName' | 'quantity' | 'district' | 'status'>('id');
  readonly donationSortDirection = signal<'asc' | 'desc'>('asc');

  // Selected Record for Details Panel
  readonly selectedDonationId = signal<string>('');

  // Derived KPI Counts for Donation Offers
  // Live counts are null until the list has loaded, so a failed request is never shown as zero.
  readonly totalDonationsCount = computed(() =>
    this.isLiveData() && this.donationLoadState() !== 'loaded' ? null : this.allDonations().length
  );
  readonly acceptedDonationsCount = computed(() => this.donationCount('Accepted'));
  readonly pendingReviewDonationsCount = computed(() => this.donationCount('Pending Review'));
  readonly closedDonationsCount = computed(() => this.donationCount('Closed'));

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

  private donationCount(status: DonationStatus): number | null {
    if (this.isLiveData() && this.donationLoadState() !== 'loaded') return null;
    return this.allDonations().filter((d) => d.status === status).length;
  }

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

  toggleDonationSort(column: 'id' | 'itemName' | 'quantity' | 'district' | 'status'): void {
    if (this.donationSortColumn() === column) {
      this.donationSortDirection.set(this.donationSortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.donationSortColumn.set(column);
      this.donationSortDirection.set('asc');
    }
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
    const idx = list.findIndex((d) => d.id === currentId);
    if (idx > 0) {
      this.selectedDonationId.set(list[idx - 1].id);
    }
  }

  selectNextDonation(): void {
    const list = this.filteredDonations();
    const currentId = this.selectedDonationId();
    const idx = list.findIndex((d) => d.id === currentId);
    if (idx >= 0 && idx < list.length - 1) {
      this.selectedDonationId.set(list[idx + 1].id);
    }
  }

  selectDonation(id: string): void {
    this.openDonationDetails(id);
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
}
