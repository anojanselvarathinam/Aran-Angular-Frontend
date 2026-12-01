import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DashboardOverviewComponent } from './dashboard-overview.component';

describe('DashboardOverviewComponent', () => {
  let component: DashboardOverviewComponent;
  let fixture: ComponentFixture<DashboardOverviewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardOverviewComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardOverviewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  it('should render Dashboard Overview title, Demo Data badge, and Simulated Preview indicator', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Dashboard Overview');
    expect(compiled.textContent).toContain('Demo Data');
    expect(compiled.textContent).toContain('Simulated Preview');
    expect(compiled.textContent).toContain('ARAN – RescueLink LK & NearFix Administration');
    expect(compiled.textContent).toContain('Unified Operational Preview · Data for Demonstration Only');
  });

  it('should render the four demo KPI cards with accessible links and values', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Total Users');
    expect(compiled.textContent).toContain('24,860');
    expect(compiled.textContent).toContain('SOS Received');
    expect(compiled.textContent).toContain('312');
    expect(compiled.textContent).toContain('Service Bookings');
    expect(compiled.textContent).toContain('1,286');
    expect(compiled.textContent).toContain('Pending Approvals');
    expect(compiled.textContent).toContain('56');

    // Verify all four cards are accessible router links
    const kpiLinks = compiled.querySelectorAll('section[aria-label="Key Performance Indicators"] a');
    expect(kpiLinks.length).toBe(4);
    expect(kpiLinks[0].getAttribute('href')).toBe('/admin-preview/administration/users-approvals');
    expect(kpiLinks[1].getAttribute('href')).toBe('/admin-preview/rescuelink/sos-monitoring');
    expect(kpiLinks[2].getAttribute('href')).toBe('/admin-preview/nearfix/bookings');
    expect(kpiLinks[3].getAttribute('href')).toBe('/admin-preview/administration/users-approvals');
  });

  it('should not use positive green trend styling for SOS Received or Pending Approvals', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const kpiCards = compiled.querySelectorAll('section[aria-label="Key Performance Indicators"] a');

    // SOS card (index 1)
    const sosCard = kpiCards[1];
    expect(sosCard.textContent).toContain('+12.6%');
    expect(sosCard.querySelector('.text-emerald-600')).toBeNull();

    // Pending Approvals card (index 3)
    const approvalsCard = kpiCards[3];
    expect(approvalsCard.textContent).toContain('+3.7%');
    expect(approvalsCard.querySelector('.text-emerald-600')).toBeNull();
  });

  it('should render Requires Attention section with 4 navigable queue rows', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Requires Attention');
    expect(compiled.textContent).toContain('Operational issues and backlog requiring prompt administrative action');
    expect(compiled.textContent).toContain('SOS forwarding failed (server/contact issue)');
    expect(compiled.textContent).toContain('3 items');
    expect(compiled.textContent).toContain('User approvals pending (providers / general users)');
    expect(compiled.textContent).toContain('18 items');
    expect(compiled.textContent).toContain('Complaints to resolve');
    expect(compiled.textContent).toContain('7 items');
    expect(compiled.textContent).toContain('Supply shortage alerts (shelters)');
    expect(compiled.textContent).toContain('2 items');

    const actionLinks = compiled.querySelectorAll('ul[aria-label="Requires Attention Action Items"] a');
    expect(actionLinks.length).toBe(4);
    expect(actionLinks[0].getAttribute('href')).toBe('/admin-preview/rescuelink/sos-monitoring');
    expect(actionLinks[1].getAttribute('href')).toBe('/admin-preview/administration/users-approvals');
    expect(actionLinks[2].getAttribute('href')).toBe('/admin-preview/administration/complaints-disputes');
    expect(actionLinks[3].getAttribute('href')).toBe('/admin-preview/rescuelink/shelters-inventory');
  });

  it('should render Recent Activity timeline with record references, modules, and links', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Recent Activity');
    expect(compiled.textContent).toContain('SOS received (ID: SOS-1045)');
    expect(compiled.textContent).toContain('Relief request approved (REQ-0821)');
    expect(compiled.textContent).toContain('Donation offer added (DON-0344)');
    expect(compiled.textContent).toContain('Service booking completed (NF-9921)');
    expect(compiled.textContent).toContain('Complaint submitted (CMP-0187)');
    expect(compiled.textContent).toContain('User role elevation requested (ACC-1021)');

    const activityLinks = compiled.querySelectorAll('ul[aria-label="Recent Administrative Activities"] a');
    expect(activityLinks.length).toBe(6);
    expect(activityLinks[0].getAttribute('href')).toBe('/admin-preview/rescuelink/sos-monitoring');
    expect(activityLinks[3].getAttribute('href')).toBe('/admin-preview/nearfix/bookings');
  });

  it('should render separate RescueLink LK and NearFix operational overviews with status charts', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Disaster Relief – RescueLink LK');
    expect(compiled.textContent).toContain('Free Humanitarian Aid');
    expect(compiled.textContent).toContain('Available Volunteers');
    expect(compiled.textContent).toContain('346');
    expect(compiled.textContent).toContain('Relief Request Status Breakdown');
    expect(compiled.textContent).toContain('186 Requests Total');

    expect(compiled.textContent).toContain('NearFix – Nearby Services');
    expect(compiled.textContent).toContain('Commercial On-Demand');
    expect(compiled.textContent).toContain('Providers');
    expect(compiled.textContent).toContain('68');
    expect(compiled.textContent).toContain('Booking Status Distribution');
    expect(compiled.textContent).toContain('1,286 Bookings Total');
  });

  it('should render the progressive labor-only commission policy in NearFix overview', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Commission Policy:');
    expect(compiled.textContent).toContain('Progressive labor-only rate');
    expect(compiled.textContent).toContain('10% first 10k · 15% next 40k · 20% >50k');
    expect(compiled.textContent).toContain('Materials & parts strictly excluded');
  });

  it('should render the bottom platform status notice', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain(
      'This overview shows combined platform status. Open module pages for detailed queues and records.'
    );
  });

  it('should maintain consistent booking status counts adding up to 1,286', () => {
    const totalSegments = component.bookingStatusSegments.reduce((sum, s) => sum + s.count, 0);
    expect(totalSegments).toBe(1286);
  });

  it('should maintain consistent relief status counts adding up to 186', () => {
    const totalSegments = component.reliefStatusSegments.reduce((sum, s) => sum + s.count, 0);
    expect(totalSegments).toBe(186);
  });

  it('should apply interactive hover and focus-visible classes to KPI and stat link cards while excluding non-interactive containers', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const kpiCards = Array.from(compiled.querySelectorAll('section[aria-label="Key Performance Indicators"] a'));
    expect(kpiCards.length).toBe(4);
    for (const card of kpiCards) {
      expect(card.classList.contains('dashboard-kpi-card')).toBe(true);
      expect(card.className).toContain('focus-visible:ring-2');
      expect(card.querySelector('.dashboard-kpi-icon')).not.toBeNull();
      expect(card.querySelector('.dashboard-kpi-arrow')).not.toBeNull();
    }

    const statCards = Array.from(compiled.querySelectorAll('section[aria-label="Module Operational Overviews"] a.dashboard-stat-card'));
    expect(statCards.length).toBe(8);
    for (const stat of statCards) {
      expect(stat.className).toContain('focus-visible:ring-2');
    }

    const nonInteractiveContainers = Array.from(
      compiled.querySelectorAll('section[aria-label="Operational Backlog and Recent Activity"] > div, section[aria-label="Module Operational Overviews"] > div')
    );
    expect(nonInteractiveContainers.length).toBe(4);
    for (const box of nonInteractiveContainers) {
      expect(box.classList.contains('dashboard-kpi-card')).toBe(false);
      expect(box.classList.contains('dashboard-stat-card')).toBe(false);
    }
  });
});
