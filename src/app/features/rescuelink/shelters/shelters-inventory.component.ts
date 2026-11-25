import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

export type ActiveTab = 'shelters' | 'inventory';
export type ShelterVerificationState = 'Verified' | 'Pending Review' | 'Unverified';

export interface ShelterRecord {
  id: string; // e.g. 'SHL-001'
  name: string; // e.g. 'Shelter A'
  district: string; // e.g. 'Colombo'
  shelterType: string; // e.g. 'Temporary Evacuation Center'
  reportedCapacity: number; // e.g. 250
  reportedOccupancy: number | null; // e.g. 190 or null for unknown
  source: string; // e.g. 'Field Volunteer Lead'
  verificationState: ShelterVerificationState;
  lastUpdatedAt: string; // e.g. '25 mins ago' or '48 hours ago'
  isStale: boolean; // true if report is outdated
  notes: string;
}

export interface InventoryItem {
  id: string; // e.g. 'INV-101'
  itemName: string; // e.g. 'Dry Ration Food Packs'
  unit: string; // e.g. 'packs'
  locationName: string; // e.g. 'Colombo Central Depot'
  district: string; // e.g. 'Colombo'
  onHand: number;
  reserved: number;
  minimumThreshold: number; // for low stock threshold
  notes: string;
}

export interface PendingInboundHandover {
  inboundRef: string; // 'DON-2041'
  linkedAssignmentId: string; // 'ASG-3078'
  itemName: string;
  quantity: number;
  unit: string;
  targetDestination: string;
  district: string;
  status: string;
  exclusionReason: string;
}

@Component({
  selector: 'app-shelters-inventory',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './shelters-inventory.component.html',
  styleUrl: './shelters-inventory.component.css',
})
export class SheltersInventoryComponent {
  // Tab State: 'shelters' | 'inventory'
  readonly activeTab = signal<ActiveTab>('shelters');

  // Full-Page Detail View States
  readonly isShelterDetailView = signal<boolean>(false);
  readonly isInventoryDetailView = signal<boolean>(false);
  readonly isDetailDialogOpen = computed(() => this.isShelterDetailView() || this.isInventoryDetailView());

  private savedScrollPosition = 0;
  private lastTriggerElement: HTMLElement | null = null;

  // Master Synthetic Shelters
  readonly allShelters = signal<ShelterRecord[]>([
    {
      id: 'SHL-001',
      name: 'Shelter A',
      district: 'Colombo',
      shelterType: 'Temporary Evacuation Center',
      reportedCapacity: 250,
      reportedOccupancy: 190,
      source: 'Field Volunteer Lead',
      verificationState: 'Verified',
      lastUpdatedAt: '25 mins ago',
      isStale: false,
      notes: 'Safe water supply, first aid post, and dry ration distribution operational. Periodic headcount.',
    },
    {
      id: 'SHL-002',
      name: 'Galle Coastal Shelter',
      district: 'Galle',
      shelterType: 'Community Vocational Hall',
      reportedCapacity: 150,
      reportedOccupancy: null, // Occupancy unknown - must NEVER be treated as 0 or live vacancies
      source: 'Community Volunteer Report',
      verificationState: 'Pending Review',
      lastUpdatedAt: '1 hour ago',
      isStale: false,
      notes: 'Initial intake completed. Exact resident headcount unknown pending arrival of evening relief team.',
    },
    {
      id: 'SHL-003',
      name: 'Ratnapura Basin Shelter',
      district: 'Ratnapura',
      shelterType: 'Multi-purpose Civic Center',
      reportedCapacity: 300,
      reportedOccupancy: 210,
      source: 'District Intake Volunteer',
      verificationState: 'Verified',
      lastUpdatedAt: '48 hours ago', // Stale report
      isStale: true,
      notes: 'Last headcount recorded prior to regional road washouts. Telemetry link delayed; labeled stale.',
    },
    {
      id: 'SHL-004',
      name: 'Peradeniya Community Post',
      district: 'Kandy',
      shelterType: 'School Gymnasium',
      reportedCapacity: 100,
      reportedOccupancy: 45,
      source: 'Health Post Volunteer',
      verificationState: 'Verified',
      lastUpdatedAt: '40 mins ago',
      isStale: false,
      notes: 'Co-located with community clinic. Receiving families from surrounding hillside slopes.',
    },
    {
      id: 'SHL-005',
      name: 'Kalutara Evacuation Center',
      district: 'Kalutara',
      shelterType: 'Temple Grounds Hall',
      reportedCapacity: 80,
      reportedOccupancy: 60,
      source: 'Local Volunteer Coordinator',
      verificationState: 'Pending Review',
      lastUpdatedAt: '2 hours ago',
      isStale: false,
      notes: 'Intake ongoing. Family group registrations currently being compiled.',
    },
  ]);

  // Master Synthetic Inventory Items (Keep units separate!)
  readonly allInventory = signal<InventoryItem[]>([
    {
      id: 'INV-101',
      itemName: 'Dry Ration Food Packs',
      unit: 'packs',
      locationName: 'Colombo Central Depot',
      district: 'Colombo',
      onHand: 110,
      reserved: 40,
      minimumThreshold: 100,
      notes: 'Standard family emergency packs. 40 packs reserved for scheduled dispatch to Shelter A.',
    },
    {
      id: 'INV-102',
      itemName: 'Thermal Blankets',
      unit: 'blankets',
      locationName: 'Galle Relief Staging Area',
      district: 'Galle',
      onHand: 60,
      reserved: 60, // Zero available example where all on-hand stock is reserved!
      minimumThreshold: 50,
      notes: 'All 60 blankets on hand are committed to active assignment ASG-3081. 0 units available.',
    },
    {
      id: 'INV-103',
      itemName: 'Drinking Water (5L)',
      unit: 'bottles',
      locationName: 'Ratnapura Basin Shelter Depot',
      district: 'Ratnapura',
      onHand: 90,
      reserved: 20,
      minimumThreshold: 40,
      notes: 'Sealed 5-liter bottled drinking water. 20 bottles reserved for downstream health post.',
    },
    {
      id: 'INV-104',
      itemName: 'First Aid Medicine Packs',
      unit: 'packs',
      locationName: 'Peradeniya Community Store',
      district: 'Kandy',
      onHand: 35,
      reserved: 10,
      minimumThreshold: 40,
      notes: 'Basic trauma care and oral hydration packs. 10 reserved for mobile medical team.',
    },
    {
      id: 'INV-105',
      itemName: 'Sanitation Kits',
      unit: 'kits',
      locationName: 'Kalutara Evacuation Depot',
      district: 'Kalutara',
      onHand: 50,
      reserved: 15,
      minimumThreshold: 30,
      notes: 'Family hygiene packs. 15 reserved for upcoming flood shelter intake.',
    },
  ]);

  // Excluded Pending Inbound Handovers (DON-2041 must NOT be counted as received on hand stock)
  readonly pendingInboundHandovers = signal<PendingInboundHandover[]>([
    {
      inboundRef: 'DON-2041',
      linkedAssignmentId: 'ASG-3078',
      itemName: 'Dry Ration Food Packs',
      quantity: 40,
      unit: 'packs',
      targetDestination: 'Shelter A - Colombo',
      district: 'Colombo',
      status: 'Receiver confirmation pending',
      exclusionReason:
        'Donation offer DON-2041 delivered by volunteer team, but physical sign-off by shelter intake is pending. Excluded from on-hand inventory totals until confirmation is logged.',
    },
  ]);

  // Shelters Tab Filters, Sorting & Selection
  readonly shelterSearch = signal<string>('');
  readonly shelterDistrictFilter = signal<string>('all');
  readonly shelterSortColumn = signal<'id' | 'name' | 'district' | 'reportedCapacity' | 'verificationState'>('id');
  readonly shelterSortDirection = signal<'asc' | 'desc'>('asc');
  readonly selectedShelterId = signal<string>('SHL-001');

  // Inventory Tab Filters, Sorting & Selection
  readonly inventorySearch = signal<string>('');
  readonly inventoryDistrictFilter = signal<string>('all');
  readonly inventoryStockFilter = signal<string>('all'); // 'all' | 'available' | 'zero-available' | 'low-stock'
  readonly inventorySortColumn = signal<'id' | 'itemName' | 'locationName' | 'district' | 'onHand' | 'available'>('id');
  readonly inventorySortDirection = signal<'asc' | 'desc'>('asc');
  readonly selectedInventoryId = signal<string>('INV-101');

  // Derived KPI Counts for Shelters
  readonly totalSheltersCount = computed(() => this.allShelters().length);
  readonly verifiedSheltersCount = computed(
    () => this.allShelters().filter((s) => s.verificationState === 'Verified').length
  );
  readonly unknownOccupancyCount = computed(
    () => this.allShelters().filter((s) => s.reportedOccupancy === null).length
  );
  readonly staleReportsCount = computed(
    () => this.allShelters().filter((s) => s.isStale).length
  );

  // Derived KPI Counts for Inventory
  readonly totalInventoryCount = computed(() => this.allInventory().length);
  readonly itemsWithAvailableStockCount = computed(
    () => this.allInventory().filter((i) => this.calculateAvailable(i) > 0).length
  );
  readonly zeroAvailableItemsCount = computed(
    () => this.allInventory().filter((i) => this.calculateAvailable(i) === 0).length
  );
  readonly pendingInboundCount = computed(() => this.pendingInboundHandovers().length);

  // Unique Districts for Dropdowns
  readonly shelterDistricts = computed(() => {
    const set = new Set(this.allShelters().map((s) => s.district));
    return Array.from(set).sort();
  });

  readonly inventoryDistricts = computed(() => {
    const set = new Set(this.allInventory().map((i) => i.district));
    return Array.from(set).sort();
  });

  // Calculate Available Stock: On hand minus reserved per item & location
  calculateAvailable(item: InventoryItem): number {
    return Math.max(0, item.onHand - item.reserved);
  }

  // Filtered Shelters
  readonly filteredShelters = computed(() => {
    let list = this.allShelters();
    const query = this.shelterSearch().trim().toLowerCase();

    if (query) {
      list = list.filter(
        (s) =>
          s.id.toLowerCase().includes(query) ||
          s.name.toLowerCase().includes(query) ||
          s.district.toLowerCase().includes(query) ||
          s.shelterType.toLowerCase().includes(query)
      );
    }

    const district = this.shelterDistrictFilter();
    if (district !== 'all') {
      list = list.filter((s) => s.district === district);
    }

    return list;
  });

  readonly hasActiveShelterFilters = computed(() => !!this.shelterSearch().trim() || this.shelterDistrictFilter() !== 'all');

  // Sorted Shelters
  readonly sortedShelters = computed(() => {
    const list = [...this.filteredShelters()];
    const col = this.shelterSortColumn();
    const dir = this.shelterSortDirection();

    return list.sort((a, b) => {
      if (col === 'id') {
        const numA = parseInt(a.id.replace(/\D/g, ''), 10) || 0;
        const numB = parseInt(b.id.replace(/\D/g, ''), 10) || 0;
        return dir === 'asc' ? numA - numB : numB - numA;
      }
      if (col === 'reportedCapacity') {
        return dir === 'asc' ? a.reportedCapacity - b.reportedCapacity : b.reportedCapacity - a.reportedCapacity;
      }
      const valA = a[col] || '';
      const valB = b[col] || '';
      const cmp = valA.localeCompare(valB, undefined, { sensitivity: 'base' });
      return dir === 'asc' ? cmp : -cmp;
    });
  });

  // Filtered Inventory
  readonly filteredInventory = computed(() => {
    let list = this.allInventory();
    const query = this.inventorySearch().trim().toLowerCase();

    if (query) {
      list = list.filter(
        (i) =>
          i.id.toLowerCase().includes(query) ||
          i.itemName.toLowerCase().includes(query) ||
          i.locationName.toLowerCase().includes(query) ||
          i.district.toLowerCase().includes(query)
      );
    }

    const district = this.inventoryDistrictFilter();
    if (district !== 'all') {
      list = list.filter((i) => i.district === district);
    }

    const stock = this.inventoryStockFilter();
    if (stock === 'available') {
      list = list.filter((i) => this.calculateAvailable(i) > 0);
    } else if (stock === 'zero-available') {
      list = list.filter((i) => this.calculateAvailable(i) === 0);
    } else if (stock === 'low-stock') {
      list = list.filter((i) => this.calculateAvailable(i) < i.minimumThreshold);
    }

    return list;
  });

  readonly hasActiveInventoryFilters = computed(
    () => !!this.inventorySearch().trim() || this.inventoryDistrictFilter() !== 'all' || this.inventoryStockFilter() !== 'all'
  );

  // Sorted Inventory
  readonly sortedInventory = computed(() => {
    const list = [...this.filteredInventory()];
    const col = this.inventorySortColumn();
    const dir = this.inventorySortDirection();

    return list.sort((a, b) => {
      if (col === 'id') {
        const numA = parseInt(a.id.replace(/\D/g, ''), 10) || 0;
        const numB = parseInt(b.id.replace(/\D/g, ''), 10) || 0;
        return dir === 'asc' ? numA - numB : numB - numA;
      }
      if (col === 'onHand') {
        return dir === 'asc' ? a.onHand - b.onHand : b.onHand - a.onHand;
      }
      if (col === 'available') {
        const availA = this.calculateAvailable(a);
        const availB = this.calculateAvailable(b);
        return dir === 'asc' ? availA - availB : availB - availA;
      }
      const valA = a[col] || '';
      const valB = b[col] || '';
      const cmp = valA.localeCompare(valB, undefined, { sensitivity: 'base' });
      return dir === 'asc' ? cmp : -cmp;
    });
  });

  // Selected Shelter Record
  readonly selectedShelter = computed(() => {
    const list = this.sortedShelters();
    const id = this.selectedShelterId();
    const found = list.find((s) => s.id === id);
    if (found) {
      return found;
    }
    return list.length > 0 ? list[0] : null;
  });

  // Selected Inventory Item
  readonly selectedInventory = computed(() => {
    const list = this.sortedInventory();
    const id = this.selectedInventoryId();
    const found = list.find((i) => i.id === id);
    if (found) {
      return found;
    }
    return list.length > 0 ? list[0] : null;
  });

  readonly currentShelterIndex = computed(() => {
    const list = this.sortedShelters();
    const currentId = this.selectedShelterId();
    return list.findIndex((s) => s.id === currentId);
  });
  readonly canNavigatePreviousShelter = computed(() => this.currentShelterIndex() > 0);
  readonly canNavigateNextShelter = computed(() => {
    const idx = this.currentShelterIndex();
    const list = this.sortedShelters();
    return idx >= 0 && idx < list.length - 1;
  });

  readonly currentInventoryIndex = computed(() => {
    const list = this.sortedInventory();
    const currentId = this.selectedInventoryId();
    return list.findIndex((i) => i.id === currentId);
  });
  readonly canNavigatePreviousInventory = computed(() => this.currentInventoryIndex() > 0);
  readonly canNavigateNextInventory = computed(() => {
    const idx = this.currentInventoryIndex();
    const list = this.sortedInventory();
    return idx >= 0 && idx < list.length - 1;
  });

  toggleShelterSort(column: 'id' | 'name' | 'district' | 'reportedCapacity' | 'verificationState'): void {
    if (this.shelterSortColumn() === column) {
      this.shelterSortDirection.set(this.shelterSortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.shelterSortColumn.set(column);
      this.shelterSortDirection.set('asc');
    }
  }

  toggleInventorySort(column: 'id' | 'itemName' | 'locationName' | 'district' | 'onHand' | 'available'): void {
    if (this.inventorySortColumn() === column) {
      this.inventorySortDirection.set(this.inventorySortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.inventorySortColumn.set(column);
      this.inventorySortDirection.set('asc');
    }
  }

  // Action Methods
  setTab(tab: ActiveTab): void {
    this.activeTab.set(tab);
    this.isShelterDetailView.set(false);
    this.isInventoryDetailView.set(false);
  }

  openShelterDetails(id: string, triggerBtn?: HTMLElement | EventTarget | null): void {
    if (typeof window !== 'undefined') {
      this.savedScrollPosition = window.scrollY;
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    if (triggerBtn instanceof HTMLElement) {
      this.lastTriggerElement = triggerBtn;
    }
    this.selectedShelterId.set(id);
    this.isShelterDetailView.set(true);

    setTimeout(() => {
      const heading = document.getElementById('shelter-details-heading');
      if (heading) {
        heading.focus();
      }
    }, 50);
  }

  backToSheltersList(): void {
    this.isShelterDetailView.set(false);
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

  selectPreviousShelter(): void {
    const list = this.sortedShelters();
    const currentId = this.selectedShelterId();
    const idx = list.findIndex(s => s.id === currentId);
    if (idx > 0) {
      this.selectedShelterId.set(list[idx - 1].id);
    }
  }

  selectNextShelter(): void {
    const list = this.sortedShelters();
    const currentId = this.selectedShelterId();
    const idx = list.findIndex(s => s.id === currentId);
    if (idx >= 0 && idx < list.length - 1) {
      this.selectedShelterId.set(list[idx + 1].id);
    }
  }

  selectShelter(id: string): void {
    this.openShelterDetails(id);
  }

  openInventoryDetails(id: string, triggerBtn?: HTMLElement | EventTarget | null): void {
    if (typeof window !== 'undefined') {
      this.savedScrollPosition = window.scrollY;
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    if (triggerBtn instanceof HTMLElement) {
      this.lastTriggerElement = triggerBtn;
    }
    this.selectedInventoryId.set(id);
    this.isInventoryDetailView.set(true);

    setTimeout(() => {
      const heading = document.getElementById('inventory-details-heading');
      if (heading) {
        heading.focus();
      }
    }, 50);
  }

  backToInventoryList(): void {
    this.isInventoryDetailView.set(false);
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

  selectPreviousInventory(): void {
    const list = this.sortedInventory();
    const currentId = this.selectedInventoryId();
    const idx = list.findIndex(i => i.id === currentId);
    if (idx > 0) {
      this.selectedInventoryId.set(list[idx - 1].id);
    }
  }

  selectNextInventory(): void {
    const list = this.sortedInventory();
    const currentId = this.selectedInventoryId();
    const idx = list.findIndex(i => i.id === currentId);
    if (idx >= 0 && idx < list.length - 1) {
      this.selectedInventoryId.set(list[idx + 1].id);
    }
  }

  selectInventory(id: string): void {
    this.openInventoryDetails(id);
  }

  onShelterSearch(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.shelterSearch.set(target.value);
  }

  onShelterDistrictFilter(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.shelterDistrictFilter.set(target.value);
  }

  clearShelterFilters(): void {
    this.shelterSearch.set('');
    this.shelterDistrictFilter.set('all');
  }

  onInventorySearch(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.inventorySearch.set(target.value);
  }

  onInventoryDistrictFilter(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.inventoryDistrictFilter.set(target.value);
  }

  onInventoryStockFilter(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.inventoryStockFilter.set(target.value);
  }

  clearInventoryFilters(): void {
    this.inventorySearch.set('');
    this.inventoryDistrictFilter.set('all');
    this.inventoryStockFilter.set('all');
  }
}
