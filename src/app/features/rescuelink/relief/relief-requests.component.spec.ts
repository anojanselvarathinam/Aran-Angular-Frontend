import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RESCUELINK_DEMO_MODE } from '../rescuelink-admin-api.service';
import { ReliefRequestsComponent } from './relief-requests.component';

describe('ReliefRequestsComponent', () => {
  let component: ReliefRequestsComponent;
  let fixture: ComponentFixture<ReliefRequestsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReliefRequestsComponent],
      // These specs cover the page UI with its labelled demo fixtures; live API behaviour is in *.live.spec.ts.
      providers: [{ provide: RESCUELINK_DEMO_MODE, useValue: true }],
    }).compileComponents();

    fixture = TestBed.createComponent(ReliefRequestsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the relief requests component', () => {
    expect(component).toBeTruthy();
  });

  it('should render the demo badge and page heading', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const h1 = compiled.querySelector('h1');
    expect(h1?.textContent?.trim()).toBe('Relief Requests');

    const badge = compiled.querySelector('span.rounded-full');
    expect(badge?.textContent).toContain('Proposed workflow · Demo data only');
  });

  it('should derive KPI summary counts dynamically from the mock fixtures', () => {
    // 6 total requests: 2 Pending, 3 In Coordination, 1 Fulfilled
    expect(component.totalRequestsCount()).toBe(6);
    expect(component.pendingCount()).toBe(2);
    expect(component.inCoordinationCount()).toBe(3);
    expect(component.fulfilledCount()).toBe(1);

    const compiled = fixture.nativeElement as HTMLElement;
    const totalEl = compiled.querySelector('[data-testid="kpi-total-requests"]');
    const pendingEl = compiled.querySelector('[data-testid="kpi-pending"]');
    const inCoordEl = compiled.querySelector('[data-testid="kpi-in-coordination"]');
    const fulfilledEl = compiled.querySelector('[data-testid="kpi-fulfilled"]');

    expect(totalEl?.textContent?.trim()).toBe('6');
    expect(pendingEl?.textContent?.trim()).toBe('2');
    expect(inCoordEl?.textContent?.trim()).toBe('3');
    expect(fulfilledEl?.textContent?.trim()).toBe('1');
  });

  it('should filter requests by search query, status, need type, and district', () => {
    // 1. Search by Request ID
    component.searchQuery.set('RR-1002');
    fixture.detectChanges();
    expect(component.filteredRequests().length).toBe(1);
    expect(component.filteredRequests()[0].id).toBe('RR-1002');

    // 2. Filter by Status
    component.searchQuery.set('');
    component.statusFilter.set('Fulfilled');
    fixture.detectChanges();
    expect(component.filteredRequests().length).toBe(1);
    expect(component.filteredRequests()[0].id).toBe('RR-1003');

    // 3. Filter by Need Type
    component.statusFilter.set('all');
    component.needTypeFilter.set('Blankets & Bedding');
    fixture.detectChanges();
    expect(component.filteredRequests().length).toBe(1);
    expect(component.filteredRequests()[0].id).toBe('RR-1002');

    // 4. Filter by District
    component.needTypeFilter.set('all');
    component.districtFilter.set('Colombo');
    fixture.detectChanges();
    expect(component.filteredRequests().length).toBe(2);
    expect(component.filteredRequests().every((r) => r.district === 'Colombo')).toBe(true);

    // 5. Reset Filters
    component.clearFilters();
    fixture.detectChanges();
    expect(component.filteredRequests().length).toBe(6);
  });

  it('should show an empty state when no requests match the filters', () => {
    component.searchQuery.set('NonExistent-RR-9999');
    fixture.detectChanges();

    expect(component.filteredRequests().length).toBe(0);

    const compiled = fixture.nativeElement as HTMLElement;
    const tableText = compiled.querySelector('table')?.textContent || '';
    expect(tableText).toContain('No requests match the selected filters');
  });

  it('should update the details panel when a request is selected', () => {
    component.selectRequest('RR-1002');
    fixture.detectChanges();

    expect(component.selectedRequest()?.id).toBe('RR-1002');

    const compiled = fixture.nativeElement as HTMLElement;
    const requestIdEl = compiled.querySelector('[data-testid="detail-request-id"]');
    expect(requestIdEl?.textContent?.trim()).toBe('RR-1002');
    expect(compiled.textContent).toContain('Galle Coastal Shelter');
  });

  it('should calculate partial fulfillment and keep units strictly separate', () => {
    // Select RR-1004 (Dry Ration Food Packs: 100 requested, 60 confirmed received)
    component.selectRequest('RR-1004');
    fixture.detectChanges();

    const current = component.selectedRequest()!;
    expect(current).toBeDefined();

    const item = current.items[0];
    expect(item.name).toBe('Dry Ration Food Packs');
    expect(item.unit).toBe('packs');
    expect(item.requested).toBe(100);
    expect(item.confirmedReceived).toBe(60);

    // Still needed calculation
    const stillNeeded = component.calculateStillNeeded(item);
    expect(stillNeeded).toBe(40);

    const percent = component.calculateConfirmedPercentage(item);
    expect(percent).toBe(60);

    // Check DOM elements
    const compiled = fixture.nativeElement as HTMLElement;
    const requestedEl = compiled.querySelector('[data-testid="item-requested"]');
    const confirmedEl = compiled.querySelector('[data-testid="item-confirmed"]');
    const stillNeededEl = compiled.querySelector('[data-testid="item-still-needed"]');

    expect(requestedEl?.textContent?.trim()).toBe('100 packs');
    expect(confirmedEl?.textContent?.trim()).toBe('60 packs');
    expect(stillNeededEl?.textContent?.trim()).toBe('40 packs');

    // Verify units are never blended together for multi-item requests (e.g. RR-1001)
    const rr1001 = component.allRequests().find((r) => r.id === 'RR-1001')!;
    const summary = component.getItemSummary(rr1001.items);
    expect(summary).toContain('10 packs (Food Packs)');
    expect(summary).toContain('10 bottles (Drinking Water (5L))');
    expect(summary).not.toContain('20 items');
  });

  it('should NOT reduce remaining need for unconfirmed pending handovers', () => {
    // RR-1004 has 100 requested, 60 confirmed, and 40 pending handover from donor DON-2041
    component.selectRequest('RR-1004');
    fixture.detectChanges();

    const current = component.selectedRequest()!;
    const item = current.items[0];
    expect(item.pendingHandover).toBe(40);

    // The remaining need MUST stay 40, NOT 0!
    const stillNeeded = component.calculateStillNeeded(item);
    expect(stillNeeded).toBe(40);

    const compiled = fixture.nativeElement as HTMLElement;
    const alertEl = compiled.querySelector('[data-testid="pending-handover-alert"]');
    expect(alertEl).not.toBeNull();
    expect(alertEl?.textContent).toContain('Receiver confirmation pending');
    expect(alertEl?.textContent).toContain(
      'Receiver confirmation pending does not reduce remaining need until confirmed'
    );

    // RR-1004 status must remain 'In Coordination' (NOT 'Fulfilled') because remaining need > 0
    expect(current.status).toBe('In Coordination');
  });

  it('should only treat a request as Fulfilled when all requested items are confirmed received', () => {
    // RR-1003 is fulfilled: 5 requested, 5 confirmed received
    const fulfilledReq = component.allRequests().find((r) => r.id === 'RR-1003')!;
    expect(fulfilledReq.status).toBe('Fulfilled');
    expect(
      fulfilledReq.items.every((item) => (item.confirmedReceived ?? 0) >= item.requested)
    ).toBe(true);

    // RR-1004 has unconfirmed remaining items, so it cannot be Fulfilled
    const partialReq = component.allRequests().find((r) => r.id === 'RR-1004')!;
    expect(partialReq.status).not.toBe('Fulfilled');
    expect(
      partialReq.items.every((item) => (item.confirmedReceived ?? 0) >= item.requested)
    ).toBe(false);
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
    expect(fixture.nativeElement.querySelector('[data-testid="relief-details-view"]')).toBeNull();

    // Click View Details button for RR-1001
    const viewBtn = fixture.nativeElement.querySelector('[data-testid="view-details-RR-1001"]') as HTMLButtonElement;
    expect(viewBtn).not.toBeNull();
    viewBtn.click();
    fixture.detectChanges();

    // Full-page details view should now be displayed
    expect(component.isDetailView()).toBe(true);
    const detailsView = fixture.nativeElement.querySelector('[data-testid="relief-details-view"]') as HTMLElement;
    expect(detailsView).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="detail-request-id"]')?.textContent?.trim()).toBe('RR-1001');

    // Click Back to Requests button
    const backBtn = fixture.nativeElement.querySelector('[data-testid="back-to-list-btn"]') as HTMLButtonElement;
    expect(backBtn).not.toBeNull();
    backBtn.click();
    fixture.detectChanges();

    expect(component.isDetailView()).toBe(false);
    expect(fixture.nativeElement.querySelector('[data-testid="relief-details-view"]')).toBeNull();
  });

  it('should navigate between previous and next records within the details view', () => {
    // Open first record (RR-1001)
    component.openDetails('RR-1001');
    fixture.detectChanges();

    expect(component.currentRecordIndex()).toBe(0);
    expect(component.canNavigatePrevious()).toBe(false);
    expect(component.canNavigateNext()).toBe(true);

    const counter = fixture.nativeElement.querySelector('[data-testid="record-counter"]');
    expect(counter?.textContent?.trim()).toBe('1 / 6');

    // Navigate next
    component.selectNext();
    fixture.detectChanges();

    expect(component.selectedRequest()?.id).toBe('RR-1002');
    expect(component.currentRecordIndex()).toBe(1);
    expect(component.canNavigatePrevious()).toBe(true);
    expect(counter?.textContent?.trim()).toBe('2 / 6');

    // Navigate previous
    component.selectPrevious();
    fixture.detectChanges();

    expect(component.selectedRequest()?.id).toBe('RR-1001');
    expect(component.currentRecordIndex()).toBe(0);
  });

  it('should not open details or select when clicking a table row', () => {
    const row = fixture.nativeElement.querySelector('[data-testid="row-RR-1002"]') as HTMLTableRowElement;
    expect(row).not.toBeNull();
    expect(row.hasAttribute('tabindex')).toBe(false);
    row.click();
    fixture.detectChanges();
    expect(component.isDetailView()).toBe(false);
  });
});
