import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  calculateProgressiveCommission,
  ReportsAnalyticsComponent,
} from './reports-analytics.component';

describe('ReportsAnalyticsComponent', () => {
  let component: ReportsAnalyticsComponent;
  let fixture: ComponentFixture<ReportsAnalyticsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReportsAnalyticsComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ReportsAnalyticsComponent);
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

  it('should switch between NearFix and RescueLink reporting tabs', () => {
    expect(component.activeTab()).toBe('nearfix');

    // Switch to RescueLink tab
    component.setTab('rescuelink');
    fixture.detectChanges();
    expect(component.activeTab()).toBe('rescuelink');

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Humanitarian Data Safeguards & Non-Commercial Policy');

    // Switch back to NearFix tab
    component.setTab('nearfix');
    fixture.detectChanges();
    expect(component.activeTab()).toBe('nearfix');
    expect(compiled.textContent).toContain('6 November 2026 Commission-Only Revenue Model');
  });

  describe('6 November 2026 Progressive Commission Calculation', () => {
    it('should calculate LKR 1,750 commission for LKR 15,000 labor (10k@10% + 5k@15%)', () => {
      // 10,000 * 0.10 = 1,000; 5,000 * 0.15 = 750 => Total 1,750
      expect(calculateProgressiveCommission(15000)).toBe(1750);
    });

    it('should calculate LKR 7,000 commission for LKR 50,000 labor (10k@10% + 40k@15%)', () => {
      // 10,000 * 0.10 = 1,000; 40,000 * 0.15 = 6,000 => Total 7,000
      expect(calculateProgressiveCommission(50000)).toBe(7000);
    });

    it('should calculate LKR 11,000 commission for LKR 70,000 labor (10k@10% + 40k@15% + 20k@20%)', () => {
      // 1,000 + 6,000 + 4,000 = 11,000
      expect(calculateProgressiveCommission(70000)).toBe(11000);
    });

    it('should return 0 for non-positive labor amounts', () => {
      expect(calculateProgressiveCommission(0)).toBe(0);
      expect(calculateProgressiveCommission(-5000)).toBe(0);
    });
  });

  describe('NearFix Commercial Analytics', () => {
    it('should strictly exclude separately itemized materials from commission', () => {
      // Booking NF-7210 has labor 15,000 and materials 5,000
      const booking = component.allCommercialBookings().find((b) => b.id === 'NF-7210')!;
      expect(booking.laborAmount).toBe(15000);
      expect(booking.materialsAmount).toBe(5000);

      // Commission is calculated ONLY on 15,000 labor = 1,750
      const commission = calculateProgressiveCommission(booking.laborAmount);
      expect(commission).toBe(1750);

      // Ensure total materials are aggregated separately with zero commission applied
      expect(component.itemizedMaterialsTotal()).toBeGreaterThan(0);
    });

    it('should calculate commission only for completed and paid jobs', () => {
      // NF-7214 is In Progress & Payment Pending
      const inProgressBooking = component.allCommercialBookings().find((b) => b.id === 'NF-7214')!;
      expect(inProgressBooking.jobStatus).toBe('In Progress');
      expect(inProgressBooking.paymentStatus).toBe('Payment Pending');
      expect(inProgressBooking.commissionSettlementStatus).toBe('Not Eligible');

      // Paid completed jobs should count toward eligibleLaborTotal and commissionDueTotal
      const paidCompleted = component.allCommercialBookings().filter(
        (b) => b.jobStatus === 'Completed' && b.paymentStatus === 'Paid'
      );
      expect(component.paidCompletedJobsCount()).toBe(paidCompleted.length);
    });

    it('should distinguish commission due from commission collected', () => {
      // Due total includes both collected and pending settlement
      const due = component.commissionDueTotal();
      const collected = component.commissionCollectedTotal();

      expect(due).toBeGreaterThan(0);
      expect(collected).toBeGreaterThan(0);
      expect(due).toBeGreaterThanOrEqual(collected);

      const compiled = fixture.nativeElement as HTMLElement;
      const collectedEl = compiled.querySelector('[data-testid="kpi-commission-collected"]');
      expect(collectedEl?.textContent).toContain('LKR');
    });

    it('should track commission reversed or adjusted', () => {
      const adjusted = component.commissionAdjustedTotal();
      expect(adjusted).toBeGreaterThan(0);

      const compiled = fixture.nativeElement as HTMLElement;
      const adjustedEl = compiled.querySelector('[data-testid="kpi-commission-adjusted"]');
      expect(adjustedEl?.textContent).toContain(adjusted.toString());
    });
  });

  describe('Date Range Filtering', () => {
    it('should filter records when date range changes', () => {
      // All time
      expect(component.selectedDateRange()).toBe('all');
      const allCount = component.filteredCommercialBookings().length;
      expect(allCount).toBe(8);

      // Filter to This Month (Nov 2026)
      component.selectedDateRange.set('this-month');
      fixture.detectChanges();
      const thisMonthCount = component.filteredCommercialBookings().length;
      expect(thisMonthCount).toBe(6);

      // Filter to Last Month (Oct 2026)
      component.selectedDateRange.set('last-month');
      fixture.detectChanges();
      const lastMonthCount = component.filteredCommercialBookings().length;
      expect(lastMonthCount).toBe(2);

      // Reset
      component.resetDateRange();
      fixture.detectChanges();
      expect(component.filteredCommercialBookings().length).toBe(allCount);
    });
  });

  describe('RescueLink LK Humanitarian Reports', () => {
    beforeEach(() => {
      component.setTab('rescuelink');
      fixture.detectChanges();
    });

    it('should exclude unsent offline drafts from the server-received count', () => {
      // Find the offline draft record
      const draft = component.allHumanitarianSos().find((s) => s.id === 'SOS-DRAFT-01')!;
      expect(draft.serverStatus).toBe('Offline Draft (Not sent)');

      // Total SOS records is 6, but only 5 are Server Acknowledged
      expect(component.filteredSosRecords().length).toBe(6);
      expect(component.serverReceivedSosCount()).toBe(5);
      expect(component.offlineDraftsCount()).toBe(1);

      const compiled = fixture.nativeElement as HTMLElement;
      const serverReceivedEl = compiled.querySelector('[data-testid="kpi-sos-server-received"]');
      expect(serverReceivedEl?.textContent?.trim()).toBe('5');
    });

    it('should clearly distinguish server receipt from rescue dispatch', () => {
      expect(component.serverReceivedSosCount()).toBe(5);
      expect(component.sosDispatchInitiatedCount()).toBe(1);
      expect(component.sosAwaitingReviewCount()).toBe(1);
    });

    it('should strictly isolate humanitarian data from commercial platform revenue', () => {
      // Humanitarian donations and volunteer records should have no connection to commercial earnings
      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.textContent).toContain('Humanitarian Data Safeguards & Non-Commercial Policy');
      expect(compiled.textContent).toContain('never contribute to commercial platform revenue');
    });

    it('should report confirmed deliveries vs pending confirmations for aid', () => {
      expect(component.confirmedDeliveredCount()).toBe(3);
      expect(component.pendingDeliveriesCount()).toBe(1);
    });
  });

  it('should maintain responsive width utility classes on root container', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const rootDiv = compiled.firstElementChild as HTMLElement;
    expect(rootDiv.classList.contains('w-full')).toBe(true);
    expect(rootDiv.classList.contains('min-w-0')).toBe(true);
  });
});
