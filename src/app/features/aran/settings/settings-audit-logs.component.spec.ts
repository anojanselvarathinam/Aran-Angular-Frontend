import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SettingsAuditLogsComponent } from './settings-audit-logs.component';
import { ThemeSettingsService } from '../../../core/services/theme-settings.service';
import { ToastService } from '../../../core/services/toast.service';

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
    TestBed.inject(ToastService).clear();
  });

  it('should create the component and display the read-only preview badge', () => {
    expect(component).toBeTruthy();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Settings & Audit Logs');
    expect(compiled.textContent).toContain('Demo data · Read-only preview');
  });

  it('should default to Audit Logs as first tab and switch between the 5 settings tabs in order', () => {
    expect(component.activeTab()).toBe('audit-logs');

    const compiled = fixture.nativeElement as HTMLElement;
    const tabs = Array.from(compiled.querySelectorAll('[data-testid^="tab-"]'));
    expect(tabs.map((t) => t.getAttribute('data-testid'))).toEqual([
      'tab-audit-logs',
      'tab-appearance',
      'tab-notifications',
      'tab-privacy',
      'tab-password-security',
    ]);
    expect(tabs.map((t) => t.textContent?.trim())).toEqual([
      'Audit Logs',
      'General & Appearance',
      'Notifications',
      'Privacy & Data',
      'Password & Security',
    ]);

    component.setTab('appearance');
    fixture.detectChanges();
    expect(component.activeTab()).toBe('appearance');
    expect(compiled.textContent).not.toContain('Platform Language & Localization');

    component.setTab('notifications');
    fixture.detectChanges();
    expect(component.activeTab()).toBe('notifications');

    component.setTab('privacy');
    fixture.detectChanges();
    expect(component.activeTab()).toBe('privacy');

    component.setTab('password-security');
    fixture.detectChanges();
    expect(component.activeTab()).toBe('password-security');

    component.setTab('audit-logs');
    fixture.detectChanges();
    expect(component.activeTab()).toBe('audit-logs');
  });

  it('should switch to General & Appearance tab when requested via ThemeSettingsService even from detail view', () => {
    component.openDetails('AUD-1041');
    fixture.detectChanges();
    expect(component.isDetailView()).toBe(true);
    expect(component.activeTab()).toBe('audit-logs');

    themeService.requestSettingsTab('appearance');
    fixture.detectChanges();

    expect(component.activeTab()).toBe('appearance');
    expect(component.isDetailView()).toBe(false);
    expect(themeService.requestedSettingsTab()).toBeNull();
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

    it('should remove the Animations settings card and Reduce Motion toggle while preserving appearance controls and OS reduced-motion support', () => {
      component.setTab('appearance');
      fixture.detectChanges();
      const compiled = fixture.nativeElement as HTMLElement;

      expect(compiled.querySelector('[data-testid="reduced-motion-toggle"]')).toBeNull();
      expect(compiled.textContent).not.toContain('Reduce Motion');
      expect(compiled.textContent).not.toContain('Minimizes nonessential transitions and movement.');
      expect(compiled.querySelector('[data-testid="theme-light-card"]')).not.toBeNull();
      expect(compiled.querySelector('[data-testid="theme-dark-card"]')).not.toBeNull();
      expect(compiled.querySelector('[data-testid="theme-system-card"]')).not.toBeNull();
      expect(compiled.querySelector('[data-testid="reset-appearance-btn"]')).not.toBeNull();

      // Service & CSS reduced-motion safeguards remain intact
      themeService.setReducedMotion(true);
      fixture.detectChanges();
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

    it('should stage privacy preferences in draft state until Save Changes, support Cancel, and persist across refresh', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const saveBtn = compiled.querySelector('[data-testid="save-privacy-prefs-btn"]') as HTMLButtonElement;
      const cancelBtn = compiled.querySelector('[data-testid="cancel-privacy-prefs-btn"]') as HTMLButtonElement;
      expect(saveBtn.disabled).toBe(true);
      expect(cancelBtn.disabled).toBe(true);

      component.toggleDraftPrivacyPref('maskContactInfo');
      component.toggleDraftPrivacyPref('maskReportSensitiveInfo');
      fixture.detectChanges();

      expect(themeService.maskContactInfo()).toBe(false);
      expect(saveBtn.disabled).toBe(false);
      expect(compiled.querySelector('[data-testid="unsaved-privacy-indicator"]')).not.toBeNull();

      cancelBtn.click();
      fixture.detectChanges();
      expect(component.draftPrivacyPrefs().maskContactInfo).toBe(false);
      expect(saveBtn.disabled).toBe(true);

      component.toggleDraftPrivacyPref('maskContactInfo');
      component.toggleDraftPrivacyPref('maskReportSensitiveInfo');
      fixture.detectChanges();
      saveBtn.click();
      fixture.detectChanges();

      expect(themeService.maskContactInfo()).toBe(true);
      expect(themeService.maskReportSensitiveInfo()).toBe(true);
      expect(saveBtn.disabled).toBe(true);

      const freshService = new ThemeSettingsService();
      expect(freshService.maskContactInfo()).toBe(true);
      expect(freshService.maskReportSensitiveInfo()).toBe(true);

      // Verify report masking masks Actor ID in generated HTML report
      const evt = component.allAuditEvents()[0];
      const html = component.buildAuditReportHtml(evt);
      expect(html).toContain('••••••');
      expect(html).not.toContain(evt.actorId);
    });

    it('should validate and confirm preference import while rejecting invalid files', () => {
      const toastService = TestBed.inject(ToastService);

      // Invalid import rejected without opening modal
      component.processImportText('{"schemaVersion": 999}', 'invalid.json');
      fixture.detectChanges();
      expect(component.showImportConfirmModal()).toBe(false);
      expect(toastService.toasts().some((t) => t.type === 'error' && t.title === 'Import rejected')).toBe(true);

      // Valid import opens confirmation modal and applies after confirm
      themeService.setTheme('light');
      const exported = themeService.exportPreferencesJson().replace('"theme": "light"', '"theme": "dark"');
      component.processImportText(exported, 'aran-admin-preferences.json');
      fixture.detectChanges();

      expect(component.showImportConfirmModal()).toBe(true);
      component.confirmImportPreferences();
      fixture.detectChanges();

      expect(component.showImportConfirmModal()).toBe(false);
      expect(themeService.theme()).toBe('dark');
      expect(toastService.toasts().some((t) => t.type === 'success' && t.title === 'Preferences imported')).toBe(true);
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

    it('should stage notification preference changes in draft state until Save Changes, support Cancel, and persist across refresh', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const saveBtn = compiled.querySelector('[data-testid="save-notif-prefs-btn"]') as HTMLButtonElement;
      const cancelBtn = compiled.querySelector('[data-testid="cancel-notif-prefs-btn"]') as HTMLButtonElement;
      expect(saveBtn.disabled).toBe(true);
      expect(cancelBtn.disabled).toBe(true);
      expect(compiled.querySelector('[data-testid="unsaved-notif-indicator"]')).toBeNull();

      // Toggle draft preference: saved service value must remain unchanged
      component.toggleDraftNotificationPref('nearfixNewBooking');
      fixture.detectChanges();
      expect(component.draftNotificationPrefs().nearfixNewBooking).toBe(false);
      expect(themeService.notificationPrefs().nearfixNewBooking).toBe(true);
      expect(saveBtn.disabled).toBe(false);
      expect(cancelBtn.disabled).toBe(false);
      expect(compiled.querySelector('[data-testid="unsaved-notif-indicator"]')).not.toBeNull();

      // Cancel restores saved preferences and clears unsaved state
      cancelBtn.click();
      fixture.detectChanges();
      expect(component.draftNotificationPrefs().nearfixNewBooking).toBe(true);
      expect(saveBtn.disabled).toBe(true);

      // Toggle again and Save Changes
      component.toggleDraftNotificationPref('nearfixNewBooking');
      fixture.detectChanges();
      saveBtn.click();
      fixture.detectChanges();

      expect(themeService.notificationPrefs().nearfixNewBooking).toBe(false);
      expect(saveBtn.disabled).toBe(true);
      const toastService = TestBed.inject(ToastService);
      expect(toastService.toasts().some((t) => t.type === 'success' && t.title === 'Preferences saved')).toBe(true);

      // Verify persistence across simulated page refresh
      const freshService = new ThemeSettingsService();
      expect(freshService.notificationPrefs().nearfixNewBooking).toBe(false);
    });

    it('should report an error toast when persisting notification preferences fails', () => {
      const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('QuotaExceededError');
      });
      try {
        component.toggleDraftNotificationPref('nearfixCancellation');
        component.saveNotificationPreferences();

        const toastService = TestBed.inject(ToastService);
        expect(toastService.toasts().some((t) => t.type === 'error' && t.title === 'Save failed')).toBe(true);
      } finally {
        setItemSpy.mockRestore();
      }
    });
    it('should omit removed Data Governance informational section while preserving Mask Sensitive Identifiers and Clear Saved Preferences', () => {
      component.setTab('privacy');
      fixture.detectChanges();
      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.textContent).not.toContain('Data Governance & Local Storage Architecture');
      expect(compiled.textContent).not.toContain('Zero Telemetry Trackers');
      expect(compiled.querySelector('[data-testid="privacy-mode-toggle"]')).not.toBeNull();
      expect(compiled.querySelector('[data-testid="clear-preferences-btn"]')).not.toBeNull();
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

    it('should open full-page audit details only via View Details button with Back, Previous, and Next navigation', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('[data-testid="audit-detail-panel"]')).toBeNull();
      expect(component.isDetailView()).toBe(false);

      // Clicking a table row must NOT open details
      const firstRow = compiled.querySelector('[data-testid^="audit-row-"]') as HTMLTableRowElement;
      expect(firstRow).not.toBeNull();
      firstRow.click();
      fixture.detectChanges();
      expect(component.isDetailView()).toBe(false);

      // Clicking View Details opens full-page details
      const viewBtn = compiled.querySelector('[data-testid="view-details-audit-AUD-1048"]') as HTMLButtonElement;
      expect(viewBtn).not.toBeNull();
      viewBtn.click();
      fixture.detectChanges();

      expect(component.isDetailView()).toBe(true);
      expect(component.selectedEvent()?.id).toBe('AUD-1048');
      const detailsView = compiled.querySelector('[data-testid="audit-details-view"]') as HTMLElement;
      expect(detailsView).not.toBeNull();
      expect(detailsView.textContent).toContain('Approved Estimate');
      expect(detailsView.textContent).toContain('Disputed Invoice');

      // Previous / Next navigation
      component.selectPrevious();
      fixture.detectChanges();
      expect(component.selectedEvent()?.id).not.toBe('AUD-1048');

      // Back to list preserves Audit Logs tab
      const backBtn = compiled.querySelector('[data-testid="back-to-audit-list-btn"]') as HTMLButtonElement;
      backBtn.click();
      fixture.detectChanges();
      expect(component.isDetailView()).toBe(false);
      expect(component.activeTab()).toBe('audit-logs');
    });

    it('should hide list KPI/filters in detail view and directly download a standalone HTML report for only the selected audit record', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('[data-testid="download-audit-report-btn"]')).toBeNull();

      // Open details for AUD-1048
      component.openDetails('AUD-1048');
      fixture.detectChanges();

      expect(compiled.querySelector('[data-testid="kpi-total-audit"]')).toBeNull();
      expect(compiled.querySelector('[data-testid="audit-search-input"]')).toBeNull();

      const downloadBtn = compiled.querySelector('[data-testid="download-audit-record-report-btn"]') as HTMLButtonElement;
      expect(downloadBtn).not.toBeNull();
      expect(downloadBtn.textContent).toContain('Download HTML Report');

      // Verify HTML content includes only AUD-1048 and escapes dynamic HTML
      const selected = component.selectedEvent()!;
      const html = component.buildAuditReportHtml({
        ...selected,
        notes: '<script>alert(1)</script> & verified',
      });
      expect(html).toContain('ARAN Admin Console');
      expect(html).toContain('Individual Audit Record Report');
      expect(html).toContain('Simulated, read-only demonstration record');
      expect(html).toContain('AUD-1048');
      expect(html).toContain('Approved Estimate');
      expect(html).toContain('Disputed Invoice');
      expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; verified');
      expect(html).not.toContain('AUD-1041');

      // Spy on Blob URL lifecycle & anchor download attribute
      const createUrlSpy = vi.fn().mockReturnValue('blob:mock-url');
      const revokeUrlSpy = vi.fn();
      const origCreate = URL.createObjectURL;
      const origRevoke = URL.revokeObjectURL;
      URL.createObjectURL = createUrlSpy;
      URL.revokeObjectURL = revokeUrlSpy;

      const downloadedFiles: string[] = [];
      const origCreateElement = document.createElement.bind(document);
      const createElementSpy = vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
        const el = origCreateElement(tag);
        if (tag === 'a') {
          el.click = () => {
            downloadedFiles.push(el.getAttribute('download') ?? '');
          };
        }
        return el;
      });

      try {
        downloadBtn.click();
        fixture.detectChanges();

        expect(createUrlSpy).toHaveBeenCalledTimes(1);
        expect(revokeUrlSpy).toHaveBeenCalledWith('blob:mock-url');
        expect(downloadedFiles[0]).toBe('AUD-1048-Audit-Report.html');

        // Navigate to previous/next record and verify the downloaded report matches the newly displayed record
        component.selectPrevious();
        fixture.detectChanges();
        const nextRecord = component.selectedEvent()!;
        expect(nextRecord.id).not.toBe('AUD-1048');

        component.downloadIndividualAuditReport();
        expect(downloadedFiles[1]).toBe(`${nextRecord.id}-Audit-Report.html`);
      } finally {
        createElementSpy.mockRestore();
        URL.createObjectURL = origCreate;
        URL.revokeObjectURL = origRevoke;
      }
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

  it('should trigger toast notifications when local settings actions succeed', () => {
    const toastService = TestBed.inject(ToastService);

    component.selectTheme('dark');
    component.togglePrivacyMode({ target: { checked: true } } as unknown as Event);
    component.confirmClearPreferences();

    const toasts = toastService.toasts();
    expect(toasts.length).toBe(3);
    expect(toasts[0].type).toBe('success');
    expect(toasts[0].message).toContain('Dark mode');
    expect(toasts[1].type).toBe('info');
    expect(toasts[1].message).toContain('Privacy mode enabled');
    expect(toasts[2].type).toBe('success');
    expect(toasts[2].message).toContain('cleared');
  });

  describe('Password & Security Tab', () => {
    const MS_PER_DAY = 24 * 60 * 60 * 1000;

    beforeEach(() => {
      component.setTab('password-security');
      fixture.detectChanges();
    });

    it('should render Password Status and Change Password cards with preview notices and no UI demo buttons', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('[data-testid="password-status-card"]')).not.toBeNull();
      expect(compiled.querySelector('[data-testid="change-password-card"]')).not.toBeNull();
      expect(compiled.querySelector('[data-testid="password-backend-preview-notice"]')).not.toBeNull();
      expect(compiled.textContent).toContain('Development Preview');
      expect(compiled.textContent).toContain('15 days');

      const buttons = Array.from(compiled.querySelectorAll('button')).map((b) =>
        (b.textContent ?? '').toLowerCase(),
      );
      expect(buttons.some((label) => label.includes('simulate') || label.includes('test expir'))).toBe(false);
    });

    it('should calculate 15-day Password Status transitions for Active (>3 days), Expiring Soon (1-3 days), and Expired (0 days)', () => {
      const refMs = Date.UTC(2026, 10, 21, 12, 0, 0);
      component.statusReferenceTimeMs.set(refMs);

      // Active: 4 days elapsed -> 11 days remaining
      component.simulatedPasswordLastChangedMs.set(refMs - 4 * MS_PER_DAY);
      fixture.detectChanges();
      const badge = () =>
        (fixture.nativeElement as HTMLElement).querySelector('[data-testid="password-status-badge"]')!;
      expect(component.passwordStatusSnapshot().status).toBe('Active');
      expect(component.passwordStatusSnapshot().daysRemaining).toBe(11);
      expect(badge().classList.contains('admin-status-green')).toBe(true);
      expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid="password-expiry-warning"]')).toBeNull();

      // Expiring Soon: 12 days elapsed -> 3 days remaining
      component.simulatedPasswordLastChangedMs.set(refMs - 12 * MS_PER_DAY);
      fixture.detectChanges();
      expect(component.passwordStatusSnapshot().status).toBe('Expiring Soon');
      expect(component.passwordStatusSnapshot().daysRemaining).toBe(3);
      expect(badge().classList.contains('admin-status-amber')).toBe(true);
      expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid="password-expiry-warning"]')).not.toBeNull();

      // Expiring Soon: 14 days elapsed -> 1 day remaining
      component.simulatedPasswordLastChangedMs.set(refMs - 14 * MS_PER_DAY);
      fixture.detectChanges();
      expect(component.passwordStatusSnapshot().status).toBe('Expiring Soon');
      expect(component.passwordStatusSnapshot().daysRemaining).toBe(1);

      // Expired: 15 days elapsed -> 0 days remaining
      component.simulatedPasswordLastChangedMs.set(refMs - 15 * MS_PER_DAY);
      fixture.detectChanges();
      expect(component.passwordStatusSnapshot().status).toBe('Expired');
      expect(component.passwordStatusSnapshot().daysRemaining).toBe(0);
      expect(badge().classList.contains('admin-status-red')).toBe(true);
      expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid="password-expiry-warning"]')).not.toBeNull();
    });

    it('should enforce 12-24 character length boundaries without silent truncation', () => {
      component.onCurrentPasswordInput('old');

      // 11 chars -> invalid (<12)
      component.onNewPasswordInput('Abcdef123!@');
      fixture.detectChanges();
      expect(component.passwordValidation().hasValidLength).toBe(false);
      expect(component.isNewPasswordPolicyValid()).toBe(false);

      // 12 chars -> valid
      component.onNewPasswordInput('Abcdef123!@#');
      fixture.detectChanges();
      expect(component.newPassword().length).toBe(12);
      expect(component.passwordValidation().hasValidLength).toBe(true);
      expect(component.isNewPasswordPolicyValid()).toBe(true);

      // 24 chars -> valid
      const twentyFour = 'Abcdefghijkl1234567890!@';
      expect(twentyFour.length).toBe(24);
      component.onNewPasswordInput(twentyFour);
      fixture.detectChanges();
      expect(component.passwordValidation().hasValidLength).toBe(true);
      expect(component.passwordValidation().exceedsMaxLength).toBe(false);
      expect(component.isNewPasswordPolicyValid()).toBe(true);

      // 25 chars -> invalid (>24) and full input preserved (no silent truncation)
      const twentyFive = 'Abcdefghijkl1234567890!@#';
      expect(twentyFive.length).toBe(25);
      component.onNewPasswordInput(twentyFive);
      fixture.detectChanges();
      const compiled = fixture.nativeElement as HTMLElement;
      expect(component.newPassword().length).toBe(25);
      expect(component.passwordValidation().exceedsMaxLength).toBe(true);
      expect(component.passwordValidation().hasValidLength).toBe(false);
      expect(component.isNewPasswordPolicyValid()).toBe(false);
      expect(compiled.querySelector('[data-testid="new-password-maxlength-error"]')).not.toBeNull();
      expect(compiled.querySelector('[data-testid="new-password-counter"]')?.textContent?.trim()).toBe('25 / 24');
    });

    it('should enforce uppercase, lowercase, number, and special character rules independently', () => {
      component.onNewPasswordInput('abcdefghijkl1!'); // missing uppercase
      expect(component.passwordValidation().hasUppercase).toBe(false);
      expect(component.isNewPasswordPolicyValid()).toBe(false);

      component.onNewPasswordInput('ABCDEFGHIJKL1!'); // missing lowercase
      expect(component.passwordValidation().hasLowercase).toBe(false);
      expect(component.isNewPasswordPolicyValid()).toBe(false);

      component.onNewPasswordInput('Abcdefghijkl!@'); // missing number
      expect(component.passwordValidation().hasNumber).toBe(false);
      expect(component.isNewPasswordPolicyValid()).toBe(false);

      component.onNewPasswordInput('Abcdefghijkl12'); // missing special char
      expect(component.passwordValidation().hasSpecialChar).toBe(false);
      expect(component.isNewPasswordPolicyValid()).toBe(false);

      component.onNewPasswordInput('Abcdefghijk1!@'); // all 4 + length 14
      expect(component.isNewPasswordPolicyValid()).toBe(true);
    });

    it('should not apply strength rules to Current Password and should block reusing Current Password as New Password', () => {
      // Short/simple current password is still accepted as non-empty
      component.onCurrentPasswordInput('old');
      component.onNewPasswordInput('StrongPass123!@');
      component.onConfirmPasswordInput('StrongPass123!@');
      fixture.detectChanges();
      expect(component.hasCurrentPassword()).toBe(true);
      expect(component.isPasswordFormValid()).toBe(true);

      // Reusing Current Password as New Password is invalid
      component.onCurrentPasswordInput('StrongPass123!@');
      component.onNewPasswordInput('StrongPass123!@');
      component.onConfirmPasswordInput('StrongPass123!@');
      fixture.detectChanges();
      const compiled = fixture.nativeElement as HTMLElement;
      expect(component.passwordValidation().isSameAsCurrent).toBe(true);
      expect(component.isPasswordFormValid()).toBe(false);
      expect(compiled.querySelector('[data-testid="new-password-reuse-error"]')).not.toBeNull();
    });

    it('should verify Confirm New Password matching and visibility toggles', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      component.onCurrentPasswordInput('OldPass123!');
      component.onNewPasswordInput('NewStrongPass123!');
      component.onConfirmPasswordInput('DifferentPass123!');
      fixture.detectChanges();

      expect(component.passwordsMatch()).toBe(false);
      expect(compiled.querySelector('[data-testid="confirm-password-mismatch"]')).not.toBeNull();

      component.onConfirmPasswordInput('NewStrongPass123!');
      fixture.detectChanges();
      expect(component.passwordsMatch()).toBe(true);
      expect(compiled.querySelector('[data-testid="confirm-password-match"]')).not.toBeNull();

      const currentInput = compiled.querySelector('[data-testid="current-password-input"]') as HTMLInputElement;
      const toggleCurrent = compiled.querySelector('[data-testid="toggle-current-password-visibility"]') as HTMLButtonElement;
      expect(currentInput.type).toBe('password');
      toggleCurrent.click();
      fixture.detectChanges();
      expect(currentInput.type).toBe('text');
      expect(toggleCurrent.getAttribute('aria-pressed')).toBe('true');
    });

    it('should keep Change Password disabled when backend integration is unavailable and never emit fake success', () => {
      component.onCurrentPasswordInput('OldPassword123!');
      component.onNewPasswordInput('NewStrongPass123!');
      component.onConfirmPasswordInput('NewStrongPass123!');
      fixture.detectChanges();

      const toastService = TestBed.inject(ToastService);
      const compiled = fixture.nativeElement as HTMLElement;
      const submitBtn = compiled.querySelector('[data-testid="submit-password-change-btn"]') as HTMLButtonElement;

      expect(component.isPasswordFormValid()).toBe(true);
      expect(component.isPasswordBackendAvailable).toBe(false);
      expect(component.canSubmitPasswordChange()).toBe(false);
      expect(submitBtn.disabled).toBe(true);

      component.submitPasswordChange();
      fixture.detectChanges();
      expect(toastService.toasts().length).toBe(0);
    });

    it('should clear all password fields on Cancel and tab exit, and never store or export passwords', () => {
      component.onCurrentPasswordInput('SecretCurrent99!');
      component.onNewPasswordInput('SecretNewPass99!');
      component.onConfirmPasswordInput('SecretNewPass99!');
      component.toggleNewPasswordVisibility();
      fixture.detectChanges();

      const cancelBtn = (fixture.nativeElement as HTMLElement).querySelector(
        '[data-testid="cancel-password-change-btn"]',
      ) as HTMLButtonElement;
      cancelBtn.click();
      fixture.detectChanges();

      expect(component.currentPassword()).toBe('');
      expect(component.newPassword()).toBe('');
      expect(component.confirmPassword()).toBe('');
      expect(component.showNewPassword()).toBe(false);

      // Re-populate and switch tabs -> clears password state
      component.onCurrentPasswordInput('TempCurrent99!');
      component.onNewPasswordInput('TempNewPass99!');
      component.onConfirmPasswordInput('TempNewPass99!');
      component.setTab('appearance');
      fixture.detectChanges();
      expect(component.currentPassword()).toBe('');
      expect(component.newPassword()).toBe('');
      expect(component.confirmPassword()).toBe('');

      // Verify nothing containing password secrets is in storage or preferences export
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)!;
        const val = localStorage.getItem(key) ?? '';
        expect(val).not.toContain('Secret');
        expect(val).not.toContain('TempCurrent');
      }
      const exported = themeService.exportPreferencesJson();
      expect(exported).not.toContain('Secret');
      expect(exported).not.toContain('password');
    });
  });
});
