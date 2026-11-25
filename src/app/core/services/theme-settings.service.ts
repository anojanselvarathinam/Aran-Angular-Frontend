import { Injectable, signal, computed } from '@angular/core';

export type ThemeMode = 'light' | 'dark' | 'system';
export type TimeFormat = '12h' | '24h';
export type DateFormat = 'standard' | 'iso';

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

  readonly theme = signal<ThemeMode>('system');
  readonly systemIsDark = signal<boolean>(false);
  readonly reducedMotion = signal<boolean>(false);
  readonly timeFormat = signal<TimeFormat>('12h');
  readonly dateFormat = signal<DateFormat>('standard');
  readonly privacyMode = signal<boolean>(false);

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

        // Detect system reduced motion by default
        this.reducedMotion.set(this.getSystemReducedMotion());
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

  maskPrivateValue(value: string): string {
    if (this.privacyMode()) {
      return '••••••';
    }
    return value;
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
      localStorage.removeItem('aran_admin_density');
    } catch {}

    this.theme.set('system');
    this.reducedMotion.set(this.getSystemReducedMotion());
    this.timeFormat.set('12h');
    this.dateFormat.set('standard');
    this.privacyMode.set(false);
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
