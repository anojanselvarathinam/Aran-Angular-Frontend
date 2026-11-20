import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardOverviewComponent } from './dashboard-overview.component';

describe('DashboardOverviewComponent', () => {
  let component: DashboardOverviewComponent;
  let fixture: ComponentFixture<DashboardOverviewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardOverviewComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardOverviewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  it('should render Dashboard Overview title and Demo Data badge', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Dashboard Overview');
    expect(compiled.textContent).toContain('Demo Data');
    expect(compiled.textContent).toContain('ARAN – RescueLink LK & NearFix Administration');
  });

  it('should render the four demo KPI cards', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Total Users');
    expect(compiled.textContent).toContain('24,860');
    expect(compiled.textContent).toContain('SOS Received');
    expect(compiled.textContent).toContain('312');
    expect(compiled.textContent).toContain('Service Bookings');
    expect(compiled.textContent).toContain('1,286');
    expect(compiled.textContent).toContain('Pending Approvals');
    expect(compiled.textContent).toContain('56');
  });

  it('should render Pending Admin Actions and Recent Activity cards', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Pending Admin Actions');
    expect(compiled.textContent).toContain('SOS forwarding failed (server/contact issue)');
    expect(compiled.textContent).toContain('3 items');

    expect(compiled.textContent).toContain('Recent Activity');
    expect(compiled.textContent).toContain('SOS received (ID: SOS-1045)');
    expect(compiled.textContent).toContain('Colombo 05');
  });

  it('should render separate RescueLink LK and NearFix summary sections', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Disaster Relief – RescueLink LK');
    expect(compiled.textContent).toContain('NearFix – Nearby Services');
    expect(compiled.textContent).toContain('Available Volunteers');
    expect(compiled.textContent).toContain('Providers');
  });

  it('should render the bottom platform status notice', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain(
      'This overview shows combined platform status. Open module pages for detailed queues and records.'
    );
  });
});
