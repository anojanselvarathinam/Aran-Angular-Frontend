import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DisasterAlertsComponent, DEMO_REFERENCE_TIME } from './disaster-alerts.component';

describe('DisasterAlertsComponent', () => {
  let component: DisasterAlertsComponent;
  let fixture: ComponentFixture<DisasterAlertsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DisasterAlertsComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(DisasterAlertsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the disaster alerts component', () => {
    expect(component).toBeTruthy();
  });

  it('should render the demo badge and page heading', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const h1 = compiled.querySelector('h1');
    expect(h1?.textContent?.trim()).toBe('Disaster Alerts');

    const badge = compiled.querySelector('span.rounded-full');
    expect(badge?.textContent).toContain('Demo Data · Not live warnings');
  });

  it('should compute KPI counts dynamically relative to the fixed reference time', () => {
    // 6 total alerts: 4 active (DA-1001, 1002, 1003, 1005), 2 expired (DA-1004, 1006), 2 unverified (DA-1003, 1006)
    expect(component.totalAlertsCount()).toBe(6);
    expect(component.activeAlertsCount()).toBe(4);
    expect(component.unverifiedAlertsCount()).toBe(2);
    expect(component.expiredAlertsCount()).toBe(2);

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('[data-testid="kpi-total-alerts"]')?.textContent?.trim()).toBe('6');
    expect(compiled.querySelector('[data-testid="kpi-active-alerts"]')?.textContent?.trim()).toBe('4');
    expect(compiled.querySelector('[data-testid="kpi-unverified-alerts"]')?.textContent?.trim()).toBe('2');
    expect(compiled.querySelector('[data-testid="kpi-expired-alerts"]')?.textContent?.trim()).toBe('2');
  });

  it('should filter alerts by district, active/expired status, and search query', () => {
    // 1. Filter by District
    component.districtFilter.set('Colombo');
    fixture.detectChanges();
    expect(component.filteredAlerts().length).toBe(1);
    expect(component.filteredAlerts()[0].id).toBe('DA-1001');

    // 2. Filter by Status (Active only)
    component.districtFilter.set('all');
    component.statusFilter.set('Active');
    fixture.detectChanges();
    expect(component.filteredAlerts().length).toBe(4);
    expect(component.filteredAlerts().every((a) => component.isAlertActive(a))).toBe(true);

    // 3. Filter by Status (Expired only)
    component.statusFilter.set('Expired');
    fixture.detectChanges();
    expect(component.filteredAlerts().length).toBe(2);
    expect(component.filteredAlerts().every((a) => !component.isAlertActive(a))).toBe(true);

    // 4. Search query
    component.statusFilter.set('all');
    component.searchQuery.set('DA-1004');
    fixture.detectChanges();
    expect(component.filteredAlerts().length).toBe(1);
    expect(component.filteredAlerts()[0].id).toBe('DA-1004');

    // 5. Reset Filters
    component.clearFilters();
    fixture.detectChanges();
    expect(component.filteredAlerts().length).toBe(6);
  });

  it('should show an empty state when no alerts match filters', () => {
    component.searchQuery.set('NON_EXISTENT_ID_9999');
    fixture.detectChanges();

    expect(component.filteredAlerts().length).toBe(0);

    const compiled = fixture.nativeElement as HTMLElement;
    const tableText = compiled.querySelector('table')?.textContent || '';
    expect(tableText).toContain('No disaster alerts match the selected filters');
  });

  it('should update the details panel when an alert is selected', () => {
    component.selectAlert('DA-1002');
    fixture.detectChanges();

    expect(component.selectedAlert()?.id).toBe('DA-1002');

    const compiled = fixture.nativeElement as HTMLElement;
    const detailId = compiled.querySelector('[data-testid="detail-alert-id"]');
    expect(detailId?.textContent?.trim()).toBe('DA-1002');
    expect(compiled.querySelector('[data-testid="detail-district"]')?.textContent?.trim()).toBe('Galle');
  });

  it('should clearly display source attribution on the selected alert', () => {
    component.selectAlert('DA-1001');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const sourceEl = compiled.querySelector('[data-testid="detail-source"]');
    expect(sourceEl?.textContent?.trim()).toBe('Public Hydrological Bulletin (Sample)');
  });

  it('should display separate text labels for expiry status and source verification', () => {
    // Select DA-1003: Active notice, but Unverified source (Not for publication)
    component.selectAlert('DA-1003');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const expiryEl = compiled.querySelector('[data-testid="detail-expiry-status"]');
    const verificationEl = compiled.querySelector('[data-testid="detail-verification-state"]');

    expect(expiryEl?.textContent).toContain('Active notice');
    expect(verificationEl?.textContent).toContain('Unverified source · Not for publication');

    // Unverified warning banner must be visible
    const unverifiedBanner = compiled.querySelector('[data-testid="unverified-warning-banner"]');
    expect(unverifiedBanner).not.toBeNull();
    expect(unverifiedBanner?.textContent).toContain('Not for publication');
  });

  it('should ensure expired notices are clearly labeled and do not look current', () => {
    // Select DA-1004: Expired notice, but Verified source
    component.selectAlert('DA-1004');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const expiryEl = compiled.querySelector('[data-testid="detail-expiry-status"]');
    const verificationEl = compiled.querySelector('[data-testid="detail-verification-state"]');

    expect(expiryEl?.textContent).toContain('Expired notice');
    expect(verificationEl?.textContent).toContain('Verified source');

    // Expired archive banner must be visible
    const expiredBanner = compiled.querySelector('[data-testid="expired-archive-banner"]');
    expect(expiredBanner).not.toBeNull();
    expect(expiredBanner?.textContent).toContain('Expired Notice · Historical Archive');
  });

  it('should maintain layout rules with w-full min-w-0 and no max-w-* or mx-auto on page root', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const rootEl = compiled.firstElementChild as HTMLElement;

    expect(rootEl).not.toBeNull();
    expect(rootEl.classList.contains('w-full')).toBe(true);
    expect(rootEl.classList.contains('min-w-0')).toBe(true);

    const classList = Array.from(rootEl.classList);
    const hasMaxWidth = classList.some((cls) => cls.startsWith('max-w-'));
    const hasMxAuto = classList.includes('mx-auto');

    expect(hasMaxWidth).toBe(false);
    expect(hasMxAuto).toBe(false);
  });

  it('should switch between list view and full-page details view on View Details and Back button click', () => {
    // Initially list view is displayed, details view is not
    expect(component.isDetailView()).toBe(false);
    expect(fixture.nativeElement.querySelector('[data-testid="alert-details-view"]')).toBeNull();

    // Click View Details button for DA-1001
    const viewBtn = fixture.nativeElement.querySelector('[data-testid="view-details-DA-1001"]') as HTMLButtonElement;
    expect(viewBtn).not.toBeNull();
    viewBtn.click();
    fixture.detectChanges();

    // Full-page details view should now be displayed
    expect(component.isDetailView()).toBe(true);
    const detailsView = fixture.nativeElement.querySelector('[data-testid="alert-details-view"]') as HTMLElement;
    expect(detailsView).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="detail-alert-id"]')?.textContent?.trim()).toBe('DA-1001');

    // Click Back to Alerts button
    const backBtn = fixture.nativeElement.querySelector('[data-testid="back-to-list-btn"]') as HTMLButtonElement;
    expect(backBtn).not.toBeNull();
    backBtn.click();
    fixture.detectChanges();

    expect(component.isDetailView()).toBe(false);
    expect(fixture.nativeElement.querySelector('[data-testid="alert-details-view"]')).toBeNull();
  });

  it('should navigate between previous and next alert records within the details view', () => {
    // Open first record (DA-1001)
    component.openDetails('DA-1001');
    fixture.detectChanges();

    expect(component.currentRecordIndex()).toBe(0);
    expect(component.canNavigatePrevious()).toBe(false);
    expect(component.canNavigateNext()).toBe(true);

    const counter = fixture.nativeElement.querySelector('[data-testid="record-counter"]');
    expect(counter?.textContent?.trim()).toBe('1 / 6');

    // Navigate next
    component.selectNext();
    fixture.detectChanges();

    expect(component.selectedAlert()?.id).toBe('DA-1002');
    expect(component.currentRecordIndex()).toBe(1);
    expect(component.canNavigatePrevious()).toBe(true);
    expect(counter?.textContent?.trim()).toBe('2 / 6');

    // Navigate previous
    component.selectPrevious();
    fixture.detectChanges();

    expect(component.selectedAlert()?.id).toBe('DA-1001');
    expect(component.currentRecordIndex()).toBe(0);
  });

  it('should not open details when clicking or pressing Enter on a table row', () => {
    const row = fixture.nativeElement.querySelector('[data-testid="row-DA-1001"]') as HTMLTableRowElement;
    expect(row).not.toBeNull();
    expect(row.hasAttribute('tabindex')).toBe(false);
    row.click();
    fixture.detectChanges();
    expect(component.isDetailView()).toBe(false);
  });
});
