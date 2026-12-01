import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ServiceBookingDetailComponent } from './service-booking-detail.component';

describe('ServiceBookingDetailComponent', () => {
  let component: ServiceBookingDetailComponent;
  let fixture: ComponentFixture<ServiceBookingDetailComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ServiceBookingDetailComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(ServiceBookingDetailComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  it('should render Service Booking – NF-7210 and Demo Data badge', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Service Booking – NF-7210');
    expect(compiled.textContent).toContain('Demo Data');
    expect(compiled.textContent).toContain('Booking details, approved itemized quote and job status.');
  });

  it('should render summary strip with Customer, Provider, Service, Booked On, and In Progress status', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Kasun Fernando');
    expect(compiled.textContent).toContain('Nimal Perera');
    expect(compiled.textContent).toContain('SP-2031');
    expect(compiled.textContent).toContain('Plumbing Repair');
    expect(compiled.textContent).toContain('Today, 10:20 AM');
    expect(compiled.textContent).toContain('In Progress');
  });

  it('should render Itemized Quote with labor, materials, total payable, and read-only Approved badge', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Itemized Quote (Customer Approved)');
    expect(compiled.textContent).toContain('Labor Charge (Eligible)');
    expect(compiled.textContent).toContain('15,000');
    expect(compiled.textContent).toContain('Materials / Parts (Excluded)');
    expect(compiled.textContent).toContain('5,000');
    expect(compiled.textContent).toContain('Total (Payable)');
    expect(compiled.textContent).toContain('20,000');

    // Read-only Approved badge
    const approvedBadge = compiled.querySelector('[aria-label="Quote Approved by Customer"]');
    expect(approvedBadge).not.toBeNull();
    expect(approvedBadge?.textContent).toContain('Approved');
  });

  it('should render 6-step timeline with 3 completed, 1 ongoing, and 2 pending steps', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Booking Status Timeline');
    expect(compiled.textContent).toContain('Booking Requested');
    expect(compiled.textContent).toContain('Quote Submitted');
    expect(compiled.textContent).toContain('Quote Approved by Customer');
    expect(compiled.textContent).toContain('Service In Progress');
    expect(compiled.textContent).toContain('Job Completed');
    expect(compiled.textContent).toContain('Payment Confirmed');

    expect(component.timeline[0].state).toBe('completed');
    expect(component.timeline[1].state).toBe('completed');
    expect(component.timeline[2].state).toBe('completed');
    expect(component.timeline[3].state).toBe('ongoing');
    expect(component.timeline[4].state).toBe('pending');
    expect(component.timeline[5].state).toBe('pending');
  });

  it('should confirm that the approved quote and pending payment can appear together without implying payment confirmation', () => {
    const compiled = fixture.nativeElement as HTMLElement;

    // 1. Verify Quote is customer approved
    expect(component.quote.status).toBe('Approved');
    expect(component.quote.isCustomerApproved).toBe(true);
    expect(compiled.textContent).toContain('Approved');

    // 2. Verify Payment Confirmed step remains strictly pending
    const paymentStep = component.timeline.find((step) => step.title === 'Payment Confirmed');
    expect(paymentStep).toBeDefined();
    expect(paymentStep?.state).toBe('pending');
    expect(paymentStep?.timeOrStatus).toBe('Pending');

    // 3. Verify Job Completed also remains pending while service is in progress
    const jobStep = component.timeline.find((step) => step.title === 'Job Completed');
    expect(jobStep?.state).toBe('pending');

    // 4. Verify informative note in DOM that customer quote approval does not imply payment settlement
    expect(compiled.textContent).toContain(
      'Record of customer approval. Does not imply payment settlement.'
    );
  });

  it('should format summary card to wrap values without truncate ellipses and maintain responsive grid classes', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const summarySection = compiled.querySelector('section[aria-label="Booking Summary"]');
    expect(summarySection).not.toBeNull();

    // Verify summary container does not cause overflow
    expect(summarySection?.classList.contains('w-full')).toBe(true);
    expect(summarySection?.classList.contains('min-w-0')).toBe(true);

    // Verify responsive grid configuration: fewer columns on tablet/mobile and 5 on desktop
    const gridEl = summarySection?.querySelector('.grid');
    expect(gridEl).not.toBeNull();
    expect(gridEl?.classList.contains('grid-cols-1')).toBe(true);
    expect(gridEl?.classList.contains('sm:grid-cols-2')).toBe(true);
    expect(gridEl?.classList.contains('md:grid-cols-3')).toBe(true);
    expect(gridEl?.classList.contains('xl:grid-cols-5')).toBe(true);

    // Ensure none of the summary values have truncate (which forces ellipses)
    const summaryTextValues = summarySection?.querySelectorAll('span.break-words');
    expect(summaryTextValues?.length).toBeGreaterThanOrEqual(4);
    summaryTextValues?.forEach((el) => {
      expect(el.classList.contains('truncate')).toBe(false);
    });

    // Ensure status badge is readable with whitespace-nowrap
    const statusBadge = summarySection?.querySelector('.admin-status-badge');
    expect(statusBadge).not.toBeNull();
    expect(statusBadge?.classList.contains('whitespace-nowrap')).toBe(true);
  });

  it('should maintain responsive layout for details grid, status pill, and provider id', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const summarySection = compiled.querySelector('section[aria-label="Booking Summary"]');
    expect(summarySection).not.toBeNull();

    // Check status pill container responsive column spans
    const statusContainer = summarySection?.querySelector('.sm\\:col-span-2');
    expect(statusContainer).not.toBeNull();
    expect(statusContainer?.classList.contains('md:col-span-1')).toBe(true);
    expect(statusContainer?.classList.contains('xl:col-span-1')).toBe(true);

    // Check provider id whitespace handling
    const providerSpan = summarySection?.querySelector('span.whitespace-nowrap');
    expect(providerSpan?.textContent).toContain('(SP-2031)');

    // Verify main content two-column responsive grid (Itemized Quote & Timeline)
    const detailsGrid = compiled.querySelector('.grid.grid-cols-1.lg\\:grid-cols-2');
    expect(detailsGrid).not.toBeNull();
  });
});
