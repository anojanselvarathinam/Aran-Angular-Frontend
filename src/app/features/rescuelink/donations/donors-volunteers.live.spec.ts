import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DonorsVolunteersComponent } from './donors-volunteers.component';

const LIST = '/api/rescuelink/admin/donations';

// Shape of DonationResponse as serialised by the backend (numeric enums, no donor identity).
function donation(id: string, status: number, items: unknown[], extra: Record<string, unknown> = {}) {
  return {
    id, status, deliveryMethod: 1, reliefRequestId: null, items, statusHistory: [],
    createdAtUtc: '2026-12-09T09:00:00Z', updatedAtUtc: '2026-12-09T09:00:00Z', ...extra,
  };
}
const item = (name: string, quantity: number, unitOfMeasurement: string) =>
  ({ id: `i-${name}`, category: 0, name, quantity, unitOfMeasurement, description: null });

describe('DonorsVolunteersComponent (live API)', () => {
  let fixture: ComponentFixture<DonorsVolunteersComponent>;
  let component: DonorsVolunteersComponent;
  let http: HttpTestingController;
  const byTestId = (id: string): HTMLElement | null => fixture.nativeElement.querySelector(`[data-testid="${id}"]`);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DonorsVolunteersComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(DonorsVolunteersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('loads donations from the admin API and shows no demo records', () => {
    expect(byTestId('donations-loading')).not.toBeNull();
    expect(component.totalDonationsCount()).toBeNull();
    http.expectOne(LIST).flush([
      donation('d1', 0, [item('Rice', 10, 'kg'), item('Dhal', 5, 'kg')]),
      donation('d2', 4, [item('Water', 24, 'bottles'), item('Soap', 6, 'bars')], { reliefRequestId: 'r-9' }),
      donation('d3', 6, [item('Blankets', 3, 'pieces')]),
      donation('d4', 3, []),
    ]);
    fixture.detectChanges();

    const byId = Object.fromEntries(component.allDonations().map((d) => [d.id, d]));
    expect(Object.keys(byId)).toEqual(['d1', 'd2', 'd3', 'd4']);
    expect([byId['d1'].status, byId['d1'].statusLabel, byId['d1'].quantity, byId['d1'].unit]).toEqual(['Pending Review', 'Pending', 15, 'kg']);
    // Different units are never summed.
    expect([byId['d2'].status, byId['d2'].statusLabel, byId['d2'].quantity, byId['d2'].unit]).toEqual(['Accepted', 'Awaiting receipt', 2, 'item lines']);
    expect(byId['d2'].targetDestination).toBe('Relief request r-9');
    expect([byId['d3'].receiverConfirmation, byId['d3'].statusLabel]).toEqual(['Confirmed', 'Received']);
    expect([byId['d4'].status, byId['d4'].itemName]).toEqual(['Closed', 'No items listed']);
    expect(byId['d1'].donorPseudonym).toBe('Identity protected');
    expect(byId['d1'].district).toBe('Not recorded');
    expect(component.pendingReviewDonationsCount()).toBe(1);
    expect(fixture.nativeElement.textContent).not.toContain('DON-2041');
  });

  it('shows the error and no fictional donations when the request fails', () => {
    http.expectOne(LIST).flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(byTestId('donations-load-error')?.textContent).toContain('not authorized');
    expect(component.allDonations()).toEqual([]);
    expect(component.totalDonationsCount()).toBeNull();
    expect(component.acceptedDonationsCount()).toBeNull();
    expect(component.donationEmptyTitle()).toBe('Donation offers could not be loaded');

    (byTestId('donations-load-error')!.querySelector('button') as HTMLButtonElement).click();
    http.expectOne(LIST).flush([donation('d1', 1, [item('Rice', 1, 'kg')])]);
    fixture.detectChanges();
    expect(byTestId('donations-load-error')).toBeNull();
    expect(component.totalDonationsCount()).toBe(1);
  });

  it('marks volunteer assignments as unavailable instead of showing fixtures or zero', () => {
    http.expectOne(LIST).flush([]);
    component.setTab('volunteers');
    fixture.detectChanges();
    expect(byTestId('volunteer-data-unavailable')).not.toBeNull();
    expect(component.allAssignments()).toEqual([]);
    expect(component.totalAssignmentsCount()).toBeNull();
    expect(component.confirmedAssignmentsCount()).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('ASG-3078');
    expect(component.volunteerEmptyTitle()).toBe('Volunteer assignments unavailable');
  });
});
