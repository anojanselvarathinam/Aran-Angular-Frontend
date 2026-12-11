import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { filter, Subscription } from 'rxjs';
import { AdminNotificationService } from '../../core/services/admin-notifications.service';
import { ThemeSettingsService } from '../../core/services/theme-settings.service';
import { AuthService } from '../../core/auth/auth.service';

export interface WorkspaceItem {
  title: string;
  category: 'NearFix' | 'RescueLink LK' | 'Administration';
  route: string;
  description: string;
  keywords: string[];
}

export const ADMIN_WORKSPACES: WorkspaceItem[] = [
  // Administration
  {
    title: 'Dashboard',
    category: 'Administration',
    route: '/admin-preview',
    description: 'Executive overview, key performance indicators and operational summaries',
    keywords: ['dashboard', 'overview', 'home', 'kpi', 'metrics', 'stats', 'analytics'],
  },
  {
    title: 'Users & Approvals',
    category: 'Administration',
    route: '/admin-preview/administration/users-approvals',
    description: 'Account governance, administrative role approvals and security reviews',
    keywords: ['users', 'approvals', 'accounts', 'governance', 'roles', 'permissions', 'access'],
  },
  {
    title: 'Complaints & Disputes',
    category: 'Administration',
    route: '/admin-preview/administration/complaints-disputes',
    description: 'Customer dispute dossiers, service mediation and complaints resolution',
    keywords: ['complaints', 'disputes', 'claims', 'arbitration', 'resolution', 'quality'],
  },
  {
    title: 'Reports & Analytics',
    category: 'Administration',
    route: '/admin-preview/administration/reports-analytics',
    description: 'Commercial commission performance, financial summaries and humanitarian statistics',
    keywords: ['reports', 'analytics', 'financial', 'commission', 'statistics', 'charts'],
  },
  {
    title: 'Ratings & Reviews',
    category: 'Administration',
    route: '/admin-preview/administration/ratings-reviews',
    description: 'Service provider customer reviews, performance scores and feedback',
    keywords: ['ratings', 'reviews', 'feedback', 'stars', 'satisfaction', 'reputation'],
  },
  {
    title: 'Notifications',
    category: 'Administration',
    route: '/admin-preview/administration/notifications',
    description: 'Administrative notification center, alerts queue and review requirements',
    keywords: ['notifications', 'alerts', 'announcements', 'unread', 'messages'],
  },
  {
    title: 'Settings & Audit Logs',
    category: 'Administration',
    route: '/admin-preview/administration/settings-audit-logs',
    description: 'Security audit logs, theme preferences and system administration',
    keywords: ['settings', 'audit', 'logs', 'security', 'preferences', 'dark mode', 'theme'],
  },

  // RescueLink LK (Disaster Relief)
  {
    title: 'SOS Monitoring',
    category: 'RescueLink LK',
    route: '/admin-preview/rescuelink/sos-monitoring',
    description: 'Emergency distress intake, operator triage queue and server receipts',
    keywords: ['sos', 'emergency', 'distress', 'triage', 'rescue', 'flood', 'critical', 'intake'],
  },
  {
    title: 'Relief Requests',
    category: 'RescueLink LK',
    route: '/admin-preview/rescuelink/relief-requests',
    description: 'Community emergency supply needs, ration coordination and delivery tracking',
    keywords: ['relief', 'requests', 'supplies', 'rations', 'food', 'water', 'aid', 'blankets'],
  },
  {
    title: 'Disaster Alerts',
    category: 'RescueLink LK',
    route: '/admin-preview/rescuelink/disaster-alerts',
    description: 'Early warning hazard notices, meteorological advisories and agency bulletins',
    keywords: ['disaster', 'alerts', 'warnings', 'weather', 'cyclone', 'bulletins', 'hazard'],
  },
  {
    title: 'Donors',
    category: 'RescueLink LK',
    route: '/admin-preview/rescuelink/donors',
    description: 'Community donation offers, item quantities and receipt tracking',
    keywords: ['donors', 'donations', 'offers', 'aid', 'supplies', 'intake'],
  },
  {
    title: 'Volunteers',
    category: 'RescueLink LK',
    route: '/admin-preview/rescuelink/volunteers',
    description: 'Volunteer registration approvals and delivery assignment tracking',
    keywords: ['volunteers', 'approvals', 'assignments', 'delivery', 'tracker', 'registration'],
  },
  {
    title: 'Shelters & Inventory',
    category: 'RescueLink LK',
    route: '/admin-preview/rescuelink/shelters-inventory',
    description: 'Evacuation shelter capacities, stock-on-hand tracking and allocation breakdown',
    keywords: ['shelters', 'inventory', 'stock', 'camps', 'capacity', 'evacuation', 'allocation'],
  },

  // NearFix (Nearby Services)
  {
    title: 'Service Providers',
    category: 'NearFix',
    route: '/admin-preview/nearfix/providers',
    description: 'Artisan trade credential verification, background evidence checks and licensing',
    keywords: ['providers', 'artisans', 'technicians', 'plumbers', 'electricians', 'verification', 'credentials'],
  },
  {
    title: 'Service Bookings',
    category: 'NearFix',
    route: '/admin-preview/nearfix/bookings',
    description: 'Commercial service booking jobs, itemized quotes and job completion milestones',
    keywords: ['bookings', 'jobs', 'orders', 'quotes', 'labor', 'appointments', 'services'],
  },
  {
    title: 'Service Categories',
    category: 'NearFix',
    route: '/admin-preview/nearfix/categories',
    description: 'Service taxonomy catalog, active trade sectors and category definitions',
    keywords: ['categories', 'catalog', 'taxonomy', 'trades', 'sectors'],
  },
  {
    title: 'Payments',
    category: 'NearFix',
    route: '/admin-preview/nearfix/payments',
    description: 'Payment settlements, progressive commission accounting and escrow holds',
    keywords: ['payments', 'settlements', 'commission', 'finance', 'invoices', 'escrow'],
  },
];

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './header.component.html',
  styleUrl: './header.component.css',
})
export class HeaderComponent implements OnInit, OnDestroy {
  @Output() toggleSidebar = new EventEmitter<void>();
  @ViewChild('searchInput') searchInputElement?: ElementRef<HTMLInputElement>;
  @ViewChild('profileTrigger') profileTriggerElement?: ElementRef<HTMLButtonElement>;

  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly elementRef = inject(ElementRef);
  private readonly notificationService = inject(AdminNotificationService);
  readonly themeService = inject(ThemeSettingsService);

  private routerSub?: Subscription;

  // Active Route & Workspace Detection
  readonly currentUrl = signal<string>('/admin-preview');

  readonly currentWorkspace = computed<WorkspaceItem>(() => {
    const url = this.currentUrl();
    if (url === '/admin-preview' || url === '/admin-preview/') {
      return (
        ADMIN_WORKSPACES.find((w) => w.route === '/admin-preview') ||
        ADMIN_WORKSPACES[0]
      );
    }
    const match = ADMIN_WORKSPACES.filter((w) => w.route !== '/admin-preview').find((w) =>
      url.startsWith(w.route)
    );
    return match || ADMIN_WORKSPACES[0];
  });

  // Notifications
  readonly unreadCount = this.notificationService.unreadCount;

  readonly unreadBadgeText = computed(() => {
    const count = this.unreadCount();
    return count > 99 ? '99+' : count.toString();
  });

  readonly notificationAriaLabel = computed(() => {
    const count = this.unreadCount();
    return count > 0 ? `View notifications (${count} unread)` : 'View notifications';
  });

  // Search State
  readonly searchQuery = signal<string>('');
  readonly isSearchOpen = signal<boolean>(false);
  readonly activeResultIndex = signal<number>(-1);

  // Search filtering
  readonly searchResults = computed<WorkspaceItem[]>(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return [];
    return ADMIN_WORKSPACES.filter((w) => {
      const matchTitle = w.title.toLowerCase().includes(q);
      const matchCategory = w.category.toLowerCase().includes(q);
      const matchDesc = w.description.toLowerCase().includes(q);
      const matchKeyword = w.keywords.some((k) => k.toLowerCase().includes(q));
      return matchTitle || matchCategory || matchDesc || matchKeyword;
    });
  });

  readonly categorizedResults = computed<
    { category: 'NearFix' | 'RescueLink LK' | 'Administration'; items: WorkspaceItem[] }[]
  >(() => {
    const results = this.searchResults();
    const categories: ('NearFix' | 'RescueLink LK' | 'Administration')[] = [
      'NearFix',
      'RescueLink LK',
      'Administration',
    ];
    const groups: {
      category: 'NearFix' | 'RescueLink LK' | 'Administration';
      items: WorkspaceItem[];
    }[] = [];

    for (const cat of categories) {
      const items = results.filter((r) => r.category === cat);
      if (items.length > 0) {
        groups.push({ category: cat, items });
      }
    }
    return groups;
  });

  // Profile Menu State
  readonly isProfileMenuOpen = signal<boolean>(false);

  // Mobile / Tablet Expandable Search Overlay
  readonly isMobileSearchExpanded = signal<boolean>(false);

  ngOnInit(): void {
    if (this.router.url) {
      this.currentUrl.set(this.router.url);
    }
    this.routerSub = this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => {
        this.currentUrl.set(event.urlAfterRedirects || event.url);
        this.closeSearch();
        this.closeProfileMenu();
      });
  }

  ngOnDestroy(): void {
    this.routerSub?.unsubscribe();
  }

  onToggle(): void {
    this.toggleSidebar.emit();
  }

  // --- Search Handlers ---
  openSearch(): void {
    this.isSearchOpen.set(true);
    setTimeout(() => {
      this.searchInputElement?.nativeElement.focus();
    }, 50);
  }

  closeSearch(): void {
    this.isSearchOpen.set(false);
    this.searchQuery.set('');
    this.activeResultIndex.set(-1);
    this.isMobileSearchExpanded.set(false);
  }

  toggleMobileSearch(): void {
    const nextState = !this.isMobileSearchExpanded();
    this.isMobileSearchExpanded.set(nextState);
    if (nextState) {
      this.openSearch();
    } else {
      this.closeSearch();
    }
  }

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery.set(value);
    this.isSearchOpen.set(value.trim().length > 0);
    this.activeResultIndex.set(0);
  }

  onSearchFocus(): void {
    if (this.searchQuery().trim().length > 0) {
      this.isSearchOpen.set(true);
    }
  }

  onSearchKeydown(event: KeyboardEvent): void {
    const results = this.searchResults();
    if (!this.isSearchOpen() || results.length === 0) {
      if (event.key === 'Escape') {
        this.closeSearch();
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.activeResultIndex.update((curr) => (curr + 1) % results.length);
      this.scrollActiveItemIntoView();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.activeResultIndex.update((curr) => (curr - 1 + results.length) % results.length);
      this.scrollActiveItemIntoView();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const selected = results[this.activeResultIndex()];
      if (selected) {
        this.selectWorkspace(selected);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.closeSearch();
    }
  }

  private scrollActiveItemIntoView(): void {
    setTimeout(() => {
      const activeEl = this.elementRef.nativeElement.querySelector('.active-search-item');
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }, 20);
  }

  selectWorkspace(workspace: WorkspaceItem): void {
    this.router.navigate([workspace.route]);
    this.closeSearch();
  }

  getFlatResultIndex(target: WorkspaceItem): number {
    return this.searchResults().findIndex((w) => w.route === target.route);
  }

  // --- Theme Toggle ---
  toggleTheme(): void {
    const isDarkNow = this.themeService.isDark();
    this.themeService.setTheme(isDarkNow ? 'light' : 'dark');
  }

  // --- Profile Menu Handlers ---
  toggleProfileMenu(): void {
    this.isProfileMenuOpen.update((v) => !v);
  }

  closeProfileMenu(): void {
    if (this.isProfileMenuOpen()) {
      this.isProfileMenuOpen.set(false);
      this.profileTriggerElement?.nativeElement?.focus();
    }
  }

  onProfileKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeProfileMenu();
    }
  }

  signOut(): void {
    this.closeProfileMenu();
    this.auth.logout();
  }

  // --- Global Keyboard & Outside Click Listeners ---
  @HostListener('window:keydown', ['$event'])
  onGlobalKeydown(event: KeyboardEvent): void {
    // Open search with Ctrl+K or Cmd+K
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.openSearch();
    } else if (event.key === 'Escape') {
      if (this.isSearchOpen()) {
        this.closeSearch();
      }
      if (this.isProfileMenuOpen()) {
        this.closeProfileMenu();
      }
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    const host = this.elementRef.nativeElement as HTMLElement;

    // Check if clicked outside search container
    const searchContainer = host.querySelector('[data-testid="header-search-container"]');
    if (searchContainer && !searchContainer.contains(target)) {
      if (this.isSearchOpen()) {
        this.isSearchOpen.set(false);
      }
    }

    // Check if clicked outside profile container
    const profileContainer = host.querySelector('[data-testid="header-profile-container"]');
    if (profileContainer && !profileContainer.contains(target)) {
      if (this.isProfileMenuOpen()) {
        this.isProfileMenuOpen.set(false);
      }
    }
  }
}

export { HeaderComponent as Header };
