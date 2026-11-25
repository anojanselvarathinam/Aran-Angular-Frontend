import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SettingsAuditLogsComponent } from './settings-audit-logs.component';
import { ThemeSettingsService } from '../../../core/services/theme-settings.service';

describe('SettingsAuditLogsComponent', () => {
  let component: SettingsAuditLogsComponent;
  let fixture: ComponentFixture<SettingsAuditLogsComponent>;
  let themeService: ThemeSettingsService;

  beforeEach(async () => {
    localStorage.clear();
    document.documentElement.className = '';

    await TestBed.configureTestingModule({
      imports: [SettingsAuditLogsComponent],
      providers: [ThemeSettingsService],
    }).compileComponents();

    fixture = TestBed.createComponent(SettingsAuditLogsComponent);
    component = fixture.componentInstance;
    themeService = TestBed.inject(ThemeSettingsService);
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.className = '';
  });

  it('should create the component and display the read-only preview badge', () => {
    expect(component).toBeTruthy();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Settings & Audit Logs');
    expect(compiled.textContent).toContain('Demo data · Read-only preview');
  });

  it('should switch between all 6 settings tabs', () => {
    expect(component.activeTab()).toBe('appearance');

    component.setTab('notifications');
    fixture.detectChanges();
    expect(component.activeTab()).toBe('notifications');

    component.setTab('accessibility');
    fixture.detectChanges();
    expect(component.activeTab()).toBe('accessibility');

    component.setTab('privacy');
    fixture.detectChanges();
    expect(component.activeTab()).toBe('privacy');

    component.setTab('security');
    fixture.detectChanges();
    expect(component.activeTab()).toBe('security');

    component.setTab('audit-logs');
    fixture.detectChanges();
    expect(component.activeTab()).toBe('audit-logs');
  });

  describe('Working Local Appearance Preferences', () => {
    it('should select Light mode and remove dark class from documentElement', () => {
      component.selectTheme('light');
      fixture.detectChanges();

      expect(themeService.theme()).toBe('light');
      expect(document.documentElement.classList.contains('dark')).toBe(false);
      expect(localStorage.getItem(themeService.THEME_KEY)).toBe('light');
    });

    it('should select Dark mode and apply dark class to documentElement', () => {
      component.selectTheme('dark');
      fixture.detectChanges();

      expect(themeService.theme()).toBe('dark');
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(localStorage.getItem(themeService.THEME_KEY)).toBe('dark');
    });

    it('should handle System mode and honor OS prefers-color-scheme', () => {
      component.selectTheme('system');
      themeService.systemIsDark.set(true);
      fixture.detectChanges();

      expect(themeService.theme()).toBe('system');
      expect(themeService.isDark()).toBe(true);

      themeService.systemIsDark.set(false);
      fixture.detectChanges();
      expect(themeService.isDark()).toBe(false);
    });

    it('should reset appearance preferences to defaults when reset button clicked', () => {
      component.selectTheme('dark');
      component.selectTimeFormat('24h');
      fixture.detectChanges();

      component.resetAppearance();
      fixture.detectChanges();

      expect(themeService.theme()).toBe('system');
      expect(themeService.reducedMotion()).toBe(false);
      expect(themeService.timeFormat()).toBe('12h');
    });

    it('should toggle reduced motion preference and apply reduced-motion class', () => {
      const mockEvent = { target: { checked: true } } as unknown as Event;
      component.toggleReducedMotion(mockEvent);
      fixture.detectChanges();

      expect(themeService.reducedMotion()).toBe(true);
      expect(document.documentElement.classList.contains('reduced-motion')).toBe(true);
    });

    it('should update timestamp formatting according to 12h and 24h preferences', () => {
      component.selectTimeFormat('12h');
      fixture.detectChanges();
      const output12 = component.formatTimestamp('2026-11-21T14:30:00Z');
      expect(output12).toMatch(/(AM|PM)/);

      component.selectTimeFormat('24h');
      fixture.detectChanges();
      const output24 = component.formatTimestamp('2026-11-21T14:30:00Z');
      expect(output24).not.toMatch(/(AM|PM)/);
    });
  });

  describe('Privacy & Local Data Section', () => {
    beforeEach(() => {
      component.setTab('privacy');
      fixture.detectChanges();
    });

    it('should toggle privacy mode and update service signal', () => {
      expect(themeService.privacyMode()).toBe(false);

      const mockEvent = { target: { checked: true } } as unknown as Event;
      component.togglePrivacyMode(mockEvent);
      fixture.detectChanges();

      expect(themeService.privacyMode()).toBe(true);
      expect(localStorage.getItem(themeService.PRIVACY_KEY)).toBe('true');
    });

    it('should handle the Clear Saved Preferences modal confirmation flow', () => {
      themeService.setTheme('dark');
      themeService.setPrivacyMode(true);
      fixture.detectChanges();

      expect(component.showClearConfirmModal()).toBe(false);

      // Open modal
      component.openClearConfirmModal();
      fixture.detectChanges();
      expect(component.showClearConfirmModal()).toBe(true);

      // Cancel modal
      component.closeClearConfirmModal();
      fixture.detectChanges();
      expect(component.showClearConfirmModal()).toBe(false);
      expect(themeService.theme()).toBe('dark');

      // Re-open and confirm
      component.openClearConfirmModal();
      component.confirmClearPreferences();
      fixture.detectChanges();

      expect(component.showClearConfirmModal()).toBe(false);
      expect(component.clearSuccessMessage()).toBe(true);
      expect(themeService.theme()).toBe('system');
      expect(themeService.privacyMode()).toBe(false);
    });
  });

  describe('Notifications Preview Preferences', () => {
    beforeEach(() => {
      component.setTab('notifications');
      fixture.detectChanges();
    });

    it('should display local preview warning and allow toggling preferences', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.textContent).toContain('Local preview preference');
      expect(compiled.textContent).toContain('No external notifications are being dispatched');

      expect(themeService.notificationPrefs().nearfixNewBooking).toBe(true);
      themeService.toggleNotificationPref('nearfixNewBooking');
      expect(themeService.notificationPrefs().nearfixNewBooking).toBe(false);
    });
  });

  describe('Security & Permissions Read-Only Section', () => {
    beforeEach(() => {
      component.setTab('security');
      fixture.detectChanges();
    });

    it('should display conceptual permission boundaries and security notices', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.textContent).toContain('Security Notice');
      expect(compiled.textContent).toContain('NearFix Commercial Operations');
      expect(compiled.textContent).toContain('RescueLink LK Humanitarian Operations');
      expect(compiled.textContent).toContain('Olympus System Administration');
    });

    it('should display honest read-only security statuses without fake toggles', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.textContent).toContain('Auth Backend Required');
      expect(compiled.textContent).toContain('Server Enforcement Required');
      expect(compiled.textContent).toContain('Not Connected');
      expect(compiled.textContent).toContain('Authentication is currently simulated for administrative preview');
    });
  });

  describe('Audit Logs Viewer & Controls', () => {
    beforeEach(() => {
      component.setTab('audit-logs');
      fixture.detectChanges();
    });

    it('should derive 4 KPI counts from synthetic audit records', () => {
      expect(component.totalEventsCount()).toBe(9);
      expect(component.administrativeCount()).toBe(1);
      expect(component.securityCount()).toBe(2);
      expect(component.reviewRequiredCount()).toBe(3);
    });

    it('should filter audit events by date range', () => {
      // Filter for Today (Nov 21, 2026)
      component.dateRangeFilter.set('today');
      fixture.detectChanges();
      expect(component.filteredAuditEvents().length).toBe(4);
      expect(component.filteredAuditEvents().every((e) => e.timestamp.startsWith('2026-11-21'))).toBe(true);

      // Filter for Yesterday (Nov 20, 2026)
      component.dateRangeFilter.set('yesterday');
      fixture.detectChanges();
      expect(component.filteredAuditEvents().length).toBe(3);
      expect(component.filteredAuditEvents().every((e) => e.timestamp.startsWith('2026-11-20'))).toBe(true);

      // Reset to all
      component.dateRangeFilter.set('all');
      fixture.detectChanges();
      expect(component.filteredAuditEvents().length).toBe(9);
    });

    it('should filter audit events by action category', () => {
      component.actionCategoryFilter.set('Emergency Triage');
      fixture.detectChanges();
      expect(component.filteredAuditEvents().length).toBe(3);
      expect(component.filteredAuditEvents().every((e) => e.actionCategory === 'Emergency Triage')).toBe(true);

      component.actionCategoryFilter.set('Dispute & Complaints');
      fixture.detectChanges();
      expect(component.filteredAuditEvents().length).toBe(3);
      expect(component.filteredAuditEvents().every((e) => e.actionCategory === 'Dispute & Complaints')).toBe(true);

      component.actionCategoryFilter.set('Relief Coordination');
      fixture.detectChanges();
      expect(component.filteredAuditEvents().length).toBe(1);
      expect(component.filteredAuditEvents()[0].id).toBe('AUD-1047');
    });

    it('should enforce SOS safeguards: AI flags route to human review and offline SOS remains "Not sent"', () => {
      // Check AUD-1043: Offline SOS draft marked "Not sent"
      const sosReceiptEvent = component.allAuditEvents().find((e) => e.id === 'AUD-1043')!;
      expect(sosReceiptEvent.previousState).toContain('Not sent');
      expect(sosReceiptEvent.notes).toContain('Strict safeguard: Receipt is distinct from rescue dispatch');

      // Check AUD-1049: AI anomaly tag routes to human review and never automatically rejects SOS
      const aiFlagEvent = component.allAuditEvents().find((e) => e.id === 'AUD-1049')!;
      expect(aiFlagEvent.result).toBe('Under Review');
      expect(aiFlagEvent.notes).toContain('AI-generated anomaly tags flag records to assist human operators but never automatically reject emergency SOS requests');
      expect(aiFlagEvent.notes).toContain('Offline SOS remains "Not sent" until server acknowledgment');
    });

    it('should search audit events by Event ID or Actor ID', () => {
      component.searchQuery.set('AUD-1043');
      fixture.detectChanges();
      expect(component.filteredAuditEvents().length).toBe(1);
      expect(component.filteredAuditEvents()[0].id).toBe('AUD-1043');

      component.searchQuery.set('ADM-04');
      fixture.detectChanges();
      expect(component.filteredAuditEvents().length).toBe(1);
      expect(component.filteredAuditEvents()[0].actorId).toBe('ADM-04');
    });

    it('should filter audit events by domain, severity, and result', () => {
      component.domainFilter.set('NearFix');
      fixture.detectChanges();
      expect(component.filteredAuditEvents().every((e) => e.domain === 'NearFix')).toBe(true);

      component.domainFilter.set('RescueLink LK');
      fixture.detectChanges();
      expect(component.filteredAuditEvents().every((e) => e.domain === 'RescueLink LK')).toBe(true);

      component.domainFilter.set('all');
      component.severityFilter.set('Critical');
      fixture.detectChanges();
      expect(component.filteredAuditEvents().every((e) => e.severity === 'Critical')).toBe(true);
    });

    it('should clear audit filters when clearAuditFilters is called', () => {
      component.searchQuery.set('NONEXISTENT-QUERY-XYZ');
      fixture.detectChanges();
      expect(component.filteredAuditEvents().length).toBe(0);

      component.clearAuditFilters();
      fixture.detectChanges();
      expect(component.filteredAuditEvents().length).toBe(9);
    });

    it('should select an event and display detail panel with previous and new states', () => {
      component.selectEvent('AUD-1048');
      fixture.detectChanges();

      expect(component.selectedEventId()).toBe('AUD-1048');
      const selected = component.selectedEvent()!;
      expect(selected.id).toBe('AUD-1048');
      expect(selected.previousState).toContain('Approved Estimate');
      expect(selected.newState).toContain('Disputed Invoice');

      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('[data-testid="audit-detail-panel"]')?.textContent).toContain('AUD-1048');
    });

    it('should support sorting audit events and paginating the table', () => {
      expect(component.sortColumn()).toBe('timestamp');
      expect(component.sortDirection()).toBe('desc');

      component.toggleSort('id');
      fixture.detectChanges();
      expect(component.sortColumn()).toBe('id');
      expect(component.sortDirection()).toBe('desc');

      // Pagination
      expect(component.pageSize()).toBe(10);
      expect(component.currentPage()).toBe(1);
      expect(component.paginatedAuditEvents().length).toBeLessThanOrEqual(10);
    });

    it('should never contain sensitive secrets, passwords, or exact coordinates in audit fixtures', () => {
      const records = component.allAuditEvents();
      records.forEach((r) => {
        const text = `${r.action} ${r.notes} ${r.previousState} ${r.newState}`.toLowerCase();
        expect(text).not.toContain('password');
        expect(text).not.toContain('secret_key');
        expect(text).not.toContain('bearer ');
        expect(text).not.toContain('auth_token');
        expect(text).not.toMatch(/\d{1,3}\.\d{4,},\s*\d{1,3}\.\d{4,}/); // No raw GPS coordinates
      });
    });
  });

  it('should maintain responsive width classes on root container', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const rootDiv = compiled.firstElementChild as HTMLElement;
    expect(rootDiv.classList.contains('w-full')).toBe(true);
    expect(rootDiv.classList.contains('min-w-0')).toBe(true);
  });
});
