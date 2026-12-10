import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PaymentsComponent } from './payments.component';

describe('PaymentsComponent', () => {
  let component: PaymentsComponent;
  let fixture: ComponentFixture<PaymentsComponent>;
  let compiled: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentsComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(PaymentsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    compiled = fixture.nativeElement as HTMLElement;
  });

  it('should create the payments component', () => {
    expect(component).toBeTruthy();
  });

  it('should render Payments title and Simulated · No real payments badge', () => {
    expect(compiled.querySelector('h1')?.textContent).toContain('Payments');
    expect(compiled.textContent).toContain('Simulated · No real payments');
    expect(compiled.textContent).toContain(
      'Customer payment tracking and settlement status for NearFix service bookings.'
    );
  });

  it('should render the completed and paid demo booking (NF-6840) by default', () => {
    expect(component.selectedBookingId()).toBe('NF-6840');

    // 4 Summary cards
    expect(compiled.textContent).toContain('NF-6840');
    expect(compiled.textContent).toContain('Completed');
    expect(compiled.textContent).toContain('Yes');
    expect(compiled.textContent).toContain('Today, 04:30 PM');

    // Financial breakdown
    expect(compiled.textContent).toContain('Financial Summary (NF-6840)');
    expect(compiled.textContent).toContain('Labor Amount');
    expect(compiled.textContent).toContain('15,000');
    expect(compiled.textContent).toContain('Materials / Parts');
    expect(compiled.textContent).toContain('5,000');
    expect(compiled.textContent).toContain('Total paid by customer');
    expect(compiled.textContent).toContain('20,000');
  });

  it('should not contain commission rows in the financial breakdown', () => {
    expect(compiled.textContent).not.toContain('Commission Assessed');
    expect(compiled.textContent).not.toContain('Commission Due');
    expect(compiled.textContent).not.toContain('Commission Collected');
  });

  it('should switch to the in-progress pending booking (NF-7210) showing Quoted total and Payment pending', () => {
    component.selectBooking('NF-7210');
    fixture.detectChanges();

    expect(component.selectedBookingId()).toBe('NF-7210');

    // 4 Summary cards for NF-7210
    expect(compiled.textContent).toContain('NF-7210');
    expect(compiled.textContent).toContain('In Progress');
    expect(compiled.textContent).toContain('Payment pending');
    expect(compiled.textContent).toContain('Pending completion');

    // Financial breakdown for NF-7210
    expect(compiled.textContent).toContain('Financial Summary (NF-7210)');
    expect(compiled.textContent).toContain('Labor Amount');
    expect(compiled.textContent).toContain('15,000');
    expect(compiled.textContent).toContain('Materials / Parts');
    expect(compiled.textContent).toContain('5,000');
    expect(compiled.textContent).toContain('Quoted total');
    expect(compiled.textContent).toContain('20,000');

    // Label should NOT be "Total paid by customer" when payment is pending
    const summaryCard = compiled.querySelector('section[aria-labelledby="financial-heading"]');
    expect(summaryCard?.textContent).not.toContain('Total paid by customer');
    expect(summaryCard?.textContent).toContain('Quoted total');
    expect(summaryCard?.textContent).toContain('Payment pending');

    // Commission rows must still be absent
    expect(compiled.textContent).not.toContain('Commission Assessed');
    expect(compiled.textContent).not.toContain('Commission Due');
    expect(compiled.textContent).not.toContain('Commission Collected');
  });

  it('should ensure page root has w-full min-w-0 without max-w-* or mx-auto', () => {
    const root = compiled.firstElementChild as HTMLElement;
    expect(root.classList.contains('w-full')).toBe(true);
    expect(root.classList.contains('min-w-0')).toBe(true);
    expect(root.className).not.toMatch(/max-w-/);
    expect(root.className).not.toMatch(/\bmx-auto\b/);
  });
});
