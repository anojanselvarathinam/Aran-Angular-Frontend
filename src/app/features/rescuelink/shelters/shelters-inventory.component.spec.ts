import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SheltersInventoryComponent } from './shelters-inventory.component';

describe('SheltersInventoryComponent', () => {
  let component: SheltersInventoryComponent;
  let fixture: ComponentFixture<SheltersInventoryComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SheltersInventoryComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SheltersInventoryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  it('should display the demo data notice on the Shelters tab', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Demo data · Not live shelter information');
  });

  describe('Tab Navigation', () => {
    it('should default to the Shelters tab', () => {
      expect(component.activeTab()).toBe('shelters');
      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('[data-testid="kpi-total-shelters"]')).not.toBeNull();
      expect(compiled.querySelector('[data-testid="kpi-total-inventory"]')).toBeNull();
    });

    it('should switch to Donated Inventory tab and show appropriate badge', () => {
      component.setTab('inventory');
      fixture.detectChanges();

      expect(component.activeTab()).toBe('inventory');
      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('[data-testid="kpi-total-inventory"]')).not.toBeNull();
      expect(compiled.querySelector('[data-testid="kpi-total-shelters"]')).toBeNull();
      expect(compiled.textContent).toContain('Proposed workflow · Demo data only');
    });
  });

  describe('Shelters Tab', () => {
    beforeEach(() => {
      component.setTab('shelters');
      fixture.detectChanges();
    });

    it('should derive accurate KPI counts from synthetic shelter fixtures', () => {
      expect(component.totalSheltersCount()).toBe(5);
      expect(component.verifiedSheltersCount()).toBe(3);
      expect(component.unknownOccupancyCount()).toBe(1);
      expect(component.staleReportsCount()).toBe(1);

      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('[data-testid="kpi-total-shelters"]')?.textContent?.trim()).toBe('5');
      expect(compiled.querySelector('[data-testid="kpi-verified-shelters"]')?.textContent?.trim()).toBe('3');
      expect(compiled.querySelector('[data-testid="kpi-unknown-occupancy"]')?.textContent?.trim()).toBe('1');
      expect(compiled.querySelector('[data-testid="kpi-stale-reports"]')?.textContent?.trim()).toBe('1');
    });

    it('should filter shelters by district', () => {
      component.shelterDistrictFilter.set('Colombo');
      fixture.detectChanges();

      const filtered = component.filteredShelters();
      expect(filtered.length).toBe(1);
      expect(filtered[0].id).toBe('SHL-001');
      expect(filtered[0].district).toBe('Colombo');
    });

    it('should search shelters by query', () => {
      component.shelterSearch.set('Peradeniya');
      fixture.detectChanges();

      const filtered = component.filteredShelters();
      expect(filtered.length).toBe(1);
      expect(filtered[0].id).toBe('SHL-004');
      expect(filtered[0].name).toContain('Peradeniya');
    });

    it('should correctly handle and display a stale shelter report (SHL-003)', () => {
      component.selectShelter('SHL-003');
      fixture.detectChanges();

      const selected = component.selectedShelter();
      expect(selected?.id).toBe('SHL-003');
      expect(selected?.isStale).toBe(true);

      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('[data-testid="stale-badge"]')).not.toBeNull();
      const staleWarning = compiled.querySelector('[data-testid="shelter-stale-warning"]');
      expect(staleWarning).not.toBeNull();
      expect(staleWarning?.textContent).toContain('Stale Report Notice');
      expect(staleWarning?.textContent).toContain('48 hours ago');
    });

    it('should display a single centered Stale Report badge in the shelter table for stale reports while preserving Verified for current ones', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const rows = Array.from(compiled.querySelectorAll('tbody tr'));
      const shl003Row = rows.find((r) => r.textContent?.includes('SHL-003'));
      const shl001Row = rows.find((r) => r.textContent?.includes('SHL-001'));

      expect(shl003Row).toBeTruthy();
      const shl003Badges = shl003Row!.querySelectorAll('.admin-status-badge');
      expect(shl003Badges.length).toBe(1);
      expect(shl003Badges[0].textContent?.trim()).toBe('Stale Report');
      expect(shl003Badges[0].classList.contains('admin-status-amber')).toBe(true);

      expect(shl001Row).toBeTruthy();
      const shl001Badges = shl001Row!.querySelectorAll('.admin-status-badge');
      expect(shl001Badges.length).toBe(1);
      expect(shl001Badges[0].textContent?.trim()).toBe('Verified');
      expect(shl001Badges[0].classList.contains('admin-status-green')).toBe(true);
    });

    it('should correctly handle occupancy unknown (SHL-002) without converting to zero or calculating vacancies', () => {
      component.selectShelter('SHL-002');
      fixture.detectChanges();

      const selected = component.selectedShelter();
      expect(selected?.id).toBe('SHL-002');
      expect(selected?.reportedOccupancy).toBeNull();

      const compiled = fixture.nativeElement as HTMLElement;
      const unknownLabel = compiled.querySelector('[data-testid="occupancy-unknown-label"]');
      expect(unknownLabel).not.toBeNull();
      expect(unknownLabel?.textContent).toContain('Occupancy unknown');

      // Ensure zero or false vacancies are NOT displayed
      expect(compiled.textContent).not.toContain('0 vacancies');
      expect(compiled.textContent).not.toContain('150 vacancies');
      expect(compiled.textContent).toContain('Periodic Estimates Only');
    });
  });

  describe('Donated Inventory Tab', () => {
    beforeEach(() => {
      component.setTab('inventory');
      fixture.detectChanges();
    });

    it('should derive accurate KPI counts from inventory fixtures', () => {
      expect(component.totalInventoryCount()).toBe(5);
      expect(component.itemsWithAvailableStockCount()).toBe(4);
      expect(component.zeroAvailableItemsCount()).toBe(1);
      expect(component.pendingInboundCount()).toBe(1);

      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('[data-testid="kpi-total-inventory"]')?.textContent?.trim()).toBe('5');
      expect(compiled.querySelector('[data-testid="kpi-available-inventory"]')?.textContent?.trim()).toBe('4');
      expect(compiled.querySelector('[data-testid="kpi-zero-available-inventory"]')?.textContent?.trim()).toBe('1');
      expect(compiled.querySelector('[data-testid="kpi-pending-inbound"]')?.textContent?.trim()).toBe('1');
    });

    it('should calculate available stock as onHand minus reserved per item and location', () => {
      const foodPacks = component.allInventory().find((i) => i.id === 'INV-101')!;
      expect(foodPacks.onHand).toBe(110);
      expect(foodPacks.reserved).toBe(40);
      expect(component.calculateAvailable(foodPacks)).toBe(70);

      const water = component.allInventory().find((i) => i.id === 'INV-103')!;
      expect(water.onHand).toBe(90);
      expect(water.reserved).toBe(20);
      expect(component.calculateAvailable(water)).toBe(70);
    });

    it('should handle zero-available example where all on-hand stock is reserved (INV-102)', () => {
      component.selectInventory('INV-102');
      fixture.detectChanges();

      const blankets = component.selectedInventory()!;
      expect(blankets.id).toBe('INV-102');
      expect(blankets.onHand).toBe(60);
      expect(blankets.reserved).toBe(60);
      expect(component.calculateAvailable(blankets)).toBe(0);

      const compiled = fixture.nativeElement as HTMLElement;
      const zeroAlert = compiled.querySelector('[data-testid="zero-available-alert"]');
      expect(zeroAlert).not.toBeNull();
      expect(zeroAlert?.textContent).toContain('Zero Available to Allocate');
      expect(zeroAlert?.textContent).toContain('All 60 blankets on hand are committed');
    });

    it('should keep units strictly separate across inventory items', () => {
      const units = component.allInventory().map((i) => i.unit);
      expect(units).toContain('packs');
      expect(units).toContain('blankets');
      expect(units).toContain('bottles');
      expect(units).toContain('kits');
    });

    it('should filter inventory by stock level status', () => {
      component.inventoryStockFilter.set('zero-available');
      fixture.detectChanges();

      const filtered = component.filteredInventory();
      expect(filtered.length).toBe(1);
      expect(filtered[0].id).toBe('INV-102');
      expect(component.calculateAvailable(filtered[0])).toBe(0);
    });

    it('should display the pending inbound exclusion notice for DON-2041', () => {
      component.selectInventory('INV-101');
      fixture.detectChanges();
      const compiled = fixture.nativeElement as HTMLElement;
      const notice = compiled.querySelector('[data-testid="pending-inbound-exclusion-notice"]');
      expect(notice).not.toBeNull();
      expect(notice?.textContent).toContain('DON-2041');
      expect(notice?.textContent).toContain('40 packs (Dry Ration Food Packs)');
      expect(notice?.textContent).toContain('Excluded from On Hand');
      expect(notice?.textContent).toContain('Excluded from on-hand inventory totals until confirmation is logged');
    });
  });

    it('should sort shelters by column and direction', () => {
      component.setTab('shelters');
      fixture.detectChanges();

      expect(component.shelterSortColumn()).toBe('id');
      expect(component.shelterSortDirection()).toBe('asc');

      component.toggleShelterSort('reportedCapacity');
      fixture.detectChanges();
      expect(component.shelterSortColumn()).toBe('reportedCapacity');
      expect(component.shelterSortDirection()).toBe('asc');
      expect(component.sortedShelters()[0].reportedCapacity).toBeLessThanOrEqual(component.sortedShelters()[1].reportedCapacity);

      component.toggleShelterSort('reportedCapacity');
      fixture.detectChanges();
      expect(component.shelterSortDirection()).toBe('desc');
      expect(component.sortedShelters()[0].reportedCapacity).toBeGreaterThanOrEqual(component.sortedShelters()[1].reportedCapacity);
    });

    it('should sort inventory by onHand and available stock', () => {
      component.setTab('inventory');
      fixture.detectChanges();

      expect(component.inventorySortColumn()).toBe('id');
      expect(component.inventorySortDirection()).toBe('asc');

      component.toggleInventorySort('onHand');
      fixture.detectChanges();
      expect(component.inventorySortColumn()).toBe('onHand');
      expect(component.sortedInventory()[0].onHand).toBeLessThanOrEqual(component.sortedInventory()[1].onHand);
    });

  describe('Layout & Responsive Boundaries', () => {
    it('should maintain full width (w-full min-w-0) on the root without centered max-width caps', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const rootDiv = compiled.firstElementChild as HTMLElement;
      expect(rootDiv).not.toBeNull();
      expect(rootDiv.classList.contains('w-full')).toBe(true);
      expect(rootDiv.classList.contains('min-w-0')).toBe(true);
      expect(rootDiv.className).not.toMatch(/max-w-[a-z0-9]+/);
      expect(rootDiv.classList.contains('mx-auto')).toBe(false);
    });

    it('should open shelter and inventory details only via View Details buttons', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const shelterRow = compiled.querySelector('tbody tr') as HTMLTableRowElement;
      shelterRow.click();
      fixture.detectChanges();
      expect(component.isShelterDetailView()).toBe(false);

      const shelterBtn = compiled.querySelector('[data-testid^="view-details-shelter-"]') as HTMLButtonElement;
      shelterBtn.click();
      fixture.detectChanges();
      expect(component.isShelterDetailView()).toBe(true);
      component.backToSheltersList();
      fixture.detectChanges();

      component.setTab('inventory');
      fixture.detectChanges();
      const inventoryRow = compiled.querySelector('tbody tr') as HTMLTableRowElement;
      inventoryRow.click();
      fixture.detectChanges();
      expect(component.isInventoryDetailView()).toBe(false);

      const inventoryBtn = compiled.querySelector('[data-testid^="view-details-inventory-"]') as HTMLButtonElement;
      inventoryBtn.click();
      fixture.detectChanges();
      expect(component.isInventoryDetailView()).toBe(true);
    });
  });
});
