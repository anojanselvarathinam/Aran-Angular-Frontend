import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RESCUELINK_DEMO_MODE } from '../rescuelink-admin-api.service';
import { DonorsVolunteersComponent } from './donors-volunteers.component';

describe('DonorsVolunteersComponent (Donors workspace)', () => {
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

  it('should display Donors heading and demo workflow notice badge without volunteer tabs', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent?.trim()).toBe('Donors');
    const badge = compiled.querySelector('span.bg-\\[\\#1976d2\\]');
    expect(badge).not.toBeNull();
    expect(badge?.textContent).toContain('Proposed workflow · Demo data only');
    expect(compiled.querySelector('[data-testid="tab-volunteers"]')).toBeNull();
    expect(compiled.querySelector('[data-testid="kpi-total-assignments"]')).toBeNull();
  });

  describe('Donation Offers', () => {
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
      expect(compiled.querySelector('[data-testid="unconfirmed-totals-warning"]')).toBeNull();
    });

    it('should display the unconfirmed totals warning when receiver confirmation is pending', () => {
      component.selectDonation('DON-2041');
      fixture.detectChanges();

      expect(component.selectedDonation()?.receiverConfirmation).toBe('Pending');
      const compiled = fixture.nativeElement as HTMLElement;
      const warning = compiled.querySelector('[data-testid="unconfirmed-totals-warning"]');
      expect(warning).not.toBeNull();
      expect(warning?.textContent).toContain('Excluded from Confirmed Totals');
      expect(warning?.textContent).toContain('This donation is not included in confirmed donation totals until the receiver confirms receipt');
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

    it('should sort donation offers by column and direction', () => {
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

    it('should open donation details only via View Details buttons', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const donationRow = compiled.querySelector('tbody tr') as HTMLTableRowElement;
      donationRow.click();
      fixture.detectChanges();
      expect(component.isDonationDetailView()).toBe(false);

      const donationBtn = compiled.querySelector('[data-testid^="view-details-donation-"]') as HTMLButtonElement;
      donationBtn.click();
      fixture.detectChanges();
      expect(component.isDonationDetailView()).toBe(true);
    });
  });
});
