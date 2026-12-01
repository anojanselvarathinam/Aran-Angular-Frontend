import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ServiceProvidersComponent } from './service-providers.component';

describe('ServiceProvidersComponent', () => {
  let component: ServiceProvidersComponent;
  let fixture: ComponentFixture<ServiceProvidersComponent>;
  let compiled: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ServiceProvidersComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ServiceProvidersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    compiled = fixture.nativeElement as HTMLElement;
  });

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  it('should render Service Providers title and Demo Data badge', () => {
    expect(compiled.querySelector('h1')?.textContent).toContain('Service Providers');
    expect(compiled.textContent).toContain('Demo Data');
    expect(compiled.textContent).toContain(
      'Verify provider registrations, documents and service eligibility.'
    );
  });

  it('should calculate and display derived summary counts', () => {
    expect(component.totalProvidersCount()).toBe(68);
    expect(component.queueCount()).toBe(12);
    expect(component.verifiedCount()).toBe(49);
    expect(component.reVerificationCount()).toBe(7);

    expect(compiled.textContent).toContain('Total Providers');
    expect(compiled.textContent).toContain('68');
    expect(compiled.textContent).toContain('Verification Queue');
    expect(compiled.textContent).toContain('12');
    expect(compiled.textContent).toContain('Verified');
    expect(compiled.textContent).toContain('49');
    expect(compiled.textContent).toContain('Re-Verification');
    expect(compiled.textContent).toContain('7');
  });

  it('should filter providers by tab selection and order tabs as All, Verification Queue, Verified Providers, Re-Verification', () => {
    const tabs = Array.from(compiled.querySelectorAll('[role="tab"]')).map((el) => el.textContent?.trim() ?? '');
    expect(tabs.length).toBe(4);
    expect(tabs[0]).toContain('All');
    expect(tabs[1]).toContain('Verification Queue');
    expect(tabs[2]).toContain('Verified Providers');
    expect(tabs[3]).toContain('Re-Verification');

    // Default tab is 'queue' with 12 items
    expect(component.activeTabFilter()).toBe('queue');
    expect(component.filteredProviders().length).toBe(12);

    // Switch to verified tab
    component.selectTab('verified');
    fixture.detectChanges();
    expect(component.activeTabFilter()).toBe('verified');
    expect(component.filteredProviders().length).toBe(49);

    // Switch to re-verification tab
    component.selectTab('re-verification');
    fixture.detectChanges();
    expect(component.activeTabFilter()).toBe('re-verification');
    expect(component.filteredProviders().length).toBe(7);

    // Switch to all
    component.selectTab('all');
    fixture.detectChanges();
    expect(component.activeTabFilter()).toBe('all');
    expect(component.filteredProviders().length).toBe(68);
  });

  it('should filter providers by search query and category', () => {
    // Search by name
    component.searchQuery.set('Kavinda');
    fixture.detectChanges();
    const filteredByName = component.filteredProviders();
    expect(filteredByName.length).toBeGreaterThan(0);
    expect(filteredByName.every((p) => p.name.includes('Kavinda'))).toBe(true);

    // Clear search, filter by category
    component.searchQuery.set('');
    component.selectedCategory.set('Plumbing');
    fixture.detectChanges();
    const filteredByCategory = component.filteredProviders();
    expect(filteredByCategory.length).toBeGreaterThan(0);
    expect(filteredByCategory.every((p) => p.category === 'Plumbing')).toBe(true);
  });

  it('should allow selecting a provider and inspect evidence checks', () => {
    // Initial selection is SP-2031
    expect(component.selectedProvider().id).toBe('SP-2031');
    component.selectProvider('SP-2031');
    fixture.detectChanges();
    expect(compiled.textContent).toContain('Provider Verification – SP-2031 (Nimal Perera)');
    expect(compiled.textContent).toContain('NIC (Front)');
    expect(compiled.textContent).toContain('NIC (Back)');
    expect(compiled.textContent).toContain('Service Certificate');
    expect(compiled.textContent).toContain('Work Sample');

    // Select SP-2032
    component.selectProvider('SP-2032');
    fixture.detectChanges();

    expect(component.selectedProvider().id).toBe('SP-2032');
    expect(compiled.textContent).toContain('Provider Verification – SP-2032 (Kavinda Silva)');
    expect(compiled.textContent).toContain('Documents Pending');
    expect(compiled.textContent).toContain('Dehiwala-Mount Lavinia');
  });

  it('should have disabled approval and request update buttons with explanatory note', () => {
    component.selectProvider('SP-2031');
    fixture.detectChanges();
    const buttons = compiled.querySelectorAll('button[disabled]');
    expect(buttons.length).toBeGreaterThanOrEqual(2);

    const approveBtn = Array.from(buttons).find((b) => b.textContent?.includes('Approve'));
    const requestBtn = Array.from(buttons).find((b) => b.textContent?.includes('Request Update'));

    expect(approveBtn).toBeDefined();
    expect(approveBtn?.getAttribute('aria-disabled')).toBe('true');
    expect(requestBtn).toBeDefined();
    expect(requestBtn?.getAttribute('aria-disabled')).toBe('true');

    expect(compiled.textContent).toContain(
      'Approval and status change actions are disabled in this demo preview.'
    );
  });

  it('should support multi-column sorting and direction toggling', () => {
    component.selectTab('all');
    fixture.detectChanges();

    // Default sort by ID asc
    expect(component.sortColumn()).toBe('id');
    expect(component.sortDirection()).toBe('asc');

    // Toggle to desc
    component.toggleSort('id');
    fixture.detectChanges();
    expect(component.sortDirection()).toBe('desc');

    // Sort by name
    component.toggleSort('name');
    fixture.detectChanges();
    expect(component.sortColumn()).toBe('name');
    expect(component.sortDirection()).toBe('asc');
    const sorted = component.sortedProviders();
    expect(sorted[0].name.localeCompare(sorted[1].name)).toBeLessThanOrEqual(0);
  });

  it('should paginate providers list correctly with page size control', () => {
    component.selectTab('all'); // 68 total records
    fixture.detectChanges();

    expect(component.pageSize()).toBe(10);
    expect(component.totalPages()).toBe(7);
    expect(component.currentPage()).toBe(1);
    expect(component.paginatedProviders().length).toBe(10);

    // Next page
    component.nextPage();
    fixture.detectChanges();
    expect(component.currentPage()).toBe(2);

    // Prev page
    component.prevPage();
    fixture.detectChanges();
    expect(component.currentPage()).toBe(1);

    // Change page size to 25
    component.pageSize.set(25);
    fixture.detectChanges();
    expect(component.totalPages()).toBe(3);
    expect(component.paginatedProviders().length).toBe(25);
  });

  it('should reset filters and return to initial state', () => {
    component.searchQuery.set('Test');
    component.selectedCategory.set('Plumbing');
    fixture.detectChanges();
    expect(component.hasActiveFilters()).toBe(true);

    component.clearFilters();
    fixture.detectChanges();
    expect(component.searchQuery()).toBe('');
    expect(component.selectedCategory()).toBe('all');
    expect(component.hasActiveFilters()).toBe(false);
  });

  it('should ensure page root has w-full min-w-0 without max-w-* or mx-auto', () => {
    const root = compiled.firstElementChild as HTMLElement;
    expect(root.classList.contains('w-full')).toBe(true);
    expect(root.classList.contains('min-w-0')).toBe(true);
    expect(root.className).not.toMatch(/max-w-/);
    expect(root.className).not.toMatch(/\bmx-auto\b/);
  });

  it('should open details only via View Details button and not when clicking a table row', () => {
    const firstRow = compiled.querySelector('tbody tr') as HTMLTableRowElement;
    expect(firstRow).not.toBeNull();
    firstRow.click();
    fixture.detectChanges();
    expect(component.isDetailView()).toBe(false);

    const viewBtn = compiled.querySelector('[data-testid^="view-details-"]') as HTMLButtonElement;
    expect(viewBtn).not.toBeNull();
    viewBtn.click();
    fixture.detectChanges();
    expect(component.isDetailView()).toBe(true);
  });
});
