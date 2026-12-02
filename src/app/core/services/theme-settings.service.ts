import { Injectable, signal, computed } from '@angular/core';

export type ThemeMode = 'light' | 'dark' | 'system';
export type TimeFormat = '12h' | '24h';
export type DateFormat = 'standard' | 'iso';
export type SettingsTabTarget =
  | 'audit-logs'
  | 'appearance'
  | 'notifications'
  | 'privacy'
  | 'password-security';

export interface PrivacyPreferences {
  privacyMode: boolean;
  maskContactInfo: boolean;
  maskReportSensitiveInfo: boolean;
}

export interface ExportedPreferencesPayload {
  schemaVersion: number;
  exportedAt: string;
  preferences: {
    theme: ThemeMode;
    reducedMotion: boolean;
    timeFormat: TimeFormat;
    dateFormat: DateFormat;
    privacy: PrivacyPreferences;
    notificationPrefs: NotificationPreferences;
  };
}

export interface NotificationPreferences {
  nearfixNewBooking: boolean;
  nearfixCancellation: boolean;
  nearfixQuoteDispute: boolean;
  nearfixComplaintReview: boolean;
  nearfixProviderVerification: boolean;
  nearfixPaymentException: boolean;
  rescuelinkSosAwaitingReview: boolean;
  rescuelinkDisasterVerification: boolean;
  rescuelinkReliefCoordination: boolean;
  rescuelinkVolunteerDonationReview: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class ThemeSettingsService {
  readonly THEME_KEY = 'aran_admin_theme';
  readonly MOTION_KEY = 'aran_admin_reduced_motion';
  readonly TIME_KEY = 'aran_admin_time_format';
  readonly DATE_KEY = 'aran_admin_date_format';
  readonly NOTIF_KEY = 'aran_admin_notification_prefs';
  readonly PRIVACY_KEY = 'aran_admin_privacy_mode';
  readonly MASK_CONTACT_KEY = 'aran_admin_mask_contact';
  readonly MASK_REPORT_KEY = 'aran_admin_mask_reports';
  readonly PREFS_EXPORT_SCHEMA_VERSION = 1;
  readonly MAX_IMPORT_BYTES = 65536;

  readonly theme = signal<ThemeMode>('system');
  readonly systemIsDark = signal<boolean>(false);
  readonly reducedMotion = signal<boolean>(false);
  readonly timeFormat = signal<TimeFormat>('12h');
  readonly dateFormat = signal<DateFormat>('standard');
  readonly privacyMode = signal<boolean>(false);
  readonly maskContactInfo = signal<boolean>(false);
  readonly maskReportSensitiveInfo = signal<boolean>(false);
  readonly requestedSettingsTab = signal<{ tab: SettingsTabTarget; nonce: number } | null>(null);
  private settingsTabNonce = 0;

  readonly notificationPrefs = signal<NotificationPreferences>({
    nearfixNewBooking: true,
    nearfixCancellation: true,
    nearfixQuoteDispute: true,
    nearfixComplaintReview: true,
    nearfixProviderVerification: true,
    nearfixPaymentException: true,
    rescuelinkSosAwaitingReview: true,
    rescuelinkDisasterVerification: true,
    rescuelinkReliefCoordination: true,
    rescuelinkVolunteerDonationReview: true,
  });

  // Effective dark mode indicator: true if dark or (system and OS is dark)
  readonly isDark = computed(() => {
    const t = this.theme();
    if (t === 'dark') return true;
    if (t === 'light') return false;
    return this.systemIsDark();
  });

  requestSettingsTab(tab: SettingsTabTarget): void {
    this.settingsTabNonce += 1;
    this.requestedSettingsTab.set({ tab, nonce: this.settingsTabNonce });
  }

  clearRequestedSettingsTab(): void {
    this.requestedSettingsTab.set(null);
  }

  constructor() {
    this.init();
  }

  init(): void {
    if (typeof window === 'undefined') return;

    // Detect system dark mode
    if (window.matchMedia) {
      try {
        const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
        this.systemIsDark.set(mediaQuery.matches);
        mediaQuery.addEventListener?.('change', (e) => {
          this.systemIsDark.set(e.matches);
          this.applyTheme();
        });

        // Detect system reduced motion by default and listen for OS changes
        const motionMediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
        this.reducedMotion.set(motionMediaQuery.matches);
        motionMediaQuery.addEventListener?.('change', (e) => {
          try {
            if (localStorage.getItem(this.MOTION_KEY) === null) {
              this.reducedMotion.set(e.matches);
              this.applyMotion();
            }
          } catch {
            this.reducedMotion.set(e.matches);
            this.applyMotion();
          }
        });
      } catch {
        // matchMedia unsupported or mock environment
      }
    }

    // Safely load stored preferences from browser localStorage
    try {
      // Clean up legacy table density if present in storage
      localStorage.removeItem('aran_admin_density');

      const savedTheme = localStorage.getItem(this.THEME_KEY) as ThemeMode;
      if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') {
        this.theme.set(savedTheme);
      }

      const savedMotion = localStorage.getItem(this.MOTION_KEY);
      if (savedMotion !== null) {
        this.reducedMotion.set(savedMotion === 'true');
      }

      const savedTime = localStorage.getItem(this.TIME_KEY) as TimeFormat;
      if (savedTime === '12h' || savedTime === '24h') {
        this.timeFormat.set(savedTime);
      }

      const savedDate = localStorage.getItem(this.DATE_KEY) as DateFormat;
      if (savedDate === 'standard' || savedDate === 'iso') {
        this.dateFormat.set(savedDate);
      }

      const savedPrivacy = localStorage.getItem(this.PRIVACY_KEY);
      if (savedPrivacy !== null) {
        this.privacyMode.set(savedPrivacy === 'true');
      }

      const savedMaskContact = localStorage.getItem(this.MASK_CONTACT_KEY);
      if (savedMaskContact !== null) {
        this.maskContactInfo.set(savedMaskContact === 'true');
      }

      const savedMaskReport = localStorage.getItem(this.MASK_REPORT_KEY);
      if (savedMaskReport !== null) {
        this.maskReportSensitiveInfo.set(savedMaskReport === 'true');
      }

      const savedNotifs = localStorage.getItem(this.NOTIF_KEY);
      if (savedNotifs) {
        this.notificationPrefs.set(JSON.parse(savedNotifs));
      }
    } catch {
      // localStorage restricted or unavailable
    }

    this.applyAll();
  }

  setTheme(mode: ThemeMode): void {
    this.theme.set(mode);
    try {
      localStorage.setItem(this.THEME_KEY, mode);
    } catch {}
    this.applyTheme();
  }

  setReducedMotion(enabled: boolean): void {
    this.reducedMotion.set(enabled);
    try {
      localStorage.setItem(this.MOTION_KEY, String(enabled));
    } catch {}
    this.applyMotion();
  }

  setTimeFormat(format: TimeFormat): void {
    this.timeFormat.set(format);
    try {
      localStorage.setItem(this.TIME_KEY, format);
    } catch {}
  }

  setDateFormat(format: DateFormat): void {
    this.dateFormat.set(format);
    try {
      localStorage.setItem(this.DATE_KEY, format);
    } catch {}
  }

  setPrivacyMode(enabled: boolean): void {
    this.privacyMode.set(enabled);
    try {
      localStorage.setItem(this.PRIVACY_KEY, String(enabled));
    } catch {}
  }

  savePrivacyPreferences(prefs: PrivacyPreferences): boolean {
    const copy = { ...prefs };
    try {
      localStorage.setItem(this.PRIVACY_KEY, String(copy.privacyMode));
      localStorage.setItem(this.MASK_CONTACT_KEY, String(copy.maskContactInfo));
      localStorage.setItem(this.MASK_REPORT_KEY, String(copy.maskReportSensitiveInfo));
      this.privacyMode.set(copy.privacyMode);
      this.maskContactInfo.set(copy.maskContactInfo);
      this.maskReportSensitiveInfo.set(copy.maskReportSensitiveInfo);
      return true;
    } catch {
      return false;
    }
  }

  private applyMask(value: string, enabled: boolean): string {
    return enabled ? '••••••' : value;
  }

  maskPrivateValue(value: string): string {
    return this.applyMask(value, this.privacyMode());
  }

  maskContactValue(value: string): string {
    return this.applyMask(value, this.maskContactInfo());
  }

  maskReportValue(value: string): string {
    return this.applyMask(value, this.maskReportSensitiveInfo());
  }

  exportPreferencesJson(): string {
    const payload: ExportedPreferencesPayload = {
      schemaVersion: this.PREFS_EXPORT_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      preferences: {
        theme: this.theme(),
        reducedMotion: this.reducedMotion(),
        timeFormat: this.timeFormat(),
        dateFormat: this.dateFormat(),
        privacy: {
          privacyMode: this.privacyMode(),
          maskContactInfo: this.maskContactInfo(),
          maskReportSensitiveInfo: this.maskReportSensitiveInfo(),
        },
        notificationPrefs: { ...this.notificationPrefs() },
      },
    };
    return JSON.stringify(payload, null, 2);
  }

  validateImportedPreferences(
    rawText: string,
  ): { valid: true; data: ExportedPreferencesPayload } | { valid: false; error: string } {
    if (!rawText || rawText.length > this.MAX_IMPORT_BYTES) {
      return { valid: false, error: 'Preferences file is empty or exceeds the 64 KB limit.' };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return { valid: false, error: 'Invalid JSON syntax in preferences file.' };
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { valid: false, error: 'Preferences file must contain a JSON object.' };
    }

    const obj = parsed as Record<string, unknown>;
    const allowedTopKeys = new Set(['schemaVersion', 'exportedAt', 'preferences']);
    for (const key of Object.keys(obj)) {
      if (!allowedTopKeys.has(key)) {
        return { valid: false, error: `Unsupported top-level field: ${key}.` };
      }
    }

    if (obj['schemaVersion'] !== this.PREFS_EXPORT_SCHEMA_VERSION) {
      return {
        valid: false,
        error: `Unsupported schema version. Expected ${this.PREFS_EXPORT_SCHEMA_VERSION}.`,
      };
    }

    const prefs = obj['preferences'];
    if (!prefs || typeof prefs !== 'object' || Array.isArray(prefs)) {
      return { valid: false, error: 'Missing or invalid preferences object.' };
    }

    const p = prefs as Record<string, unknown>;
    const allowedPrefKeys = new Set([
      'theme',
      'reducedMotion',
      'timeFormat',
      'dateFormat',
      'privacy',
      'notificationPrefs',
    ]);
    for (const key of Object.keys(p)) {
      if (!allowedPrefKeys.has(key)) {
        return { valid: false, error: `Unsupported preference field: ${key}.` };
      }
    }

    if (p['theme'] !== 'light' && p['theme'] !== 'dark' && p['theme'] !== 'system') {
      return { valid: false, error: 'Invalid theme value.' };
    }
    if (typeof p['reducedMotion'] !== 'boolean') {
      return { valid: false, error: 'Invalid reducedMotion value.' };
    }
    if (p['timeFormat'] !== '12h' && p['timeFormat'] !== '24h') {
      return { valid: false, error: 'Invalid timeFormat value.' };
    }
    if (p['dateFormat'] !== 'standard' && p['dateFormat'] !== 'iso') {
      return { valid: false, error: 'Invalid dateFormat value.' };
    }

    const priv = p['privacy'];
    if (!priv || typeof priv !== 'object' || Array.isArray(priv)) {
      return { valid: false, error: 'Invalid privacy preferences object.' };
    }
    const privObj = priv as Record<string, unknown>;
    const allowedPrivacyKeys = ['privacyMode', 'maskContactInfo', 'maskReportSensitiveInfo'];
    if (
      Object.keys(privObj).some((k) => !allowedPrivacyKeys.includes(k)) ||
      allowedPrivacyKeys.some((k) => typeof privObj[k] !== 'boolean')
    ) {
      return { valid: false, error: 'Invalid or missing privacy preference flags.' };
    }

    const notif = p['notificationPrefs'];
    if (!notif || typeof notif !== 'object' || Array.isArray(notif)) {
      return { valid: false, error: 'Invalid notificationPrefs object.' };
    }
    const notifObj = notif as Record<string, unknown>;
    const requiredNotifKeys: (keyof NotificationPreferences)[] = [
      'nearfixNewBooking',
      'nearfixCancellation',
      'nearfixQuoteDispute',
      'nearfixComplaintReview',
      'nearfixProviderVerification',
      'nearfixPaymentException',
      'rescuelinkSosAwaitingReview',
      'rescuelinkDisasterVerification',
      'rescuelinkReliefCoordination',
      'rescuelinkVolunteerDonationReview',
    ];
    if (
      Object.keys(notifObj).some((k) => !requiredNotifKeys.includes(k as keyof NotificationPreferences)) ||
      requiredNotifKeys.some((k) => typeof notifObj[k] !== 'boolean')
    ) {
      return { valid: false, error: 'Invalid or missing notification preference flags.' };
    }

    return {
      valid: true,
      data: {
        schemaVersion: this.PREFS_EXPORT_SCHEMA_VERSION,
        exportedAt: typeof obj['exportedAt'] === 'string' ? obj['exportedAt'] : new Date().toISOString(),
        preferences: {
          theme: p['theme'],
          reducedMotion: p['reducedMotion'],
          timeFormat: p['timeFormat'],
          dateFormat: p['dateFormat'],
          privacy: {
            privacyMode: privObj['privacyMode'] as boolean,
            maskContactInfo: privObj['maskContactInfo'] as boolean,
            maskReportSensitiveInfo: privObj['maskReportSensitiveInfo'] as boolean,
          },
          notificationPrefs: { ...(notifObj as unknown as NotificationPreferences) },
        },
      },
    };
  }

  applyImportedPreferences(payload: ExportedPreferencesPayload): boolean {
    const p = payload.preferences;
    try {
      this.setTheme(p.theme);
      this.setReducedMotion(p.reducedMotion);
      this.setTimeFormat(p.timeFormat);
      this.setDateFormat(p.dateFormat);
      const privSaved = this.savePrivacyPreferences(p.privacy);
      const notifSaved = this.saveNotificationPrefs(p.notificationPrefs);
      return privSaved && notifSaved;
    } catch {
      return false;
    }
  }

  toggleNotificationPref(key: keyof NotificationPreferences): void {
    this.notificationPrefs.update((prev) => {
      const updated = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(this.NOTIF_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }

  saveNotificationPrefs(prefs: NotificationPreferences): boolean {
    const copy = { ...prefs };
    try {
      localStorage.setItem(this.NOTIF_KEY, JSON.stringify(copy));
      this.notificationPrefs.set(copy);
      return true;
    } catch {
      return false;
    }
  }

  getSystemReducedMotion(): boolean {
    if (typeof window !== 'undefined' && window.matchMedia) {
      try {
        return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      } catch {}
    }
    return false;
  }

  resetAppearance(): void {
    this.setTheme('system');
    this.setReducedMotion(this.getSystemReducedMotion());
    this.setTimeFormat('12h');
    this.setDateFormat('standard');
  }

  clearAllSavedPreferences(): void {
    try {
      localStorage.removeItem(this.THEME_KEY);
      localStorage.removeItem(this.MOTION_KEY);
      localStorage.removeItem(this.TIME_KEY);
      localStorage.removeItem(this.DATE_KEY);
      localStorage.removeItem(this.NOTIF_KEY);
      localStorage.removeItem(this.PRIVACY_KEY);
      localStorage.removeItem(this.MASK_CONTACT_KEY);
      localStorage.removeItem(this.MASK_REPORT_KEY);
      localStorage.removeItem('aran_admin_density');
    } catch {}

    this.theme.set('system');
    this.reducedMotion.set(this.getSystemReducedMotion());
    this.timeFormat.set('12h');
    this.dateFormat.set('standard');
    this.privacyMode.set(false);
    this.maskContactInfo.set(false);
    this.maskReportSensitiveInfo.set(false);
    this.notificationPrefs.set({
      nearfixNewBooking: true,
      nearfixCancellation: true,
      nearfixQuoteDispute: true,
      nearfixComplaintReview: true,
      nearfixProviderVerification: true,
      nearfixPaymentException: true,
      rescuelinkSosAwaitingReview: true,
      rescuelinkDisasterVerification: true,
      rescuelinkReliefCoordination: true,
      rescuelinkVolunteerDonationReview: true,
    });

    this.applyAll();
  }

  private applyAll(): void {
    this.applyTheme();
    this.applyMotion();
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('density-compact');
    }
  }

  private applyTheme(): void {
    if (typeof document === 'undefined') return;
    const docEl = document.documentElement;
    if (this.isDark()) {
      docEl.classList.add('dark');
    } else {
      docEl.classList.remove('dark');
    }
  }

  private applyMotion(): void {
    if (typeof document === 'undefined') return;
    const docEl = document.documentElement;
    if (this.reducedMotion()) {
      docEl.classList.add('reduced-motion');
    } else {
      docEl.classList.remove('reduced-motion');
    }
  }

  /**
   * Formats a sample or audit timestamp according to user's 12h/24h and standard/iso preferences.
   * Target Timezone: Sri Lanka Standard Time (Asia/Colombo · UTC+5:30).
   */
  formatDateTime(isoDateString: string): string {
    const d = new Date(isoDateString);
    if (isNaN(d.getTime())) return isoDateString;

    // Date portion
    let dateStr = '';
    if (this.dateFormat() === 'iso') {
      dateStr = d.toISOString().slice(0, 10);
    } else {
      dateStr = d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }

    // Time portion
    let timeStr = '';
    if (this.timeFormat() === '24h') {
      timeStr = d.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
    } else {
      timeStr = d.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
    }

    return `${dateStr}, ${timeStr}`;
  }
}
