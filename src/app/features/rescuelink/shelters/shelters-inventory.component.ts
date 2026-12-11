import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { catchError, forkJoin, map, of } from 'rxjs';
import { AdminLoadState, describeAdminHttpError } from '../../../core/services/admin-http-error';
import { AdminShelter, HubInventoryItem, ReliefHub, RescueLinkAdminApi, ShelterWrite } from '../rescuelink-admin-api.service';

export type ActiveTab = 'shelters' | 'inventory';
export type ShelterVerificationState = 'Verified' | 'Unverified';
type ShelterSortColumn = 'name' | 'capacity' | 'verificationState';
type InventorySortColumn = 'id' | 'itemName' | 'locationName' | 'district' | 'onHand' | 'available';

/** One inventory item at one active hub. Quantities keep the item's own unit and are never combined across items. */
export interface InventoryItem {
  id: string;
  itemName: string;
  category: string | null;
  unit: string;
  locationName: string;
  district: string;
  /** Server availableQuantity, already net of reserved stock. */
  available: number;
  reserved: number;
  /** available + reserved: stock physically held at the hub. */
  onHand: number;
  distributed: number;
  updatedAt: string;
}

/** Inventory gathered from active hubs; a hub whose request failed contributes no items and is listed as failed. */
export interface InventoryCoverage {
  activeHubs: number;
  loadedHubs: number;
  failedHubs: string[];
}

interface ShelterForm {
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  capacity: number;
  availablePlaces: number;
  contactName: string;
  contactPhone: string;
  facilities: string;
  sourceAttribution: string;
  isVerified: boolean;
}

const EMPTY_FORM: ShelterForm = {
  name: '', address: '', latitude: 7.8731, longitude: 80.7718, capacity: 0, availablePlaces: 0,
  contactName: '', contactPhone: '', facilities: '', sourceAttribution: '', isVerified: false,
};

function toInventoryItem(hub: ReliefHub, item: HubInventoryItem): InventoryItem {
  return {
    id: item.id,
    itemName: item.name,
    category: item.category,
    unit: item.unit,
    locationName: hub.name,
    district: hub.district,
    available: item.availableQuantity,
    reserved: item.reservedQuantity,
    onHand: item.availableQuantity + item.reservedQuantity,
    distributed: item.distributedQuantity,
    updatedAt: item.updatedAt,
  };
}

@Component({
  selector: 'app-shelters-inventory',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './shelters-inventory.component.html',
  styleUrl: './shelters-inventory.component.css',
})
export class SheltersInventoryComponent implements OnInit {
  private readonly api = inject(RescueLinkAdminApi);

  // Shelter list state
  readonly allShelters = signal<AdminShelter[]>([]);
  readonly shelterState = signal<AdminLoadState>('loading');
  readonly shelterLoadError = signal<string | null>(null);

  // Shelter detail state (GET admin/shelters/{id})
  readonly shelterDetail = signal<AdminShelter | null>(null);
  readonly shelterDetailState = signal<AdminLoadState>('loading');
  readonly shelterDetailError = signal<string | null>(null);
  private shelterDetailGeneration = 0;

  // Shelter editor
  readonly shelterSaveMessage = signal<string | null>(null);
  readonly shelterSaving = signal(false);
  readonly shelterEditorOpen = signal(false);
  readonly editingShelterId = signal<string | null>(null);
  readonly shelterForm = signal<ShelterForm>({ ...EMPTY_FORM });

  // Inventory state
  readonly allInventory = signal<InventoryItem[]>([]);
  readonly inventoryState = signal<AdminLoadState>('loading');
  readonly inventoryLoadError = signal<string | null>(null);
  readonly inventoryCoverage = signal<InventoryCoverage>({ activeHubs: 0, loadedHubs: 0, failedHubs: [] });
  /** True only when every active hub's inventory loaded; otherwise counts are lower bounds. */
  readonly inventoryComplete = computed(
    () => this.inventoryState() === 'loaded' && this.inventoryCoverage().failedHubs.length === 0,
  );
  private inventoryGeneration = 0;

  ngOnInit(): void {
    this.loadShelters();
    this.loadInventory();
  }

  loadShelters(): void {
    this.shelterState.set('loading');
    this.shelterLoadError.set(null);
    if (!this.api.available) {
      this.allShelters.set([]);
      this.shelterLoadError.set('The RescueLink admin API is not available.');
      this.shelterState.set('error');
      return;
    }
    this.api.shelters().subscribe({
      next: (shelters) => {
        this.allShelters.set(shelters);
        this.shelterState.set('loaded');
      },
      error: (error: unknown) => {
        this.allShelters.set([]);
        this.shelterLoadError.set(describeAdminHttpError(error, 'load shelter records'));
        this.shelterState.set('error');
      },
    });
  }

  /** Loads active hubs, then each hub's inventory. A failed hub is reported, never treated as empty. */
  loadInventory(): void {
    const generation = ++this.inventoryGeneration;
    this.inventoryState.set('loading');
    this.inventoryLoadError.set(null);
    this.inventoryCoverage.set({ activeHubs: 0, loadedHubs: 0, failedHubs: [] });
    if (!this.api.available) {
      this.allInventory.set([]);
      this.inventoryLoadError.set('The RescueLink admin API is not available.');
      this.inventoryState.set('error');
      return;
    }
    const fail = (error: unknown) => {
      if (generation !== this.inventoryGeneration) return;
      this.allInventory.set([]);
      this.inventoryLoadError.set(describeAdminHttpError(error, 'load relief hubs'));
      this.inventoryState.set('error');
    };
    this.api.reliefHubs().subscribe({
      next: (hubs) => {
        if (generation !== this.inventoryGeneration) return;
        const activeHubs = hubs.filter((hub) => hub.isActive);
        if (activeHubs.length === 0) {
          this.allInventory.set([]);
          this.inventoryState.set('loaded');
          return;
        }
        forkJoin(activeHubs.map((hub) => this.api.hubInventory(hub.id).pipe(
          map((items) => ({ hub, items: items as HubInventoryItem[] | null })),
          catchError(() => of({ hub, items: null as HubInventoryItem[] | null })),
        ))).subscribe({
          next: (results) => {
            if (generation !== this.inventoryGeneration) return;
            const loaded = results.filter((r) => r.items !== null);
            this.allInventory.set(loaded.flatMap((r) => r.items!.map((item) => toInventoryItem(r.hub, item))));
            this.inventoryCoverage.set({
              activeHubs: activeHubs.length,
              loadedHubs: loaded.length,
              failedHubs: results.filter((r) => r.items === null).map((r) => r.hub.name),
            });
            if (loaded.length === 0) {
              this.inventoryLoadError.set('Could not load inventory from any active relief hub.');
              this.inventoryState.set('error');
            } else {
              this.inventoryState.set('loaded');
            }
          },
          error: fail,
        });
      },
      error: fail,
    });
  }

  // Shelter display helpers
  verificationState(shelter: AdminShelter): ShelterVerificationState {
    return shelter.isVerified ? 'Verified' : 'Unverified';
  }

  guidanceLabel(shelter: AdminShelter): string {
    if (!shelter.evacuationGuidance) return 'None recorded';
    return shelter.evacuationGuidance.isVerified ? 'Verified' : 'Unverified (not public)';
  }

  /** KPI text: a count when loaded, a placeholder otherwise so missing data never reads as zero. */
  shelterKpi(count: number): string {
    return this.shelterState() === 'loaded' ? String(count) : this.shelterState() === 'error' ? 'N/A' : '…';
  }

  /** Item counts are marked as lower bounds ("≥") when some active hubs failed to load. */
  inventoryKpi(count: number): string {
    if (this.inventoryState() === 'loading') return '…';
    if (this.inventoryState() === 'error') return 'N/A';
    return this.inventoryComplete() ? String(count) : `≥ ${count}`;
  }

  // Shelter editor
  openShelterEditor(shelter?: AdminShelter): void {
    this.editingShelterId.set(shelter?.id ?? null);
    this.shelterSaveMessage.set(null);
    this.shelterForm.set(shelter ? {
      name: shelter.name,
      address: shelter.address ?? '',
      latitude: shelter.latitude,
      longitude: shelter.longitude,
      capacity: shelter.capacity,
      availablePlaces: shelter.availablePlaces,
      // Not editable on this form, but PUT replaces every field, so existing contacts are carried over.
      contactName: shelter.contactName ?? '',
      contactPhone: shelter.contactPhone ?? '',
      facilities: shelter.facilities.join(', '),
      sourceAttribution: shelter.sourceAttribution,
      isVerified: shelter.isVerified,
    } : { ...EMPTY_FORM });
    this.shelterEditorOpen.set(true);
  }

  closeShelterEditor(): void {
    this.shelterEditorOpen.set(false);
  }

  updateShelterFormField(field: keyof ShelterForm, event: Event): void {
    const target = event.target as HTMLInputElement;
    const value = target.type === 'checkbox' ? target.checked : target.value;
    const numeric = ['latitude', 'longitude', 'capacity', 'availablePlaces'].includes(field);
    this.shelterForm.set({ ...this.shelterForm(), [field]: numeric ? Number(value) : value });
  }

  private validateShelterForm(form: ShelterForm): string | null {
    if (!form.name.trim() || !form.sourceAttribution.trim()) return 'Shelter name and source attribution are required.';
    if (!Number.isFinite(form.latitude) || !Number.isFinite(form.longitude)
      || form.latitude < -90 || form.latitude > 90 || form.longitude < -180 || form.longitude > 180) {
      return 'Enter valid coordinates.';
    }
    if (!Number.isInteger(form.capacity) || !Number.isInteger(form.availablePlaces)
      || form.capacity < 0 || form.availablePlaces < 0) {
      return 'Capacity and available places must be whole numbers of zero or more.';
    }
    if (form.availablePlaces > form.capacity) return 'Available places cannot exceed capacity.';
    return null;
  }

  saveShelter(): void {
    if (this.shelterSaving()) return;
    const form = this.shelterForm();
    const invalid = this.validateShelterForm(form);
    if (invalid) {
      this.shelterSaveMessage.set(invalid);
      return;
    }
    const body: ShelterWrite = {
      name: form.name.trim(),
      address: form.address.trim() || null,
      latitude: form.latitude,
      longitude: form.longitude,
      capacity: form.capacity,
      availablePlaces: form.availablePlaces,
      contactName: form.contactName.trim() || null,
      contactPhone: form.contactPhone.trim() || null,
      facilities: form.facilities.split(',').map((value) => value.trim()).filter(Boolean),
      sourceAttribution: form.sourceAttribution.trim(),
      isVerified: form.isVerified,
    };
    const id = this.editingShelterId();
    this.shelterSaving.set(true);
    this.shelterSaveMessage.set(null);
    (id ? this.api.updateShelter(id, body) : this.api.createShelter(body)).subscribe({
      next: () => {
        this.shelterSaving.set(false);
        this.shelterSaveMessage.set('Shelter record saved.');
        this.shelterEditorOpen.set(false);
        this.loadShelters();
      },
      error: (error: unknown) => {
        this.shelterSaving.set(false);
        this.shelterSaveMessage.set(describeAdminHttpError(error, 'save the shelter'));
      },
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

  // Shelters Tab Filters, Sorting & Selection
  readonly shelterSearch = signal<string>('');
  readonly shelterSortColumn = signal<ShelterSortColumn>('name');
  readonly shelterSortDirection = signal<'asc' | 'desc'>('asc');
  readonly selectedShelterId = signal<string>('');

  // Inventory Tab Filters, Sorting & Selection
  readonly inventorySearch = signal<string>('');
  readonly inventoryDistrictFilter = signal<string>('all');
  readonly inventoryStockFilter = signal<string>('all'); // 'all' | 'available' | 'zero-available'
  readonly inventorySortColumn = signal<InventorySortColumn>('itemName');
  readonly inventorySortDirection = signal<'asc' | 'desc'>('asc');
  readonly selectedInventoryId = signal<string>('');

  // Derived KPI Counts for Shelters (occupancy and stale-report state are not recorded by the backend)
  readonly totalSheltersCount = computed(() => this.allShelters().length);
  readonly verifiedSheltersCount = computed(() => this.allShelters().filter((s) => s.isVerified).length);
  readonly fullSheltersCount = computed(() => this.allShelters().filter((s) => s.availablePlaces === 0).length);

  // Derived KPI Counts for Inventory (item counts only; quantities in different units are never summed)
  readonly totalInventoryCount = computed(() => this.allInventory().length);
  readonly itemsWithAvailableStockCount = computed(() => this.allInventory().filter((i) => i.available > 0).length);
  readonly zeroAvailableItemsCount = computed(() => this.allInventory().filter((i) => i.available === 0).length);

  readonly inventoryDistricts = computed(() => Array.from(new Set(this.allInventory().map((i) => i.district))).sort());

  // Filtered Shelters
  readonly filteredShelters = computed(() => {
    const query = this.shelterSearch().trim().toLowerCase();
    if (!query) return this.allShelters();
    return this.allShelters().filter((s) =>
      s.id.toLowerCase().includes(query)
      || s.name.toLowerCase().includes(query)
      || (s.address ?? '').toLowerCase().includes(query)
      || s.facilities.some((f) => f.toLowerCase().includes(query)));
  });

  readonly hasActiveShelterFilters = computed(() => !!this.shelterSearch().trim());

  // Sorted Shelters
  readonly sortedShelters = computed(() => {
    const list = [...this.filteredShelters()];
    const col = this.shelterSortColumn();
    const sign = this.shelterSortDirection() === 'asc' ? 1 : -1;
    return list.sort((a, b) => {
      if (col === 'capacity') return sign * (a.capacity - b.capacity);
      const valA = col === 'name' ? a.name : this.verificationState(a);
      const valB = col === 'name' ? b.name : this.verificationState(b);
      return sign * valA.localeCompare(valB, undefined, { sensitivity: 'base' });
    });
  });

  // Filtered Inventory
  readonly filteredInventory = computed(() => {
    let list = this.allInventory();
    const query = this.inventorySearch().trim().toLowerCase();
    if (query) {
      list = list.filter((i) =>
        i.id.toLowerCase().includes(query)
        || i.itemName.toLowerCase().includes(query)
        || i.locationName.toLowerCase().includes(query)
        || i.district.toLowerCase().includes(query));
    }
    const district = this.inventoryDistrictFilter();
    if (district !== 'all') list = list.filter((i) => i.district === district);
    const stock = this.inventoryStockFilter();
    if (stock === 'available') list = list.filter((i) => i.available > 0);
    else if (stock === 'zero-available') list = list.filter((i) => i.available === 0);
    return list;
  });

  readonly hasActiveInventoryFilters = computed(
    () => !!this.inventorySearch().trim() || this.inventoryDistrictFilter() !== 'all' || this.inventoryStockFilter() !== 'all',
  );

  // Sorted Inventory (numeric sorts compare one item at a time; no cross-unit totals)
  readonly sortedInventory = computed(() => {
    const list = [...this.filteredInventory()];
    const col = this.inventorySortColumn();
    const sign = this.inventorySortDirection() === 'asc' ? 1 : -1;
    return list.sort((a, b) => {
      if (col === 'onHand' || col === 'available') return sign * (a[col] - b[col]);
      return sign * a[col].localeCompare(b[col], undefined, { sensitivity: 'base' });
    });
  });

  // Selected Shelter Record: the server detail for the selected id
  readonly selectedShelter = computed(() => {
    const detail = this.shelterDetail();
    return detail && detail.id === this.selectedShelterId() ? detail : null;
  });

  // Selected Inventory Item
  readonly selectedInventory = computed(() => {
    const list = this.sortedInventory();
    return list.find((i) => i.id === this.selectedInventoryId()) ?? list[0] ?? null;
  });

  readonly currentShelterIndex = computed(() => this.sortedShelters().findIndex((s) => s.id === this.selectedShelterId()));
  readonly canNavigatePreviousShelter = computed(() => this.currentShelterIndex() > 0);
  readonly canNavigateNextShelter = computed(() => {
    const idx = this.currentShelterIndex();
    return idx >= 0 && idx < this.sortedShelters().length - 1;
  });

  readonly currentInventoryIndex = computed(() => this.sortedInventory().findIndex((i) => i.id === this.selectedInventoryId()));
  readonly canNavigatePreviousInventory = computed(() => this.currentInventoryIndex() > 0);
  readonly canNavigateNextInventory = computed(() => {
    const idx = this.currentInventoryIndex();
    return idx >= 0 && idx < this.sortedInventory().length - 1;
  });

  toggleShelterSort(column: ShelterSortColumn): void {
    if (this.shelterSortColumn() === column) {
      this.shelterSortDirection.set(this.shelterSortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.shelterSortColumn.set(column);
      this.shelterSortDirection.set('asc');
    }
  }

  toggleInventorySort(column: InventorySortColumn): void {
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
    this.shelterDetailGeneration++;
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
    this.loadShelterDetail(id);
    this.isShelterDetailView.set(true);
    setTimeout(() => document.getElementById('shelter-details-heading')?.focus(), 50);
  }

  /** Loads GET /api/rescuelink/admin/shelters/{id}; responses for a record no longer selected are ignored. */
  private loadShelterDetail(id: string): void {
    const generation = ++this.shelterDetailGeneration;
    this.selectedShelterId.set(id);
    this.shelterDetail.set(null);
    this.shelterDetailError.set(null);
    this.shelterDetailState.set('loading');
    this.api.shelter(id).subscribe({
      next: (shelter) => {
        if (generation !== this.shelterDetailGeneration) return;
        this.shelterDetail.set(shelter);
        this.shelterDetailState.set('loaded');
      },
      error: (error: unknown) => {
        if (generation !== this.shelterDetailGeneration) return;
        this.shelterDetailError.set(describeAdminHttpError(error, 'load this shelter record'));
        this.shelterDetailState.set('error');
      },
    });
  }

  backToSheltersList(): void {
    this.shelterDetailGeneration++;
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
    if (this.canNavigatePreviousShelter()) this.loadShelterDetail(this.sortedShelters()[this.currentShelterIndex() - 1].id);
  }

  selectNextShelter(): void {
    if (this.canNavigateNextShelter()) this.loadShelterDetail(this.sortedShelters()[this.currentShelterIndex() + 1].id);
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
    setTimeout(() => document.getElementById('inventory-details-heading')?.focus(), 50);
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
    if (this.canNavigatePreviousInventory()) this.selectedInventoryId.set(this.sortedInventory()[this.currentInventoryIndex() - 1].id);
  }

  selectNextInventory(): void {
    if (this.canNavigateNextInventory()) this.selectedInventoryId.set(this.sortedInventory()[this.currentInventoryIndex() + 1].id);
  }

  selectInventory(id: string): void {
    this.openInventoryDetails(id);
  }

  onShelterSearch(event: Event): void {
    this.shelterSearch.set((event.target as HTMLInputElement).value);
  }

  clearShelterFilters(): void {
    this.shelterSearch.set('');
  }

  onInventorySearch(event: Event): void {
    this.inventorySearch.set((event.target as HTMLInputElement).value);
  }

  onInventoryDistrictFilter(event: Event): void {
    this.inventoryDistrictFilter.set((event.target as HTMLSelectElement).value);
  }

  onInventoryStockFilter(event: Event): void {
    this.inventoryStockFilter.set((event.target as HTMLSelectElement).value);
  }

  clearInventoryFilters(): void {
    this.inventorySearch.set('');
    this.inventoryDistrictFilter.set('all');
    this.inventoryStockFilter.set('all');
  }
}
