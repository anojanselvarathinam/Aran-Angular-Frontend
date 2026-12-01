import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { HeaderComponent, ADMIN_WORKSPACES } from './header.component';
import { AdminNotificationService } from '../../core/services/admin-notifications.service';
import { ThemeSettingsService } from '../../core/services/theme-settings.service';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;
  let router: Router;
  let themeService: ThemeSettingsService;
  let notificationService: AdminNotificationService;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [
        provideRouter([
          { path: 'login', component: HeaderComponent },
          { path: 'admin-preview', component: HeaderComponent },
          { path: 'admin-preview/nearfix/providers', component: HeaderComponent },
          { path: 'admin-preview/rescuelink/sos-monitoring', component: HeaderComponent },
          { path: 'admin-preview/administration/reports-analytics', component: HeaderComponent },
          { path: 'admin-preview/administration/settings-audit-logs', component: HeaderComponent },
          { path: 'admin-preview/administration/notifications', component: HeaderComponent },
        ]),
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    themeService = TestBed.inject(ThemeSettingsService);
    notificationService = TestBed.inject(AdminNotificationService);
    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should create the header component', () => {
    expect(component).toBeTruthy();
  });

  describe('Dynamic Workspace Title and Category', () => {
    it('should display Dashboard title on /admin-preview route', () => {
      component.currentUrl.set('/admin-preview');
      fixture.detectChanges();

      const titleEl = fixture.nativeElement.querySelector('[data-testid="header-workspace-title"]');
      const categoryEl = fixture.nativeElement.querySelector('[data-testid="header-workspace-category"]');

      expect(titleEl?.textContent?.trim()).toBe('Dashboard');
      expect(categoryEl?.textContent?.trim()).toBe('Administration');
    });

    it('should display Service Providers and NearFix on /admin-preview/nearfix/providers', () => {
      component.currentUrl.set('/admin-preview/nearfix/providers');
      fixture.detectChanges();

      const titleEl = fixture.nativeElement.querySelector('[data-testid="header-workspace-title"]');
      const categoryEl = fixture.nativeElement.querySelector('[data-testid="header-workspace-category"]');

      expect(titleEl?.textContent?.trim()).toBe('Service Providers');
      expect(categoryEl?.textContent?.trim()).toBe('NearFix');
    });

    it('should display SOS Monitoring and RescueLink LK on /admin-preview/rescuelink/sos-monitoring', () => {
      component.currentUrl.set('/admin-preview/rescuelink/sos-monitoring');
      fixture.detectChanges();

      const titleEl = fixture.nativeElement.querySelector('[data-testid="header-workspace-title"]');
      const categoryEl = fixture.nativeElement.querySelector('[data-testid="header-workspace-category"]');

      expect(titleEl?.textContent?.trim()).toBe('SOS Monitoring');
      expect(categoryEl?.textContent?.trim()).toBe('RescueLink LK');
    });
  });

  describe('Functional Workspace Search', () => {
    it('should find workspaces matching query by title and keywords case-insensitively', () => {
      component.searchQuery.set('sos');
      const results = component.searchResults();

      expect(results.length).toBeGreaterThan(0);
      expect(results.some((w) => w.title === 'SOS Monitoring')).toBe(true);
    });

    it('should categorize search results into NearFix, RescueLink LK, and Administration', () => {
      component.searchQuery.set('e'); // Matches multiple across categories
      const categorized = component.categorizedResults();

      expect(categorized.length).toBeGreaterThan(0);
      const categories = categorized.map((g) => g.category);
      expect(categories).toContain('NearFix');
      expect(categories).toContain('RescueLink LK');
      expect(categories).toContain('Administration');
    });

    it('should show a useful no-results state when query matches nothing', () => {
      component.searchQuery.set('xyznonexistentquery');
      component.isSearchOpen.set(true);
      fixture.detectChanges();

      const noResults = fixture.nativeElement.querySelector('[data-testid="search-no-results"]');
      expect(noResults).not.toBeNull();
      expect(noResults.textContent).toContain('No workspaces found for "xyznonexistentquery"');
    });

    it('should navigate to selected workspace and close search', () => {
      const navigateSpy = vi.spyOn(router, 'navigate');
      const target = ADMIN_WORKSPACES.find((w) => w.title === 'Relief Requests')!;

      component.selectWorkspace(target);

      expect(navigateSpy).toHaveBeenCalledWith(['/admin-preview/rescuelink/relief-requests']);
      expect(component.isSearchOpen()).toBe(false);
      expect(component.searchQuery()).toBe('');
    });

    it('should support keyboard navigation ArrowDown, ArrowUp, Enter, and Escape', () => {
      component.searchQuery.set('relief');
      component.isSearchOpen.set(true);
      component.activeResultIndex.set(0);

      const navigateSpy = vi.spyOn(router, 'navigate');

      // Arrow Down
      component.onSearchKeydown(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
      expect(component.activeResultIndex()).toBe(0); // single result wraps to 0

      // Enter to select
      component.onSearchKeydown(new KeyboardEvent('keydown', { key: 'Enter' }));
      expect(navigateSpy).toHaveBeenCalledWith(['/admin-preview/rescuelink/relief-requests']);

      // Escape to close
      component.isSearchOpen.set(true);
      component.onSearchKeydown(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(component.isSearchOpen()).toBe(false);
    });

    it('should open search on global Ctrl+K shortcut', () => {
      component.onGlobalKeydown(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
      expect(component.isSearchOpen()).toBe(true);
    });

    it('should apply refined desktop and tablet dimensions to the search bar and dropdown container', () => {
      const container = fixture.nativeElement.querySelector('[data-testid="header-search-container"]') as HTMLElement;
      const input = fixture.nativeElement.querySelector('[data-testid="header-search-input"]') as HTMLInputElement;
      const icon = container.querySelector('svg') as SVGElement;

      expect(container.className).toContain('md:max-w-[440px]');
      expect(container.className).toContain('lg:max-w-[480px]');
      expect(container.className).toContain('min-[1440px]:max-w-[580px]');
      expect(input.className).toContain('h-[42px]');
      expect(input.className).toContain('text-sm');
      expect(icon.getAttribute('class')).toContain('w-[18px]');
      expect(icon.getAttribute('class')).toContain('h-[18px]');
    });
  });

  describe('Contextual Date Filter', () => {
    it('should not render disconnected header date filter (internal workspace filtering is used)', () => {
      component.currentUrl.set('/admin-preview/administration/reports-analytics');
      fixture.detectChanges();

      const dateFilter = fixture.nativeElement.querySelector('[data-testid="header-date-filter"]');
      expect(dateFilter).toBeNull();
    });
  });

  describe('Quick Theme Toggle', () => {
    it('should toggle between Light and Dark mode using ThemeSettingsService', () => {
      themeService.setTheme('light');
      expect(themeService.isDark()).toBe(false);

      component.toggleTheme();
      expect(themeService.isDark()).toBe(true);
      expect(localStorage.getItem('aran_admin_theme')).toBe('dark');

      component.toggleTheme();
      expect(themeService.isDark()).toBe(false);
      expect(localStorage.getItem('aran_admin_theme')).toBe('light');
    });

    it('should render appropriate icon and accessible title', () => {
      themeService.setTheme('dark');
      fixture.detectChanges();

      const toggleBtn = fixture.nativeElement.querySelector('[data-testid="header-theme-toggle"]') as HTMLButtonElement;
      expect(toggleBtn.getAttribute('aria-label')).toBe('Switch to light theme');

      themeService.setTheme('light');
      fixture.detectChanges();
      expect(toggleBtn.getAttribute('aria-label')).toBe('Switch to dark theme');
    });
  });

  describe('Notification Bell', () => {
    it('should display correct unread count and badge from AdminNotificationService', () => {
      const bell = fixture.nativeElement.querySelector('[data-testid="header-notification-bell"]') as HTMLElement;
      expect(bell).not.toBeNull();

      const count = notificationService.unreadCount();
      if (count > 0) {
        const badge = fixture.nativeElement.querySelector('[data-testid="header-unread-badge"]') as HTMLElement;
        expect(badge).not.toBeNull();
        expect(badge.textContent?.trim()).toBe(count > 99 ? '99+' : count.toString());
      }
    });

    it('should navigate to notifications workspace when clicked', () => {
      const bell = fixture.nativeElement.querySelector('[data-testid="header-notification-bell"]') as HTMLAnchorElement;
      expect(bell.getAttribute('href') || bell.getAttribute('ng-reflect-router-link')).toContain('notifications');
    });

    it('should synchronize unread count on read changes while ignoring importance changes', () => {
      const initialUnread = notificationService.unreadCount();
      notificationService.markAsImportant('NF-103');
      fixture.detectChanges();
      expect(component.unreadCount()).toBe(initialUnread);

      notificationService.markAsRead('NF-101');
      fixture.detectChanges();
      expect(component.unreadCount()).toBe(initialUnread - 1);
      const badge = fixture.nativeElement.querySelector('[data-testid="header-unread-badge"]') as HTMLElement;
      expect(badge?.textContent?.trim()).toBe((initialUnread - 1).toString());

      notificationService.resetDemoNotifications();
    });
  });

  describe('Administrator Profile Dropdown', () => {
    it('should toggle profile menu on trigger click', () => {
      expect(component.isProfileMenuOpen()).toBe(false);

      component.toggleProfileMenu();
      expect(component.isProfileMenuOpen()).toBe(true);

      component.toggleProfileMenu();
      expect(component.isProfileMenuOpen()).toBe(false);
    });

    it('should render avatar initials and demo account indicators', () => {
      component.isProfileMenuOpen.set(true);
      fixture.detectChanges();

      const menu = fixture.nativeElement.querySelector('[data-testid="admin-profile-menu"]');
      expect(menu).not.toBeNull();
      expect(menu.textContent).toContain('Demo Account · Full Access');
      expect(menu.textContent).toContain('admin@olympus.local');
    });

    it('should provide options for Settings & Preferences and Demo Sign Out without Account Settings', () => {
      component.isProfileMenuOpen.set(true);
      fixture.detectChanges();

      const settingsLink = fixture.nativeElement.querySelector('[data-testid="profile-menu-settings"]') as HTMLAnchorElement;
      expect(settingsLink).not.toBeNull();
      expect(settingsLink.textContent?.trim()).toBe('Settings & Preferences');
      expect(fixture.nativeElement.querySelector('[data-testid="profile-menu-appearance"]')).toBeNull();
      expect(fixture.nativeElement.textContent).not.toContain('Account Settings');
      expect(fixture.nativeElement.querySelector('[data-testid="profile-menu-signout"]')).not.toBeNull();
    });

    it('should open General & Appearance tab when Settings & Preferences is clicked', async () => {
      component.isProfileMenuOpen.set(true);
      fixture.detectChanges();

      const settingsLink = fixture.nativeElement.querySelector('[data-testid="profile-menu-settings"]') as HTMLAnchorElement;
      settingsLink.click();
      await fixture.whenStable();

      expect(component.isProfileMenuOpen()).toBe(false);
      expect(themeService.requestedSettingsTab()?.tab).toBe('appearance');
      expect(router.url).toContain('/admin-preview/administration/settings-audit-logs');
      expect(router.url).toContain('tab=appearance');
    });

    it('should close profile menu on Escape key', () => {
      component.isProfileMenuOpen.set(true);
      component.onProfileKeydown(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(component.isProfileMenuOpen()).toBe(false);
    });

    it('should perform demo sign-out by navigating to login and preserving theme', () => {
      themeService.setTheme('dark');
      const navigateSpy = vi.spyOn(router, 'navigate');

      component.signOut();

      expect(navigateSpy).toHaveBeenCalledWith(['/login']);
      expect(localStorage.getItem('aran_admin_theme')).toBe('dark');
      expect(component.isProfileMenuOpen()).toBe(false);
    });
  });

  describe('Compact Header Responsive Branding', () => {
    it('should render Light and Dark mode logo variants with transparent Dark Mode styling and responsive dimensions', () => {
      const logoContainer = fixture.nativeElement.querySelector('[data-testid="header-logo"]') as HTMLElement;
      expect(logoContainer).not.toBeNull();
      expect(logoContainer.className).toContain('w-8');
      expect(logoContainer.className).toContain('h-8');
      expect(logoContainer.className).toContain('lg:w-9');
      expect(logoContainer.className).toContain('lg:h-9');
      expect(logoContainer.className).toContain('bg-white');
      expect(logoContainer.className).toContain('dark:bg-transparent');
      expect(logoContainer.className).toContain('dark:p-0');
      expect(logoContainer.className).toContain('dark:border-0');
      expect(logoContainer.className).toContain('dark:shadow-none');

      const imgs = Array.from(logoContainer.querySelectorAll('img')) as HTMLImageElement[];
      expect(imgs.length).toBe(2);

      const lightImg = imgs.find((img) => img.getAttribute('src') === 'images/olympus-logo.jpg');
      const darkImg = imgs.find((img) => img.getAttribute('src') === 'images/olympus-logo-dark.png');

      expect(lightImg).toBeTruthy();
      expect(lightImg?.className).toContain('dark:hidden');
      expect(lightImg?.className).toContain('object-contain');

      expect(darkImg).toBeTruthy();
      expect(darkImg?.className).toContain('hidden');
      expect(darkImg?.className).toContain('dark:block');
      expect(darkImg?.className).toContain('object-contain');
    });
  });
});
