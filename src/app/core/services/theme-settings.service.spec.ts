import { TestBed } from '@angular/core/testing';
import { ThemeSettingsService } from './theme-settings.service';

describe('ThemeSettingsService', () => {
  let service: ThemeSettingsService;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = '';
    TestBed.configureTestingModule({});
    service = TestBed.inject(ThemeSettingsService);
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.className = '';
  });

  it('should be created and default to system theme and standard format', () => {
    expect(service).toBeTruthy();
    expect(service.theme()).toBe('system');
    expect(service.timeFormat()).toBe('12h');
    expect(service.privacyMode()).toBe(false);
  });

  it('should set light theme, update documentElement and persist to localStorage', () => {
    service.setTheme('light');
    expect(service.theme()).toBe('light');
    expect(service.isDark()).toBe(false);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem(service.THEME_KEY)).toBe('light');
  });

  it('should set dark theme, update documentElement and persist to localStorage', () => {
    service.setTheme('dark');
    expect(service.theme()).toBe('dark');
    expect(service.isDark()).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem(service.THEME_KEY)).toBe('dark');
  });

  it('should respond to system dark mode in system theme mode', () => {
    service.setTheme('system');
    service.systemIsDark.set(true);
    expect(service.isDark()).toBe(true);

    service.systemIsDark.set(false);
    expect(service.isDark()).toBe(false);
  });

  it('should toggle reduced-motion preference and apply class', () => {
    service.setReducedMotion(true);
    expect(service.reducedMotion()).toBe(true);
    expect(document.documentElement.classList.contains('reduced-motion')).toBe(true);
    expect(localStorage.getItem(service.MOTION_KEY)).toBe('true');

    service.setReducedMotion(false);
    expect(service.reducedMotion()).toBe(false);
    expect(document.documentElement.classList.contains('reduced-motion')).toBe(false);
  });

  it('should toggle privacy mode, persist to storage and mask sensitive values', () => {
    expect(service.privacyMode()).toBe(false);
    expect(service.maskPrivateValue('Donor #2041')).toBe('Donor #2041');

    service.setPrivacyMode(true);
    expect(service.privacyMode()).toBe(true);
    expect(localStorage.getItem(service.PRIVACY_KEY)).toBe('true');
    expect(service.maskPrivateValue('Donor #2041')).toBe('••••••');
    expect(service.maskPrivateValue('Volunteer Team #04')).toBe('••••••');

    service.setPrivacyMode(false);
    expect(service.privacyMode()).toBe(false);
    expect(localStorage.getItem(service.PRIVACY_KEY)).toBe('false');
    expect(service.maskPrivateValue('Donor #2041')).toBe('Donor #2041');
  });

  it('should clear all saved preferences without touching unrelated keys', () => {
    // Set some app preferences
    service.setTheme('dark');
    service.setReducedMotion(true);
    service.setTimeFormat('24h');
    service.setPrivacyMode(true);

    // Set an unrelated localStorage key
    localStorage.setItem('user_auth_token_mock', 'xyz789');

    service.clearAllSavedPreferences();

    expect(service.theme()).toBe('system');
    expect(service.reducedMotion()).toBe(false);
    expect(service.timeFormat()).toBe('12h');
    expect(service.dateFormat()).toBe('standard');
    expect(service.privacyMode()).toBe(false);

    // Verify aran_admin_* keys were deleted
    expect(localStorage.getItem(service.THEME_KEY)).toBeNull();
    expect(localStorage.getItem(service.MOTION_KEY)).toBeNull();
    expect(localStorage.getItem(service.TIME_KEY)).toBeNull();
    expect(localStorage.getItem(service.PRIVACY_KEY)).toBeNull();
    expect(localStorage.getItem('aran_admin_density')).toBeNull();

    // Verify unrelated key is intact
    expect(localStorage.getItem('user_auth_token_mock')).toBe('xyz789');
  });

  it('should format timestamps with 12h and 24h formats', () => {
    const iso = '2026-11-21T14:30:00Z';
    service.setTimeFormat('12h');
    const formatted12 = service.formatDateTime(iso);
    expect(formatted12).toMatch(/(AM|PM)/);

    service.setTimeFormat('24h');
    const formatted24 = service.formatDateTime(iso);
    expect(formatted24).not.toMatch(/(AM|PM)/);
  });

  it('should reset appearance settings to default values and respect OS reduced-motion preference', () => {
    service.setTheme('dark');
    service.setReducedMotion(false);
    service.setTimeFormat('24h');

    vi.spyOn(service, 'getSystemReducedMotion').mockReturnValue(true);

    service.resetAppearance();

    expect(service.theme()).toBe('system');
    expect(service.reducedMotion()).toBe(true);
    expect(service.timeFormat()).toBe('12h');
    expect(service.dateFormat()).toBe('standard');
  });

  it('should update local notification preview preferences', () => {
    expect(service.notificationPrefs().nearfixNewBooking).toBe(true);
    service.toggleNotificationPref('nearfixNewBooking');
    expect(service.notificationPrefs().nearfixNewBooking).toBe(false);

    const stored = JSON.parse(localStorage.getItem(service.NOTIF_KEY) || '{}');
    expect(stored.nearfixNewBooking).toBe(false);
  });

  it('should save and apply contact and report masking preferences', () => {
    expect(service.maskContactValue('Report #412')).toBe('Report #412');
    expect(service.maskReportValue('ADM-04')).toBe('ADM-04');

    const saved = service.savePrivacyPreferences({
      privacyMode: true,
      maskContactInfo: true,
      maskReportSensitiveInfo: true,
    });
    expect(saved).toBe(true);
    expect(service.maskPrivateValue('Donor #2041')).toBe('••••••');
    expect(service.maskContactValue('Report #412')).toBe('••••••');
    expect(service.maskReportValue('ADM-04')).toBe('••••••');
  });

  it('should export allowlisted preferences with schema version and reject invalid or unsafe imports', () => {
    localStorage.setItem('auth_token', 'secret-token');
    service.setTheme('dark');
    service.savePrivacyPreferences({
      privacyMode: false,
      maskContactInfo: true,
      maskReportSensitiveInfo: false,
    });

    const json = service.exportPreferencesJson();
    expect(json).not.toContain('secret-token');
    const parsed = JSON.parse(json);
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.preferences.theme).toBe('dark');
    expect(parsed.preferences.privacy.maskContactInfo).toBe(true);

    // Valid import passes validation and applies
    const valid = service.validateImportedPreferences(json);
    expect(valid.valid).toBe(true);

    // Rejects wrong schemaVersion
    const badSchema = service.validateImportedPreferences(JSON.stringify({ ...parsed, schemaVersion: 99 }));
    expect(badSchema.valid).toBe(false);

    // Rejects unknown/role escalation fields
    const badRole = service.validateImportedPreferences(
      JSON.stringify({ ...parsed, role: 'super_admin' }),
    );
    expect(badRole.valid).toBe(false);

    // Rejects HTML / malformed JSON
    expect(service.validateImportedPreferences('<html><body>bad</body></html>').valid).toBe(false);
  });
});
