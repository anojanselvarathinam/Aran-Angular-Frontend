import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SosMonitoringComponent } from './sos-monitoring.component';

describe('SosMonitoringComponent', () => {
  let component: SosMonitoringComponent;
  let fixture: ComponentFixture<SosMonitoringComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SosMonitoringComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SosMonitoringComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the SOS monitoring component', () => {
    expect(component).toBeTruthy();
  });

  it('should render the demo data notice and title', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const title = compiled.querySelector('h1');
    expect(title?.textContent?.trim()).toBe('SOS Monitoring');

    const badge = compiled.querySelector('span.rounded-full');
    expect(badge?.textContent).toContain('Demo Data · No live emergency reports');
  });

  it('should compute derived summary counts matching acknowledged mock data', () => {
    // Total acknowledged items should be 6
    expect(component.totalReceivedCount()).toBe(6);
    expect(component.awaitingReviewCount()).toBe(2);
    expect(component.underReviewCount()).toBe(2);
    expect(component.reviewedCount()).toBe(2);

    const compiled = fixture.nativeElement as HTMLElement;
    const totalEl = compiled.querySelector('[data-testid="kpi-total-received"]');
    const awaitingEl = compiled.querySelector('[data-testid="kpi-awaiting-review"]');
    const underReviewEl = compiled.querySelector('[data-testid="kpi-under-review"]');
    const reviewedEl = compiled.querySelector('[data-testid="kpi-reviewed"]');

    expect(totalEl?.textContent?.trim()).toBe('6');
    expect(awaitingEl?.textContent?.trim()).toBe('2');
    expect(underReviewEl?.textContent?.trim()).toBe('2');
    expect(reviewedEl?.textContent?.trim()).toBe('2');
  });

  it('should exclude the unacknowledged / offline fixture from the queue table and summary counts', () => {
    // SOS-1099 is unacknowledged (serverAcknowledged: false)
    const all = component.allIncidents();
    const unacknowledged = all.find((i) => i.id === 'SOS-1099');
    expect(unacknowledged).toBeDefined();
    expect(unacknowledged?.serverAcknowledged).toBe(false);

    // It must NOT be in acknowledgedQueue
    expect(component.acknowledgedQueue().some((i) => i.id === 'SOS-1099')).toBe(false);

    // It must NOT be in filteredIncidents
    expect(component.filteredIncidents().some((i) => i.id === 'SOS-1099')).toBe(false);

    // It must NOT appear in the rendered table rows
    const compiled = fixture.nativeElement as HTMLElement;
    const tableText = compiled.querySelector('table')?.textContent || '';
    expect(tableText).not.toContain('SOS-1099');
    expect(tableText).not.toContain('Offline Queue Item');
  });

  it('should filter incidents by search query, status, and urgency', () => {
    // Search by ID
    component.searchQuery.set('SOS-1046');
    fixture.detectChanges();
    expect(component.filteredIncidents().length).toBe(1);
    expect(component.filteredIncidents()[0].id).toBe('SOS-1046');

    // Search by area substring
    component.searchQuery.set('Galle');
    fixture.detectChanges();
    expect(component.filteredIncidents().length).toBe(1);
    expect(component.filteredIncidents()[0].id).toBe('SOS-1047');

    // Clear search and filter by status
    component.searchQuery.set('');
    component.statusFilter.set('Reviewed');
    fixture.detectChanges();
    expect(component.filteredIncidents().length).toBe(2);
    expect(component.filteredIncidents().every((i) => i.reviewStatus === 'Reviewed')).toBe(true);

    // Filter by urgency
    component.statusFilter.set('all');
    component.urgencyFilter.set('Critical');
    fixture.detectChanges();
    expect(component.filteredIncidents().length).toBe(2);
    expect(component.filteredIncidents().every((i) => i.reportedUrgency === 'Critical')).toBe(true);

    // Reset filters
    component.clearFilters();
    fixture.detectChanges();
    expect(component.filteredIncidents().length).toBe(6);
  });

  it('should update the details panel when an incident is selected, displaying location source and location corrected status', () => {
    // Select SOS-1046 which has locationCorrected: true
    component.selectIncident('SOS-1046');
    fixture.detectChanges();

    expect(component.selectedIncident()?.id).toBe('SOS-1046');
    expect(component.selectedIncident()?.locationSource).toBe('Network Cell Triangulation');
    expect(component.selectedIncident()?.locationCorrected).toBe(true);

    const compiled = fixture.nativeElement as HTMLElement;
    const locationSourceEl = compiled.querySelector('[data-testid="location-source"]');
    const locationCorrectedEl = compiled.querySelector('[data-testid="location-corrected-status"]');

    expect(locationSourceEl?.textContent?.trim()).toBe('Network Cell Triangulation');
    expect(locationCorrectedEl?.textContent?.trim()).toContain('Yes');
    expect(compiled.textContent).toContain('Coordinates adjusted 400m east');

    // Select SOS-1045 which has locationCorrected: false
    component.selectIncident('SOS-1045');
    fixture.detectChanges();

    expect(component.selectedIncident()?.id).toBe('SOS-1045');
    expect(component.selectedIncident()?.locationSource).toBe('GPS Sensor');
    expect(component.selectedIncident()?.locationCorrected).toBe(false);

    expect(locationSourceEl?.textContent?.trim()).toBe('GPS Sensor');
    expect(locationCorrectedEl?.textContent?.trim()).toContain('No');
  });

  it('should clearly state the server receipt vs. human review distinction', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const textContent = compiled.textContent || '';

    // Must prominently display the mandated warning statement
    expect(textContent).toContain('Received by server does not mean help has been dispatched');

    // Must show both server receipt and human review status sections
    expect(textContent).toContain('Server Receipt');
    expect(textContent).toContain('Human Review Status');
    expect(textContent).toContain('Acknowledged by Server');
    expect(textContent).toContain('Read-only administrative preview');
  });

  it('should maintain layout rules with w-full min-w-0 and no max-w-* or mx-auto on page root', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const rootEl = compiled.firstElementChild as HTMLElement;

    expect(rootEl).not.toBeNull();
    expect(rootEl.classList.contains('w-full')).toBe(true);
    expect(rootEl.classList.contains('min-w-0')).toBe(true);

    // Must not contain max-w-* or mx-auto on root element
    const classList = Array.from(rootEl.classList);
    const hasMaxWidth = classList.some((cls) => cls.startsWith('max-w-'));
    const hasMxAuto = classList.includes('mx-auto');

    expect(hasMaxWidth).toBe(false);
    expect(hasMxAuto).toBe(false);
  });
});
