import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AdminLayoutComponent } from './admin-layout.component';
import { ToastService } from '../../core/services/toast.service';

describe('AdminLayoutComponent', () => {
  let component: AdminLayoutComponent;
  let fixture: ComponentFixture<AdminLayoutComponent>;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminLayoutComponent],
      providers: [
        provideRouter([
          { path: 'admin-preview/nearfix/providers', component: AdminLayoutComponent },
          { path: 'admin-preview/rescuelink/relief-requests', component: AdminLayoutComponent },
        ]),
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(AdminLayoutComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    document.body.style.overflow = '';
    TestBed.inject(ToastService).clear();
  });

  it('should create the admin layout component', () => {
    expect(component).toBeTruthy();
  });

  it('should toggle sidebar state and manage body scroll lock', () => {
    expect(component.isSidebarOpen()).toBe(false);
    expect(document.body.style.overflow).toBe('');

    component.toggleSidebar();
    expect(component.isSidebarOpen()).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');

    component.closeSidebar();
    expect(component.isSidebarOpen()).toBe(false);
    expect(document.body.style.overflow).toBe('');
  });

  it('should close sidebar when Escape key is pressed', () => {
    component.toggleSidebar();
    expect(component.isSidebarOpen()).toBe(true);

    component.onEscape();
    expect(component.isSidebarOpen()).toBe(false);
    expect(document.body.style.overflow).toBe('');
  });

  it('should close sidebar and unlock scroll when window is resized to desktop width (>= 1280px)', () => {
    component.toggleSidebar();
    expect(component.isSidebarOpen()).toBe(true);

    // Simulate desktop resize
    const originalInnerWidth = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1400 });

    component.onResize();
    expect(component.isSidebarOpen()).toBe(false);
    expect(document.body.style.overflow).toBe('');

    // Restore innerWidth
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: originalInnerWidth });
  });

  it('should close sidebar when backdrop overlay is clicked', () => {
    component.toggleSidebar();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const backdrop = compiled.querySelector('[data-testid="sidebar-backdrop"]') as HTMLElement;
    expect(backdrop).not.toBeNull();
    // Backdrop must NOT have backdrop-blur-* classes
    expect(backdrop.className).not.toContain('backdrop-blur');

    backdrop.click();
    fixture.detectChanges();

    expect(component.isSidebarOpen()).toBe(false);
  });

  it('should ensure sidebar has higher z-index (z-50) than backdrop overlay (z-40) on mobile/tablet', () => {
    component.toggleSidebar();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const sidebarEl = compiled.querySelector('app-sidebar') as HTMLElement;
    const backdropEl = compiled.querySelector('[data-testid="sidebar-backdrop"]') as HTMLElement;

    expect(sidebarEl).not.toBeNull();
    expect(backdropEl).not.toBeNull();

    // Verify z-index class hierarchy
    expect(sidebarEl.classList.contains('z-50')).toBe(true);
    expect(backdropEl.classList.contains('z-40')).toBe(true);
  });

  it('should dismiss sidebar drawer automatically after successful router navigation', async () => {
    component.toggleSidebar();
    expect(component.isSidebarOpen()).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');

    // Trigger router navigation
    await router.navigateByUrl('/admin-preview/nearfix/providers');
    fixture.detectChanges();

    // Drawer should now be closed and scroll lock removed
    expect(component.isSidebarOpen()).toBe(false);
    expect(document.body.style.overflow).toBe('');
  });

  it('should render sidebar, header and router outlet', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-sidebar')).not.toBeNull();
    expect(compiled.querySelector('app-header')).not.toBeNull();
    expect(compiled.querySelector('router-outlet')).not.toBeNull();
  });

  it('should render Dashboard, Service Bookings, Service Providers, Service Categories, Payments, Ratings & Reviews, Users & Approvals, Complaints & Disputes, Reports & Analytics, Settings & Audit Logs, SOS Monitoring, Relief Requests, Disaster Alerts, Donors & Volunteers, and Shelters & Inventory navigation links in sidebar', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const links = Array.from(compiled.querySelectorAll('app-sidebar a'));
    const linkTexts = links.map((l) => l.textContent?.trim());
    expect(linkTexts).toContain('Dashboard');
    expect(linkTexts).toContain('Service Bookings');
    expect(linkTexts).toContain('Service Providers');
    expect(linkTexts).toContain('Service Categories');
    expect(linkTexts).toContain('Payments');
    expect(linkTexts).toContain('Ratings & Reviews');
    expect(linkTexts).toContain('Users & Approvals');
    expect(linkTexts).toContain('Complaints & Disputes');
    expect(linkTexts).toContain('Reports & Analytics');
    expect(linkTexts).toContain('Settings & Audit Logs');
    expect(linkTexts).toContain('SOS Monitoring');
    expect(linkTexts).toContain('Relief Requests');
    expect(linkTexts).toContain('Disaster Alerts');
    expect(linkTexts).toContain('Donors & Volunteers');
    expect(linkTexts).toContain('Shelters & Inventory');
    expect(linkTexts.some((l) => l?.includes('Notifications'))).toBe(true);
    expect(linkTexts).not.toContain('Payments & Commissions');
  });

  it('should render header notification bell linking to notifications screen', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const bellLink = compiled.querySelector('[data-testid="header-notification-bell"]') as HTMLAnchorElement;
    expect(bellLink).not.toBeNull();
    expect(bellLink.getAttribute('href')).toContain('/admin-preview/administration/notifications');
  });

  it('should configure desktop sidebar as sticky and full viewport height at the xl (1280px) breakpoint', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const sidebarEl = compiled.querySelector('app-sidebar');
    expect(sidebarEl).not.toBeNull();
    expect(sidebarEl?.classList.contains('xl:sticky')).toBe(true);
    expect(sidebarEl?.classList.contains('xl:top-0')).toBe(true);
    expect(sidebarEl?.classList.contains('xl:self-start')).toBe(true);
  });

  it('should render global toast notifications inside the admin layout', () => {
    const toastService = TestBed.inject(ToastService);
    toastService.success('Layout toast test');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-toast-container')).not.toBeNull();
    expect(compiled.querySelector('[data-testid="toast-success"]')?.textContent).toContain('Layout toast test');
  });

  it('should render both Light and Dark mode sidebar logos without dark-mode background or border', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const sidebarLogo = compiled.querySelector('[data-testid="sidebar-logo"]') as HTMLElement;
    expect(sidebarLogo).not.toBeNull();
    expect(sidebarLogo.className).toContain('dark:bg-transparent');
    expect(sidebarLogo.className).toContain('dark:border-0');
    expect(sidebarLogo.className).toContain('dark:shadow-none');

    const imgs = Array.from(sidebarLogo.querySelectorAll('img')) as HTMLImageElement[];
    expect(imgs.some((img) => img.getAttribute('src') === 'images/olympus-logo.jpg' && img.className.includes('dark:hidden'))).toBe(true);
    expect(imgs.some((img) => img.getAttribute('src') === 'images/olympus-logo-dark.png' && img.className.includes('dark:block'))).toBe(true);
  });
});
