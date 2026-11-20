import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminLayoutComponent } from './admin-layout.component';

describe('AdminLayoutComponent', () => {
  let component: AdminLayoutComponent;
  let fixture: ComponentFixture<AdminLayoutComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminLayoutComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminLayoutComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the admin layout component', () => {
    expect(component).toBeTruthy();
  });

  it('should toggle sidebar state', () => {
    expect(component.isSidebarOpen).toBe(false);
    component.toggleSidebar();
    expect(component.isSidebarOpen).toBe(true);
    component.closeSidebar();
    expect(component.isSidebarOpen).toBe(false);
  });

  it('should render sidebar, header and router outlet', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-sidebar')).not.toBeNull();
    expect(compiled.querySelector('app-header')).not.toBeNull();
    expect(compiled.querySelector('router-outlet')).not.toBeNull();
  });

  it('should render Dashboard, Service Bookings, Service Providers, Service Categories, Payments, Ratings & Reviews, SOS Monitoring, and Relief Requests navigation links in sidebar', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const links = Array.from(compiled.querySelectorAll('app-sidebar a'));
    const linkTexts = links.map((l) => l.textContent?.trim());
    expect(linkTexts).toContain('Dashboard');
    expect(linkTexts).toContain('Service Bookings');
    expect(linkTexts).toContain('Service Providers');
    expect(linkTexts).toContain('Service Categories');
    expect(linkTexts).toContain('Payments');
    expect(linkTexts).toContain('Ratings & Reviews');
    expect(linkTexts).toContain('SOS Monitoring');
    expect(linkTexts).toContain('Relief Requests');
    expect(linkTexts).not.toContain('Payments & Commissions');
  });

  it('should configure desktop sidebar as sticky and full viewport height', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const sidebarEl = compiled.querySelector('app-sidebar');
    expect(sidebarEl).not.toBeNull();
    expect(sidebarEl?.classList.contains('lg:sticky')).toBe(true);
    expect(sidebarEl?.classList.contains('lg:top-0')).toBe(true);
    expect(sidebarEl?.classList.contains('lg:self-start')).toBe(true);
  });
});
