import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ComplaintsDisputesComponent } from './complaints-disputes.component';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

describe('ComplaintsDisputesComponent', () => {
  let component: ComplaintsDisputesComponent;
  let fixture: ComponentFixture<ComplaintsDisputesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ComplaintsDisputesComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(ComplaintsDisputesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  it('should display the "Demo data · Read-only preview" badge', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Demo data · Read-only preview');
  });

  it('should derive 4 KPI summary counts from synthetic records', () => {
    const totalCount = component.totalComplaintsCount();
    const openCount = component.openCount();
    const underReviewCount = component.underReviewCount();
    const resolvedCount = component.resolvedCount();

    expect(totalCount).toBe(6);
    expect(openCount).toBe(2);
    expect(underReviewCount).toBe(2);
    expect(resolvedCount).toBe(2);

    const compiled = fixture.nativeElement as HTMLElement;
    const totalEl = compiled.querySelector('[data-testid="kpi-total-complaints"]');
    const openEl = compiled.querySelector('[data-testid="kpi-open-complaints"]');
    const underReviewEl = compiled.querySelector('[data-testid="kpi-under-review"]');
    const resolvedEl = compiled.querySelector('[data-testid="kpi-resolved"]');

    expect(totalEl?.textContent?.trim()).toBe('6');
    expect(openEl?.textContent?.trim()).toBe('2');
    expect(underReviewEl?.textContent?.trim()).toBe('2');
    expect(resolvedEl?.textContent?.trim()).toBe('2');
  });

  it('should filter complaints by Complaint ID and Booking ID search input', () => {
    // Search by Complaint ID
    component.searchQuery.set('CMP-1043');
    fixture.detectChanges();
    expect(component.filteredComplaints().length).toBe(1);
    expect(component.filteredComplaints()[0].id).toBe('CMP-1043');

    // Search by NearFix Booking ID
    component.searchQuery.set('NF-7210');
    fixture.detectChanges();
    expect(component.filteredComplaints().length).toBe(1);
    expect(component.filteredComplaints()[0].bookingId).toBe('NF-7210');

    // Clear search
    component.searchQuery.set('');
    fixture.detectChanges();
    expect(component.filteredComplaints().length).toBe(6);
  });

  it('should filter complaints by status', () => {
    component.statusFilter.set('Open');
    fixture.detectChanges();
    expect(component.filteredComplaints().length).toBe(2);
    expect(component.filteredComplaints().every((c) => c.status === 'Open')).toBe(true);

    component.statusFilter.set('Under Review');
    fixture.detectChanges();
    expect(component.filteredComplaints().length).toBe(2);
    expect(component.filteredComplaints().every((c) => c.status === 'Under Review')).toBe(true);

    component.statusFilter.set('Resolved');
    fixture.detectChanges();
    expect(component.filteredComplaints().length).toBe(2);
    expect(component.filteredComplaints().every((c) => c.status === 'Resolved')).toBe(true);
  });

  it('should filter complaints by issue category', () => {
    component.issueTypeFilter.set('Workmanship Quality');
    fixture.detectChanges();
    expect(component.filteredComplaints().length).toBe(2);
    expect(component.filteredComplaints().every((c) => c.issueType === 'Workmanship Quality')).toBe(true);

    component.issueTypeFilter.set('Billing Discrepancy');
    fixture.detectChanges();
    expect(component.filteredComplaints().length).toBe(2);
    expect(component.filteredComplaints().every((c) => c.issueType === 'Billing Discrepancy')).toBe(true);
  });

  it('should reset filters when clearFilters() is called', () => {
    component.searchQuery.set('CMP-999');
    component.statusFilter.set('Open');
    component.issueTypeFilter.set('Property Damage');
    fixture.detectChanges();

    expect(component.filteredComplaints().length).toBe(0);

    component.clearFilters();
    fixture.detectChanges();

    expect(component.searchQuery()).toBe('');
    expect(component.statusFilter()).toBe('all');
    expect(component.issueTypeFilter()).toBe('all');
    expect(component.filteredComplaints().length).toBe(6);
  });

  it('should render empty state when no complaints match search/filter', () => {
    component.searchQuery.set('NONEXISTENT-ID-XYZ');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const emptyState = compiled.querySelector('[data-testid="empty-state"]');
    expect(emptyState).not.toBeNull();
    expect(emptyState?.textContent).toContain('No complaints found');
  });

  it('should link every complaint to a NearFix commercial booking', () => {
    const all = component.allComplaints();
    expect(all.length).toBeGreaterThan(0);
    all.forEach((record) => {
      expect(record.bookingId).toMatch(/^NF-\d+$/);
    });
  });

  it('should update selected complaint and details panel when selecting a complaint', () => {
    component.selectComplaint('CMP-1042');
    fixture.detectChanges();

    expect(component.selectedComplaintId()).toBe('CMP-1042');
    expect(component.selectedComplaint()?.id).toBe('CMP-1042');

    const compiled = fixture.nativeElement as HTMLElement;
    const bookingEl = compiled.querySelector('[data-testid="detail-booking-id"]');
    expect(bookingEl?.textContent?.trim()).toBe('NF-7211');
  });

  it('should clearly distinguish customer allegation from administrative/technical finding', () => {
    component.selectComplaint('CMP-1041');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const allegationSec = compiled.querySelector('[data-testid="allegation-section"]');
    const findingSec = compiled.querySelector('[data-testid="finding-section"]');

    expect(allegationSec).not.toBeNull();
    expect(allegationSec?.textContent).toContain('Customer Allegation');
    expect(allegationSec?.textContent).toContain('water leakage recurred');

    expect(findingSec).not.toBeNull();
    expect(findingSec?.textContent).toContain('Technical & Administrative Finding');
    expect(findingSec?.textContent).toContain('Awaiting on-site field re-inspection report');

    // Test a record with null verified finding (allegation only)
    component.selectComplaint('CMP-1042');
    fixture.detectChanges();

    expect(findingSec?.textContent).toContain('Pending administrative review');
  });

  it('should separate complaint status, job status, and payment status', () => {
    component.selectComplaint('CMP-1042');
    fixture.detectChanges();

    const record = component.selectedComplaint()!;
    expect(record.status).toBe('Open');
    expect(record.jobStatus).toBe('Completed');
    expect(record.paymentStatus).toBe('Payment Held');

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Status Breakdown (Operational & Financial Separation)');
  });

  it('should display synthetic review history audit trail with demo reviewer IDs', () => {
    component.selectComplaint('CMP-1041');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('SYS-AUTO');
    expect(compiled.textContent).toContain('ADM-02');
  });

  it('should keep dispute action buttons disabled in read-only preview mode', () => {
    component.selectComplaint('CMP-1041');
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const disabledButtons = Array.from(compiled.querySelectorAll('[data-testid="details-panel"] button[disabled]'));
    expect(disabledButtons.length).toBeGreaterThanOrEqual(3);
  });

  it('should contain full responsive width utility classes on root container', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const rootDiv = compiled.firstElementChild as HTMLElement;
    expect(rootDiv.classList.contains('w-full')).toBe(true);
    expect(rootDiv.classList.contains('min-w-0')).toBe(true);
  });

  it('should open details only via View Details button and not when clicking a table row', () => {
    const compiled = fixture.nativeElement as HTMLElement;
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
