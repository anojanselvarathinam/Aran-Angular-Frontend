import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SettingsAuditLogsComponent } from './settings-audit-logs.component';
import { ThemeSettingsService } from '../../../core/services/theme-settings.service';
import { ToastService } from '../../../core/services/toast.service';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { vi } from 'vitest';

describe('SettingsAuditLogsComponent', () => {
  let component: SettingsAuditLogsComponent;
  let fixture: ComponentFixture<SettingsAuditLogsComponent>;
  let themeService: ThemeSettingsService;
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    document.documentElement.className = '';

    await TestBed.configureTestingModule({
      imports: [SettingsAuditLogsComponent],
      providers: [ThemeSettingsService, provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(SettingsAuditLogsComponent);
    component = fixture.componentInstance;
    themeService = TestBed.inject(ThemeSettingsService);
    http = TestBed.inject(HttpTestingController);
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
    expect(compiled.textContent).toContain('Local preferences · Live audit logs');
  });

  it('should default to Audit Logs as first tab and switch between all 6 settings tabs', () => {
    expect(component.activeTab()).toBe('audit-logs');

    const compiled = fixture.nativeElement as HTMLElement;
    const firstTab = compiled.querySelector('[data-testid^="tab-"]');
    expect(firstTab?.getAttribute('data-testid')).toBe('tab-audit-logs');

    component.setTab('appearance');
    fixture.detectChanges();
    expect(component.activeTab()).toBe('appearance');
    expect(compiled.textContent).not.toContain('Platform Language & Localization');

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
      expect(compiled.textContent).toContain('Server Enforced');
      expect(compiled.textContent).toContain('Single Admin Role');
      expect(compiled.textContent).toContain('Not Connected');
      expect(compiled.textContent).toContain('Admin sign-in is verified by the ARAN backend');
      expect(compiled.textContent).not.toContain('simulated');
    });
  });

  describe('Audit Logs (live server records, mocked HTTP)', () => {
    const URL = '/api/admin/audit-logs';
    const isList = (r: HttpRequest<unknown>) => r.method === 'GET' && r.url === URL;
    const listRequests = (): TestRequest[] => http.match((r) => isList(r) && r.params.get('pageSize') !== '1');
    const text = (id: string) =>
      (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${id}"]`)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    const byTestId = (id: string) => (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${id}"]`);

    // AuditLogResponse as the server serialises it.
    function entry(id: string, extra: Record<string, unknown> = {}) {
      return {
        auditId: `${id}aaaaaa-1111-2222-3333-44445555${id}`,
        actorUserId: '9f8e7d6c-1111-2222-3333-abcdef123456',
        module: 'NearFix', action: 'Updated', entityType: 'TransportSetting',
        entityId: '0a0b0c0d-1111-2222-3333-999988887777',
        oldValues: { rateLkrPerKm: 100 }, newValues: { rateLkrPerKm: 120 },
        createdAt: '2026-12-10T08:00:00Z',
        ...extra,
      };
    }
    const page = (items: unknown[], totalCount: number, pageNo = 1, size = 10) =>
      ({ items, page: pageNo, pageSize: size, totalCount });

    function flushCounts(total = 42, admin = 7): void {
      const counts = http.match((r) => isList(r) && r.params.get('pageSize') === '1');
      expect(counts.length).toBe(2);
      counts.find((r) => !r.request.params.has('module'))!.flush(page([], total, 1, 1));
      counts.find((r) => r.request.params.get('module') === 'Shared')!.flush(page([], admin, 1, 1));
    }

    function flushList(body: object): TestRequest {
      const [req] = listRequests();
      req.flush(body);
      fixture.detectChanges();
      return req;
    }

    afterEach(() => {
      vi.restoreAllMocks();
      http.verify();
    });

    it('requests the first server page and shows loading first', () => {
      expect(byTestId('audit-loading')).not.toBeNull();
      const [req] = listRequests();
      expect(req.request.params.get('page')).toBe('1');
      expect(req.request.params.get('pageSize')).toBe('10');
      expect(req.request.params.keys().sort()).toEqual(['page', 'pageSize']);
      flushCounts();
      req.flush(page([], 0));
    });

    it('shows KPI totals from the server and Not available for unrecorded metrics', () => {
      flushCounts(42, 7);
      flushList(page([entry('a')], 42));
      expect(text('kpi-total-audit')).toBe('42');
      expect(text('kpi-admin-audit')).toBe('7');
      expect(text('kpi-critical-audit')).toBe('Not available');
      expect(text('kpi-review-audit')).toBe('Not available');
    });

    it('renders server records with shortened identifiers and only approved change fields', () => {
      flushCounts();
      flushList(page([
        entry('a', { oldValues: { rateLkrPerKm: 100, email: 'x@example.com' }, newValues: { rateLkrPerKm: 120, token: 'secret-token' } }),
        entry('b', { actorUserId: null, module: 'Shared', action: 'RoleAssigned', entityType: 'UserRole', oldValues: null, newValues: { roleCode: 'admin', scope: 'shared' } }),
      ], 2));
      const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
      expect(content).toContain('Updated · Transport setting');
      expect(content).toContain('User …ef123456');
      expect(content).toContain('System');
      expect(content).toContain('Administration');
      expect(content).toContain('Role assigned · User role');
      expect(content).toContain('Not recorded');
      expect(content).not.toContain('9f8e7d6c-1111-2222-3333-abcdef123456');

      component.openDetails(component.allAuditEvents()[0].auditId);
      const detail = http.expectOne(`${URL}/aaaaaaa-1111-2222-3333-44445555a`);
      detail.flush(entry('a', { oldValues: { rateLkrPerKm: 100, email: 'x@example.com' }, newValues: { rateLkrPerKm: 120, token: 'secret-token' } }));
      fixture.detectChanges();
      expect(text('audit-detail-previous')).toBe('rateLkrPerKm: 100 · 1 field(s) withheld');
      expect(text('audit-detail-new')).toBe('rateLkrPerKm: 120 · 1 field(s) withheld');
      const detailText = (fixture.nativeElement as HTMLElement).textContent ?? '';
      for (const secret of ['x@example.com', 'secret-token', '0a0b0c0d-1111-2222-3333-999988887777']) {
        expect(detailText).not.toContain(secret);
      }
    });

    it('sends supported filters to the server and resets to page 1', () => {
      vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-11T06:00:00Z'));
      flushCounts();
      flushList(page([entry('a')], 30));

      component.onDomainFilterChange({ target: { value: 'RescueLink LK' } } as unknown as Event);
      let [req] = listRequests();
      expect(req.request.params.get('module')).toBe('RescueLink');
      req.flush(page([], 0));

      component.onActionCategoryFilterChange({ target: { value: 'StatusChanged' } } as unknown as Event);
      [req] = listRequests();
      expect(req.request.params.get('action')).toBe('StatusChanged');
      req.flush(page([], 0));

      component.onDateRangeFilterChange({ target: { value: 'today' } } as unknown as Event);
      [req] = listRequests();
      // Sri Lanka 11 Dec 2026, 00:00 to 23:59:59.999 (+05:30), both inclusive on the server.
      expect(req.request.params.get('from')).toBe('2026-12-10T18:30:00.000Z');
      expect(req.request.params.get('to')).toBe('2026-12-11T18:29:59.999Z');
      expect(req.request.params.get('page')).toBe('1');
      req.flush(page([], 0));
      fixture.detectChanges();
      expect(text('empty-audit-state')).toContain('No audit records match your filters');

      component.clearAuditFilters();
      [req] = listRequests();
      expect(req.request.params.keys().sort()).toEqual(['page', 'pageSize']);
      req.flush(page([], 0));
    });

    it('disables filters and sorting the server does not support', () => {
      flushCounts();
      flushList(page([entry('a')], 1));
      for (const id of ['audit-search-input', 'severity-filter', 'result-filter']) {
        expect((byTestId(id) as HTMLInputElement).disabled).toBe(true);
      }
      expect((fixture.nativeElement as HTMLElement).querySelectorAll('[data-testid="audit-table"] thead button').length).toBe(0);
    });

    it('uses server pagination for Next, Previous and page size', () => {
      flushCounts();
      flushList(page(Array.from({ length: 10 }, (_, i) => entry(String(i))), 25));
      expect(text('audit-range')).toContain('1–10 of 25');
      expect(text('audit-page-label')).toBe('Page 1 of 3');

      (byTestId('audit-next-page') as HTMLButtonElement).click();
      let [req] = listRequests();
      expect(req.request.params.get('page')).toBe('2');
      req.flush(page([entry('k')], 25, 2));
      fixture.detectChanges();
      expect(text('audit-range')).toContain('11–11 of 25');

      component.onPageSizeChange({ target: { value: '25' } } as unknown as Event);
      [req] = listRequests();
      expect(req.request.params.get('page')).toBe('1');
      expect(req.request.params.get('pageSize')).toBe('25');
      req.flush(page([], 25, 1, 25));
    });

    it('opens details via GET by ID, navigates within the page, and reports detail errors', () => {
      flushCounts();
      flushList(page([entry('a'), entry('b')], 12));
      const [first, second] = component.allAuditEvents();

      (byTestId(`view-details-audit-${first.auditId}`) as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(byTestId('audit-detail-loading')).not.toBeNull();
      http.expectOne(`${URL}/${first.auditId}`).flush(entry('a', { newValues: { rateLkrPerKm: 150 } }));
      fixture.detectChanges();
      expect(text('audit-detail-new')).toBe('rateLkrPerKm: 150');
      expect(text('audit-record-counter')).toBe('1 / 12');

      (byTestId('audit-next-btn') as HTMLButtonElement).click();
      http.expectOne(`${URL}/${second.auditId}`).flush({}, { status: 404, statusText: 'Not Found' });
      fixture.detectChanges();
      expect(text('audit-detail-error')).toContain('not found');
      expect(text('audit-record-counter')).toBe('2 / 12');
      expect((byTestId('audit-next-btn') as HTMLButtonElement).disabled).toBe(true);

      (byTestId('back-to-audit-list-btn') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(byTestId('audit-table')).not.toBeNull();
    });

    it('downloads a report containing only the displayed record data', () => {
      flushCounts();
      flushList(page([entry('a')], 1));
      component.openDetails(component.allAuditEvents()[0].auditId);
      http.expectOne(`${URL}/${component.allAuditEvents()[0].auditId}`).flush(entry('a'));
      const html = component.buildAuditReportHtml(component.selectedEvent()!);
      expect(html).toContain('Updated · Transport setting');
      expect(html).toContain('rateLkrPerKm: 120');
      expect(html).not.toContain('Simulated');
      expect(html).not.toContain('9f8e7d6c-1111-2222-3333-abcdef123456');
    });

    it('shows an error with retry instead of records when the server fails', () => {
      http.match((r) => isList(r) && r.params.get('pageSize') === '1')
        .forEach((r) => r.flush({}, { status: 503, statusText: 'Unavailable' }));
      flushList({});
      expect(byTestId('audit-error')).not.toBeNull();
      expect(byTestId('empty-audit-state')).toBeNull();
      expect(text('kpi-total-audit')).toBe('N/A');

      (byTestId('audit-error')!.querySelector('button') as HTMLButtonElement).click();
      flushCounts();
      flushList(page([], 0));
      expect(text('empty-audit-state')).toContain('No audit records available');
    });

    it('treats a malformed response as an error, not as data', () => {
      flushCounts();
      flushList(page([entry('a', { module: 'Billing' })], 1));
      expect(byTestId('audit-error')).not.toBeNull();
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
});
