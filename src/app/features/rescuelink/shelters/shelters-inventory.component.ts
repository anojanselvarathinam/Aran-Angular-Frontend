import { Component, computed, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { API_BASE } from '../../../core/config/api.config';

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
  latitude?: number;
  longitude?: number;
  address?: string;
  sourceAttribution?: string;
  availablePlaces?: number;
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
export class SheltersInventoryComponent implements OnInit {
  private readonly http = inject(HttpClient, { optional: true });
  readonly shelterLoading = signal(false);
  readonly shelterLoadError = signal<string | null>(null);
  readonly shelterSaveMessage = signal<string | null>(null);
  readonly shelterEditorOpen = signal(false);
  readonly editingShelterId = signal<string | null>(null);
  readonly shelterForm = signal({
    name: '',
    address: '',
    latitude: 7.8731,
    longitude: 80.7718,
    capacity: 0,
    availablePlaces: 0,
    contactName: '',
    contactPhone: '',
    facilities: '',
    sourceAttribution: '',
    isVerified: false,
  });

  ngOnInit(): void {
    if (this.http) {
      this.isLiveData.set(false);
      this.loadShelters();
      return;
    }
    this.allShelters.set([
      { id: 'SHL-001', name: 'Shelter A', district: 'Colombo', shelterType: 'Temporary Evacuation Center', reportedCapacity: 250, reportedOccupancy: 190, source: 'Field Volunteer Lead', verificationState: 'Verified', lastUpdatedAt: '2026-11-20', isStale: false, notes: 'Demo fixture', latitude: 6.9271, longitude: 79.8612, address: 'Colombo', availablePlaces: 60 },
      { id: 'SHL-002', name: 'Jaffna Community Shelter', district: 'Jaffna', shelterType: 'Community Shelter', reportedCapacity: 180, reportedOccupancy: null, source: 'Field Volunteer Lead', verificationState: 'Verified', lastUpdatedAt: '2026-11-19', isStale: false, notes: 'Occupancy unknown', latitude: 9.6615, longitude: 80.0255, address: 'Jaffna', availablePlaces: 100 },
      { id: 'SHL-003', name: 'Badulla Temporary Centre', district: 'Badulla', shelterType: 'Temporary Evacuation Center', reportedCapacity: 120, reportedOccupancy: 110, source: 'Field Volunteer Lead', verificationState: 'Verified', lastUpdatedAt: '2026-10-20', isStale: true, notes: 'Stale report', latitude: 6.9897, longitude: 81.055, address: 'Badulla', availablePlaces: 10 },
      { id: 'SHL-004', name: 'Peradeniya Community Health Post', district: 'Kandy', shelterType: 'Public Shelter', reportedCapacity: 300, reportedOccupancy: 200, source: 'Field Volunteer Lead', verificationState: 'Pending Review', lastUpdatedAt: '2026-11-20', isStale: false, notes: 'Demo fixture', latitude: 7.2683, longitude: 80.595, address: 'Peradeniya', availablePlaces: 100 },
      { id: 'SHL-005', name: 'Galle Temporary Shelter', district: 'Galle', shelterType: 'Temporary Evacuation Center', reportedCapacity: 150, reportedOccupancy: 140, source: 'Field Volunteer Lead', verificationState: 'Unverified', lastUpdatedAt: '2026-11-21', isStale: false, notes: 'Demo fixture', latitude: 6.0329, longitude: 80.2168, address: 'Galle', availablePlaces: 10 },
    ]);
    this.allInventory.set([
      { id: 'INV-101', itemName: 'Dry Ration Food Packs', unit: 'packs', locationName: 'Colombo Central Depot', district: 'Colombo', onHand: 110, reserved: 40, minimumThreshold: 50, notes: 'Demo inventory fixture' },
      { id: 'INV-102', itemName: 'Blankets', unit: 'blankets', locationName: 'Galle Central Depot', district: 'Galle', onHand: 60, reserved: 60, minimumThreshold: 20, notes: 'Demo inventory fixture' },
      { id: 'INV-103', itemName: 'Drinking Water', unit: 'bottles', locationName: 'Mannar Central Depot', district: 'Mannar', onHand: 90, reserved: 20, minimumThreshold: 30, notes: 'Demo inventory fixture' },
      { id: 'INV-104', itemName: 'Medical Kits', unit: 'kits', locationName: 'Kandy Central Depot', district: 'Kandy', onHand: 40, reserved: 10, minimumThreshold: 10, notes: 'Demo inventory fixture' },
      { id: 'INV-105', itemName: 'Tents', unit: 'tents', locationName: 'Mullaitivu Central Depot', district: 'Mullaitivu', onHand: 20, reserved: 5, minimumThreshold: 5, notes: 'Demo inventory fixture' },
    ]);
    this.pendingInboundHandovers.set([
      { inboundRef: 'DON-2041', linkedAssignmentId: 'ASG-3078', itemName: 'Dry Ration Food Packs', quantity: 40, unit: 'packs', targetDestination: 'Colombo Central Depot', district: 'Colombo', status: 'Pending', exclusionReason: 'Excluded from on-hand inventory totals until confirmation is logged' },
    ]);
  }

  loadShelters(): void {
    if (!this.http) return;
    this.shelterLoading.set(true);
    this.shelterLoadError.set(null);
    this.http.get<any[]>(`${API_BASE}/rescuelink/shelters`).subscribe({
      next: rows => {
        this.isLiveData.set(true);
        this.allShelters.set(rows.map(row => ({
          id: row.id,
          name: row.name,
          district: row.address ?? 'Unknown district',
          shelterType: Array.isArray(row.facilities) && row.facilities.length
            ? row.facilities.join(', ') : 'Shelter',
          reportedCapacity: Number(row.capacity ?? 0),
          reportedOccupancy: null,
          source: row.sourceAttribution ?? 'Authoritative shelter record',
          verificationState: 'Verified',
          lastUpdatedAt: row.updatedAt ?? '',
          isStale: false,
          notes: '',
          latitude: Number(row.latitude),
          longitude: Number(row.longitude),
          address: row.address,
          sourceAttribution: row.sourceAttribution,
          availablePlaces: Number(row.availablePlaces ?? 0),
        })));
        this.shelterLoading.set(false);
      },
      error: () => {
        this.isLiveData.set(false);
        this.shelterLoadError.set('Shelter records could not be loaded.');
        this.shelterLoading.set(false);
      },
    });
  }

  openShelterEditor(shelter?: ShelterRecord): void {
    this.editingShelterId.set(shelter?.id ?? null);
    this.shelterForm.set({
      name: shelter?.name ?? '',
      address: shelter?.address ?? '',
      latitude: shelter?.latitude ?? 7.8731,
      longitude: shelter?.longitude ?? 80.7718,
      capacity: shelter?.reportedCapacity ?? 0,
      availablePlaces: shelter?.availablePlaces ?? 0,
      contactName: '',
      contactPhone: '',
      facilities: shelter?.shelterType === 'Shelter' ? '' : shelter?.shelterType ?? '',
      sourceAttribution: shelter?.sourceAttribution ?? '',
      isVerified: shelter?.verificationState === 'Verified',
    });
    this.shelterEditorOpen.set(true);
  }

  closeShelterEditor(): void {
    this.shelterEditorOpen.set(false);
  }

  updateShelterFormField(field: string, event: Event): void {
    const target = event.target as HTMLInputElement | HTMLSelectElement;
    const value = target.type === 'checkbox'
      ? (target as HTMLInputElement).checked
      : target.value;
    const current = this.shelterForm();
    this.shelterForm.set({ ...current, [field]: this.numericField(field)
      ? Number(value)
      : value });
  }

  private numericField(field: string): boolean {
    return ['latitude', 'longitude', 'capacity', 'availablePlaces'].includes(field);
  }

  saveShelter(): void {
    if (!this.http) return;
    const form = this.shelterForm();
    if (!form.name.trim() || !form.sourceAttribution.trim()
      || !Number.isFinite(form.latitude) || !Number.isFinite(form.longitude)
      || form.latitude < -90 || form.latitude > 90
      || form.longitude < -180 || form.longitude > 180
      || form.availablePlaces > form.capacity) {
      this.shelterSaveMessage.set('Check required fields and valid coordinates.');
      return;
    }
    const payload = {
      name: form.name.trim(),
      address: form.address.trim() || null,
      latitude: form.latitude,
      longitude: form.longitude,
      capacity: form.capacity,
      availablePlaces: form.availablePlaces,
      contactName: form.contactName.trim() || null,
      contactPhone: form.contactPhone.trim() || null,
      facilities: form.facilities.split(',').map(value => value.trim()).filter(Boolean),
      sourceAttribution: form.sourceAttribution.trim(),
      isVerified: form.isVerified,
    };
    const id = this.editingShelterId();
    const request = id
      ? this.http.put<any>(`${API_BASE}/rescuelink/admin/shelters/${id}`, payload)
      : this.http.post<any>(`${API_BASE}/rescuelink/admin/shelters`, payload);
    request.subscribe({
      next: () => {
        this.shelterSaveMessage.set('Shelter record saved.');
        this.shelterEditorOpen.set(false);
        this.loadShelters();
      },
      error: () => this.shelterSaveMessage.set('Shelter could not be saved.'),
    });
  }
  // Tab State: 'shelters' | 'inventory'
  readonly activeTab = signal<ActiveTab>('shelters');

  // Full-Page Detail View States
  readonly isShelterDetailView = signal<boolean>(false);
  readonly isInventoryDetailView = signal<boolean>(false);
  readonly isDetailDialogOpen = computed(() => this.isShelterDetailView() || this.isInventoryDetailView());

  private savedScrollPosition = 0;
  private lastTriggerElement: HTMLElement | null = null;

  readonly allShelters = signal<ShelterRecord[]>([
    { id: 'SHL-001', name: 'Shelter A', district: 'Colombo', shelterType: 'Temporary Evacuation Center', reportedCapacity: 250, reportedOccupancy: 190, source: 'Field Volunteer Lead', verificationState: 'Verified', lastUpdatedAt: '2026-11-20', isStale: false, notes: 'Demo fixture', latitude: 6.9271, longitude: 79.8612, address: 'Colombo', availablePlaces: 60 },
    { id: 'SHL-002', name: 'Jaffna Community Shelter', district: 'Jaffna', shelterType: 'Community Shelter', reportedCapacity: 180, reportedOccupancy: null, source: 'Field Volunteer Lead', verificationState: 'Verified', lastUpdatedAt: '2026-11-19', isStale: false, notes: 'Occupancy unknown', latitude: 9.6615, longitude: 80.0255, address: 'Jaffna', availablePlaces: 100 },
    { id: 'SHL-003', name: 'Badulla Temporary Centre', district: 'Badulla', shelterType: 'Temporary Evacuation Center', reportedCapacity: 120, reportedOccupancy: 110, source: 'Field Volunteer Lead', verificationState: 'Verified', lastUpdatedAt: '2026-10-20', isStale: true, notes: 'Stale report', latitude: 6.9897, longitude: 81.055, address: 'Badulla', availablePlaces: 10 },
    { id: 'SHL-004', name: 'Peradeniya Community Health Post', district: 'Kandy', shelterType: 'Public Shelter', reportedCapacity: 300, reportedOccupancy: 200, source: 'Field Volunteer Lead', verificationState: 'Pending Review', lastUpdatedAt: '2026-11-20', isStale: false, notes: 'Demo fixture', latitude: 7.2683, longitude: 80.595, address: 'Peradeniya', availablePlaces: 100 },
    { id: 'SHL-005', name: 'Galle Temporary Shelter', district: 'Galle', shelterType: 'Temporary Evacuation Center', reportedCapacity: 150, reportedOccupancy: 140, source: 'Field Volunteer Lead', verificationState: 'Unverified', lastUpdatedAt: '2026-11-21', isStale: false, notes: 'Demo fixture', latitude: 6.0329, longitude: 80.2168, address: 'Galle', availablePlaces: 10 },
  ]);
  readonly isLiveData = signal(false);

  readonly allInventory = signal<InventoryItem[]>([
    { id: 'INV-101', itemName: 'Dry Ration Food Packs', unit: 'packs', locationName: 'Colombo Central Depot', district: 'Colombo', onHand: 110, reserved: 40, minimumThreshold: 50, notes: 'Demo inventory fixture' },
    { id: 'INV-102', itemName: 'Blankets', unit: 'blankets', locationName: 'Galle Central Depot', district: 'Galle', onHand: 60, reserved: 60, minimumThreshold: 20, notes: 'Demo inventory fixture' },
    { id: 'INV-103', itemName: 'Drinking Water', unit: 'bottles', locationName: 'Mannar Central Depot', district: 'Mannar', onHand: 90, reserved: 20, minimumThreshold: 30, notes: 'Demo inventory fixture' },
    { id: 'INV-104', itemName: 'Medical Kits', unit: 'kits', locationName: 'Kandy Central Depot', district: 'Kandy', onHand: 40, reserved: 10, minimumThreshold: 10, notes: 'Demo inventory fixture' },
    { id: 'INV-105', itemName: 'Tents', unit: 'tents', locationName: 'Mullaitivu Central Depot', district: 'Mullaitivu', onHand: 20, reserved: 5, minimumThreshold: 5, notes: 'Demo inventory fixture' },
  ]);

  readonly pendingInboundHandovers = signal<PendingInboundHandover[]>([
    { inboundRef: 'DON-2041', linkedAssignmentId: 'ASG-3078', itemName: 'Dry Ration Food Packs', quantity: 40, unit: 'packs', targetDestination: 'Colombo Central Depot', district: 'Colombo', status: 'Pending', exclusionReason: 'Excluded from on-hand inventory totals until confirmation is logged' },
  ]);

  // Shelters Tab Filters, Sorting & Selection
  readonly shelterSearch = signal<string>('');
  readonly shelterDistrictFilter = signal<string>('all');
  readonly shelterSortColumn = signal<'id' | 'name' | 'district' | 'reportedCapacity' | 'verificationState'>('id');
  readonly shelterSortDirection = signal<'asc' | 'desc'>('asc');
  readonly selectedShelterId = signal<string>('');

  // Inventory Tab Filters, Sorting & Selection
  readonly inventorySearch = signal<string>('');
  readonly inventoryDistrictFilter = signal<string>('all');
  readonly inventoryStockFilter = signal<string>('all'); // 'all' | 'available' | 'zero-available' | 'low-stock'
  readonly inventorySortColumn = signal<'id' | 'itemName' | 'locationName' | 'district' | 'onHand' | 'available'>('id');
  readonly inventorySortDirection = signal<'asc' | 'desc'>('asc');
  readonly selectedInventoryId = signal<string>('');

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
