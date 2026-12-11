import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { SheltersInventoryComponent } from './shelters-inventory.component';

const SHELTERS_URL = '/api/rescuelink/admin/shelters';
const HUBS_URL = '/api/rescuelink/hubs';
const inventoryUrl = (hubId: string) => `/api/rescuelink/admin/hubs/${hubId}/inventory`;

// ShelterAdminResponseDto as the backend serialises it.
function shelter(id: string, extra: Record<string, unknown> = {}) {
  return {
    id, name: `Shelter ${id}`, address: `${id} Road`, latitude: 6.9, longitude: 79.8,
    contactName: 'Warden', contactPhone: '+94770000000', capacity: 100, availablePlaces: 40,
    facilities: ['Water'], sourceAttribution: 'DMC', isVerified: true,
    createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-10T00:00:00Z', evacuationGuidance: null,
    ...extra,
  };
}

const shelters = () => [
  shelter('a-open'),
  shelter('b-full', { availablePlaces: 0, capacity: 50 }),
  shelter('c-unverified', { isVerified: false, capacity: 80, availablePlaces: 80, evacuationGuidance: { isVerified: false } }),
];

const hub = (id: string, name: string, district: string) => ({ id, name, district, isActive: true, createdAtUtc: '2026-12-01T00:00:00Z', updatedAtUtc: '2026-12-01T00:00:00Z' });

// InventoryItemResponse: availableQuantity is already net of reserved; category is a numeric DonationCategory.
function item(id: string, hubId: string, name: string, unit: string, available: number, reserved: number, distributed = 0) {
  return { id, reliefHubId: hubId, name, category: 1, unitOfMeasurement: unit, availableQuantity: available, reservedQuantity: reserved, distributedQuantity: distributed, updatedAtUtc: '2026-12-10T00:00:00Z' };
}

describe('SheltersInventoryComponent (live RescueLink shelter and inventory APIs)', () => {
  let fixture: ComponentFixture<SheltersInventoryComponent>;
  let component: SheltersInventoryComponent;
  let http: HttpTestingController;
  let compiled: HTMLElement;

  const byTestId = (id: string): HTMLElement | null => compiled.querySelector(`[data-testid="${id}"]`);
  const text = (id: string) => byTestId(id)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const expectGet = (url: string): TestRequest => http.expectOne((r) => r.method === 'GET' && r.url === url);
  const render = () => fixture.detectChanges();

  /** Flushes the initial shelter list and hub list; inventory per hub is flushed by the caller. */
  const start = (shelterRows: unknown[] = shelters(), hubs: unknown[] = []) => {
    expectGet(SHELTERS_URL).flush(shelterRows);
    expectGet(HUBS_URL).flush(hubs);
    render();
  };

  const startInventory = () => {
    start(shelters(), [hub('h1', 'Colombo Hub', 'Colombo'), hub('h2', 'Galle Hub', 'Galle')]);
    expectGet(inventoryUrl('h1')).flush([
      item('i-rice', 'h1', 'Rice', 'kg', 70, 40, 5),
      item('i-water', 'h1', 'Water', 'litres', 0, 60),
    ]);
    expectGet(inventoryUrl('h2')).flush([item('i-blanket', 'h2', 'Blankets', 'pieces', 0, 0)]);
    component.setTab('inventory');
    render();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SheltersInventoryComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SheltersInventoryComponent);
    component = fixture.componentInstance;
    compiled = fixture.nativeElement as HTMLElement;
    render();
  });

  afterEach(() => http.verify());

  describe('Shelters', () => {
    it('shows loading state, then every admin shelter including full and unverified ones with real values', () => {
      expect(byTestId('shelter-list-loading')).not.toBeNull();
      expect(text('kpi-total-shelters')).toBe('…');
      start();

      expect(text('kpi-total-shelters')).toBe('3');
      expect(text('kpi-verified-shelters')).toBe('2');
      expect(text('kpi-unknown-occupancy')).toBe('Not tracked');
      expect(text('kpi-stale-reports')).toBe('Not available');
      expect(compiled.textContent).toContain('Live shelter records');
      expect(compiled.textContent).not.toContain('Demo');

      expect(text('shelter-capacity-b-full')).toContain('50');
      expect(text('shelter-capacity-b-full')).toContain('0 available places · Full');
      expect(text('shelter-capacity-a-open')).toContain('40 available places');
      expect(text('shelter-capacity-a-open')).not.toContain('Full');
      expect(text('shelter-verification-c-unverified')).toBe('Unverified');
      expect(text('shelter-verification-a-open')).toBe('Verified');
      // District, type and occupancy are not invented.
      expect(text('shelter-row-a-open')).toContain('Not recorded');
      expect(text('shelter-row-a-open')).toContain('Occupancy unknown');
      expect((byTestId('shelter-district-filter') as HTMLSelectElement).disabled).toBe(true);
    });

    it('shows an error instead of an empty list when the shelter request fails', () => {
      expectGet(SHELTERS_URL).flush({}, { status: 403, statusText: 'Forbidden' });
      expectGet(HUBS_URL).flush([]);
      render();
      expect(text('shelter-list-error')).toContain('not authorized');
      expect(text('kpi-total-shelters')).toBe('N/A');
      expect(byTestId('shelter-list-empty')).toBeNull();
    });

    it('loads the selected shelter from the detail endpoint and reports a missing record', () => {
      start();
      (byTestId('view-details-shelter-c-unverified') as HTMLButtonElement).click();
      render();
      expect(byTestId('shelter-detail-loading')).not.toBeNull();
      expectGet(`${SHELTERS_URL}/c-unverified`).flush(shelters()[2]);
      render();
      expect(text('detail-shelter-verification')).toBe('Unverified');
      expect(text('detail-shelter-capacity')).toContain('80');
      expect(text('detail-shelter-available')).toContain('80 available places');
      expect(text('detail-shelter-guidance')).toBe('Unverified (not public)');
      expect(text('detail-shelter-source')).toBe('DMC');

      component.selectPreviousShelter();
      expectGet(`${SHELTERS_URL}/b-full`).flush({}, { status: 404, statusText: 'Not Found' });
      render();
      expect(text('shelter-detail-error')).toContain('not found');
    });

    it('edits through PUT with the full record, preserving contacts and facilities, then reloads', () => {
      start();
      (byTestId('edit-shelter-a-open') as HTMLButtonElement).click();
      render();
      component.shelterForm.set({ ...component.shelterForm(), availablePlaces: 0 });
      (byTestId('save-shelter-btn') as HTMLButtonElement).click();

      const put = http.expectOne((r) => r.method === 'PUT' && r.url === `${SHELTERS_URL}/a-open`);
      expect(put.request.body).toEqual({
        name: 'Shelter a-open', address: 'a-open Road', latitude: 6.9, longitude: 79.8,
        contactName: 'Warden', contactPhone: '+94770000000', capacity: 100, availablePlaces: 0,
        facilities: ['Water'], sourceAttribution: 'DMC', isVerified: true,
      });
      put.flush(shelter('a-open', { availablePlaces: 0 }));
      expectGet(SHELTERS_URL).flush(shelters());
      render();
      expect(component.shelterEditorOpen()).toBe(false);
    });

    it('creates through POST, blocks invalid capacity locally and shows server validation errors', () => {
      start();
      component.openShelterEditor();
      component.shelterForm.set({ ...component.shelterForm(), name: 'New', sourceAttribution: 'Field', capacity: 10, availablePlaces: 20 });
      component.saveShelter();
      http.expectNone((r) => r.method === 'POST');
      expect(component.shelterSaveMessage()).toContain('cannot exceed capacity');

      component.shelterForm.set({ ...component.shelterForm(), availablePlaces: 5 });
      component.saveShelter();
      const post = http.expectOne((r) => r.method === 'POST' && r.url === SHELTERS_URL);
      expect(post.request.body.isVerified).toBe(false);
      post.flush({ detail: 'Name already exists.' }, { status: 400, statusText: 'Bad Request' });
      expect(component.shelterSaveMessage()).toContain('Name already exists.');
      expect(component.shelterEditorOpen()).toBe(true);
    });
  });

  describe('Inventory', () => {
    it('maps available = availableQuantity and on hand = available + reserved, keeping each unit', () => {
      startInventory();
      expect(text('inventory-coverage-badge')).toBe('Live inventory · 2 of 2 active hubs');
      expect(text('kpi-total-inventory')).toBe('3');
      expect(text('kpi-available-inventory')).toBe('1');
      expect(text('kpi-zero-available-inventory')).toBe('2');

      expect(text('item-available-i-rice')).toBe('70 kg');
      expect(text('item-reserved-i-rice')).toBe('40 kg');
      expect(text('item-on-hand-i-rice')).toBe('110 kg');
      expect(text('item-available-i-water')).toBe('0 litres');
      expect(text('item-on-hand-i-water')).toBe('60 litres');
      expect(text('inventory-row-i-blanket')).toContain('Galle Hub');
      expect(text('inventory-row-i-blanket')).toContain('Galle District');
      expect(text('inventory-coverage')).toContain('from 2 of 2 active hubs');
      expect(byTestId('inventory-partial-notice')).toBeNull();
    });

    it('marks counts as incomplete and names the hub when one active hub fails', () => {
      start(shelters(), [hub('h1', 'Colombo Hub', 'Colombo'), hub('h2', 'Galle Hub', 'Galle')]);
      expectGet(inventoryUrl('h1')).flush([item('i-rice', 'h1', 'Rice', 'kg', 70, 40)]);
      expectGet(inventoryUrl('h2')).flush({}, { status: 500, statusText: 'Server Error' });
      component.setTab('inventory');
      render();

      expect(text('inventory-coverage-badge')).toBe('Incomplete inventory · 1 of 2 active hubs loaded');
      expect(text('kpi-total-inventory')).toBe('≥ 1');
      expect(text('kpi-available-inventory')).toBe('≥ 1');
      expect(text('inventory-partial-notice')).toContain('Galle Hub');
      expect(text('inventory-partial-notice')).toContain('not complete totals');
      expect(text('inventory-coverage')).toContain('(incomplete)');
    });

    it('shows an error, not empty stock, when every hub request fails', () => {
      start(shelters(), [hub('h1', 'Colombo Hub', 'Colombo')]);
      expectGet(inventoryUrl('h1')).flush({}, { status: 503, statusText: 'Unavailable' });
      component.setTab('inventory');
      render();
      expect(byTestId('inventory-list-error')).not.toBeNull();
      expect(text('kpi-total-inventory')).toBe('N/A');
      expect(byTestId('inventory-list-empty')).toBeNull();
    });

    it('shows an empty state when there are no active hubs', () => {
      start(shelters(), []);
      component.setTab('inventory');
      render();
      expect(text('inventory-list-empty')).toContain('There are no active relief hubs.');
      expect(text('kpi-total-inventory')).toBe('0');
    });

    it('shows pending inbound as Not available and disables low-stock thresholds', () => {
      startInventory();
      expect(text('kpi-pending-inbound')).toBe('Not available');
      expect(text('pending-inbound-exclusion-notice')).toContain('Pending Inbound Handover: Not available');
      expect((byTestId('low-stock-option') as HTMLOptionElement).disabled).toBe(true);
    });

    it('shows a fully reserved item without subtracting reserved stock twice', () => {
      startInventory();
      component.selectInventory('i-water');
      render();
      expect(text('detail-on-hand')).toBe('60');
      expect(text('detail-reserved')).toBe('60');
      expect(text('detail-available')).toBe('0');
      expect(text('zero-available-alert')).toContain('All 60 litres on hand are reserved');
      expect(text('detail-threshold')).toContain('Not available');

      // Sorted by item name: Blankets, Rice, Water.
      expect(component.canNavigateNextInventory()).toBe(false);
      component.selectPreviousInventory();
      render();
      expect(text('detail-inventory-name')).toBe('Rice');
      expect(text('detail-on-hand')).toBe('110');
      expect(text('detail-available')).toBe('70');
    });

    it('filters by hub district and stock level', () => {
      startInventory();
      component.inventoryDistrictFilter.set('Colombo');
      expect(component.filteredInventory().map((i) => i.id).sort()).toEqual(['i-rice', 'i-water']);
      component.inventoryStockFilter.set('zero-available');
      expect(component.filteredInventory().map((i) => i.id)).toEqual(['i-water']);
    });
  });

  describe('Layout', () => {
    it('keeps the full-width root without centered max-width caps', () => {
      start();
      const rootDiv = compiled.firstElementChild as HTMLElement;
      expect(rootDiv.classList.contains('w-full')).toBe(true);
      expect(rootDiv.classList.contains('min-w-0')).toBe(true);
      expect(rootDiv.className).not.toMatch(/max-w-[a-z0-9]+/);
    });
  });
});
