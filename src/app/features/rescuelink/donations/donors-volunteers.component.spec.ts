import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RESCUELINK_DEMO_MODE } from '../rescuelink-admin-api.service';
import { DonorsVolunteersComponent } from './donors-volunteers.component';

describe('DonorsVolunteersComponent', () => {
  let component: DonorsVolunteersComponent;
  let fixture: ComponentFixture<DonorsVolunteersComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DonorsVolunteersComponent],
      // These specs cover the page UI with its labelled demo fixtures; live API behaviour is in *.live.spec.ts.
      providers: [{ provide: RESCUELINK_DEMO_MODE, useValue: true }],
    }).compileComponents();

    fixture = TestBed.createComponent(DonorsVolunteersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  it('should display the demo workflow notice badge prominently', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const badge = compiled.querySelector('span.bg-\\[\\#1976d2\\]');
    expect(badge).not.toBeNull();
    expect(badge?.textContent).toContain('Proposed workflow · Demo data only');
  });

  describe('Tab Navigation', () => {
    it('should default to the Donation Offers tab', () => {
      expect(component.activeTab()).toBe('donations');
      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('[data-testid="kpi-total-donations"]')).not.toBeNull();
      expect(compiled.querySelector('[data-testid="kpi-total-assignments"]')).toBeNull();
    });

    it('should switch to the Volunteer Assignments tab on click and back', () => {
      component.setTab('volunteers');
      fixture.detectChanges();

      expect(component.activeTab()).toBe('volunteers');
      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('[data-testid="kpi-total-assignments"]')).not.toBeNull();
      expect(compiled.querySelector('[data-testid="kpi-total-donations"]')).toBeNull();

      component.setTab('donations');
      fixture.detectChanges();

      expect(component.activeTab()).toBe('donations');
      expect(compiled.querySelector('[data-testid="kpi-total-donations"]')).not.toBeNull();
    });
  });

  describe('Donation Offers Tab', () => {
    beforeEach(() => {
      component.setTab('donations');
      fixture.detectChanges();
    });

    it('should derive accurate KPI counts from synthetic donation records', () => {
      expect(component.totalDonationsCount()).toBe(5);
      expect(component.acceptedDonationsCount()).toBe(3);
      expect(component.pendingReviewDonationsCount()).toBe(1);
      expect(component.closedDonationsCount()).toBe(1);

      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('[data-testid="kpi-total-donations"]')?.textContent?.trim()).toBe('5');
      expect(compiled.querySelector('[data-testid="kpi-accepted-donations"]')?.textContent?.trim()).toBe('3');
      expect(compiled.querySelector('[data-testid="kpi-pending-donations"]')?.textContent?.trim()).toBe('1');
      expect(compiled.querySelector('[data-testid="kpi-closed-donations"]')?.textContent?.trim()).toBe('1');
    });

    it('should filter donation offers by status', () => {
      component.donationStatusFilter.set('Pending Review');
      fixture.detectChanges();

      const filtered = component.filteredDonations();
      expect(filtered.length).toBe(1);
      expect(filtered[0].id).toBe('DON-2042');
      expect(filtered[0].status).toBe('Pending Review');
    });

    it('should search donation offers by text', () => {
      component.donationSearch.set('Colombo');
      fixture.detectChanges();

      const filtered = component.filteredDonations();
      expect(filtered.length).toBe(1);
      expect(filtered[0].id).toBe('DON-2041');
      expect(filtered[0].targetDestination).toContain('Colombo');
    });

    it('should update selected donation and display separate Offer Acceptance and Receiver Confirmation', () => {
      component.selectDonation('DON-2043');
      fixture.detectChanges();

      expect(component.selectedDonation()?.id).toBe('DON-2043');
      expect(component.selectedDonation()?.status).toBe('Accepted');
      expect(component.selectedDonation()?.receiverConfirmation).toBe('Confirmed');

      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.textContent).toContain('Peradeniya Community Health Post');
      expect(compiled.textContent).toContain('First Aid Medicine Packs');
      expect(compiled.textContent).toContain('Confirmed Received');
      // No unconfirmed totals warning should be shown for DON-2043
      expect(compiled.querySelector('[data-testid="unconfirmed-totals-warning"]')).toBeNull();
    });

    it('should display the unconfirmed totals warning when receiver confirmation is pending', () => {
      // DON-2041 is Accepted but Receiver Confirmation is Pending
      component.selectDonation('DON-2041');
      fixture.detectChanges();

      expect(component.selectedDonation()?.receiverConfirmation).toBe('Pending');
      const compiled = fixture.nativeElement as HTMLElement;
      const warning = compiled.querySelector('[data-testid="unconfirmed-totals-warning"]');
      expect(warning).not.toBeNull();
      expect(warning?.textContent).toContain('Excluded from Confirmed Totals');
      expect(warning?.textContent).toContain('This donation is not included in confirmed donation totals until the receiver confirms receipt');
    });

    it('should maintain consistency with Relief Requests DON-2041 record', () => {
      const don2041 = component.allDonations().find((d) => d.id === 'DON-2041');
      expect(don2041).toBeDefined();
      expect(don2041?.quantity).toBe(40);
      expect(don2041?.unit).toBe('packs');
      expect(don2041?.itemName).toBe('Dry Ration Food Packs');
      expect(don2041?.targetDestination).toBe('Shelter A - Colombo');
      expect(don2041?.district).toBe('Colombo');
      expect(don2041?.receiverConfirmation).toBe('Pending');
    });

    it('should mask donor pseudonyms when privacy mode is enabled', () => {
      expect(fixture.nativeElement.textContent).toContain('Donor #2041');

      component.themeService.setPrivacyMode(true);
      fixture.detectChanges();

      expect(fixture.nativeElement.textContent).not.toContain('Donor #2041');
      expect(fixture.nativeElement.textContent).toContain('••••••');

      component.themeService.setPrivacyMode(false);
      fixture.detectChanges();

      expect(fixture.nativeElement.textContent).toContain('Donor #2041');
    });
  });

  describe('Volunteer Assignments Tab', () => {
    beforeEach(() => {
      component.setTab('volunteers');
      fixture.detectChanges();
    });

    it('should derive accurate KPI counts from synthetic volunteer assignments', () => {
      expect(component.totalAssignmentsCount()).toBe(4);
      expect(component.inProgressAssignmentsCount()).toBe(3);
      // ASG-3078 and ASG-3081 await confirmation; ASG-3079 is partially confirmed.
      expect(component.pendingConfirmationAssignmentsCount()).toBe(3);
      expect(component.confirmedAssignmentsCount()).toBe(1);

      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('[data-testid="kpi-total-assignments"]')?.textContent?.trim()).toBe('4');
      expect(compiled.querySelector('[data-testid="kpi-in-progress-assignments"]')?.textContent?.trim()).toBe('3');
      expect(compiled.querySelector('[data-testid="kpi-pending-confirmation-assignments"]')?.textContent?.trim()).toBe('3');
      expect(compiled.querySelector('[data-testid="kpi-confirmed-assignments"]')?.textContent?.trim()).toBe('1');
    });

    it('should filter volunteer assignments by stage', () => {
      component.volunteerStageFilter.set('Delivered');
      fixture.detectChanges();

      const filtered = component.filteredAssignments();
      expect(filtered.map((a) => a.id).sort()).toEqual(['ASG-3078', 'ASG-3079']);
      expect(filtered.every((a) => a.currentStage === 'Delivered')).toBe(true);
    });

    it('should search volunteer assignments by query', () => {
      component.volunteerSearch.set('Water');
      fixture.detectChanges();

      const filtered = component.filteredAssignments();
      expect(filtered.length).toBe(1);
      expect(filtered[0].id).toBe('ASG-3079');
      expect(filtered[0].itemName).toContain('Drinking Water');
    });

    it('should render the 5-stage progression stepper', () => {
      component.selectAssignment('ASG-3078');
      fixture.detectChanges();
      const compiled = fixture.nativeElement as HTMLElement;
      const stepper = compiled.querySelector('[data-testid="stage-stepper"]');
      expect(stepper).not.toBeNull();
      expect(stepper?.textContent).toContain('Proposed');
      expect(stepper?.textContent).toContain('Assigned');
      expect(stepper?.textContent).toContain('Picked up');
      expect(stepper?.textContent).toContain('Delivered');
      expect(stepper?.textContent).toContain('Receiver confirmed');
    });

    it('should display Delivered · Receiver confirmation pending warning for ASG-3078', () => {
      component.selectAssignment('ASG-3078');
      fixture.detectChanges();

      expect(component.selectedAssignment()?.id).toBe('ASG-3078');
      expect(component.selectedAssignment()?.currentStage).toBe('Delivered');
      expect(component.selectedAssignment()?.receiverConfirmationState).toBe('Receiver confirmation pending');

      const compiled = fixture.nativeElement as HTMLElement;
      const pendingNotice = compiled.querySelector('[data-testid="receiver-confirmation-pending-notice"]');
      expect(pendingNotice).not.toBeNull();
      expect(pendingNotice?.textContent).toContain('Delivered · Receiver confirmation pending');
      expect(pendingNotice?.textContent).toContain('Not counted as confirmed receipt');
    });

    it('should display partial receipt itemization for ASG-3079', () => {
      component.selectAssignment('ASG-3079');
      fixture.detectChanges();

      expect(component.selectedAssignment()?.id).toBe('ASG-3079');
      expect(component.selectedAssignment()?.receiverConfirmationState).toBe('Partial confirmation');
      expect(component.selectedAssignment()?.confirmedReceivedQuantity).toBe(60);
      expect(component.selectedAssignment()?.totalQuantity).toBe(100);
      expect(component.selectedAssignment()?.unit).toBe('bottles');

      const compiled = fixture.nativeElement as HTMLElement;
      const partialNotice = compiled.querySelector('[data-testid="partial-receipt-notice"]');
      expect(partialNotice).not.toBeNull();
      expect(partialNotice?.textContent).toContain('60 of 100 bottles confirmed received on site');
      expect(partialNotice?.textContent).toContain('Remaining 40 bottles');
    });
  });

    it('should sort donation offers by column and direction', () => {
      component.setTab('donations');
      fixture.detectChanges();

      expect(component.donationSortColumn()).toBe('id');
      expect(component.donationSortDirection()).toBe('asc');

      component.toggleDonationSort('quantity');
      fixture.detectChanges();
      expect(component.donationSortColumn()).toBe('quantity');
      expect(component.donationSortDirection()).toBe('asc');
      expect(component.sortedDonations()[0].quantity).toBeLessThanOrEqual(component.sortedDonations()[1].quantity);

      component.toggleDonationSort('quantity');
      fixture.detectChanges();
      expect(component.donationSortDirection()).toBe('desc');
      expect(component.sortedDonations()[0].quantity).toBeGreaterThanOrEqual(component.sortedDonations()[1].quantity);
    });

    it('should sort volunteer assignments by column and direction', () => {
      component.setTab('volunteers');
      fixture.detectChanges();

      expect(component.volunteerSortColumn()).toBe('id');
      expect(component.volunteerSortDirection()).toBe('asc');

      component.toggleVolunteerSort('totalQuantity');
      fixture.detectChanges();
      expect(component.volunteerSortColumn()).toBe('totalQuantity');
      expect(component.volunteerSortDirection()).toBe('asc');
      expect(component.sortedAssignments()[0].totalQuantity).toBeLessThanOrEqual(component.sortedAssignments()[1].totalQuantity);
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

    it('should open donation and assignment details only via View Details buttons', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const donationRow = compiled.querySelector('tbody tr') as HTMLTableRowElement;
      donationRow.click();
      fixture.detectChanges();
      expect(component.isDonationDetailView()).toBe(false);

      const donationBtn = compiled.querySelector('[data-testid^="view-details-donation-"]') as HTMLButtonElement;
      donationBtn.click();
      fixture.detectChanges();
      expect(component.isDonationDetailView()).toBe(true);
      component.backToDonationsList();
      fixture.detectChanges();

      component.setTab('volunteers');
      fixture.detectChanges();
      const assignmentRow = compiled.querySelector('tbody tr') as HTMLTableRowElement;
      assignmentRow.click();
      fixture.detectChanges();
      expect(component.isVolunteerDetailView()).toBe(false);

      const assignmentBtn = compiled.querySelector('[data-testid^="view-details-assignment-"]') as HTMLButtonElement;
      assignmentBtn.click();
      fixture.detectChanges();
      expect(component.isVolunteerDetailView()).toBe(true);
    });
  });
});
