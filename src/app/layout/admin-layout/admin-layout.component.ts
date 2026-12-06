import {
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, NavigationStart, Router, RouterOutlet } from '@angular/router';
import { filter, Subscription } from 'rxjs';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { HeaderComponent } from '../header/header.component';
import { ToastContainerComponent } from '../../shared/components/toast-container.component';
import { ThemeSettingsService } from '../../core/services/theme-settings.service';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, SidebarComponent, HeaderComponent, ToastContainerComponent],
  templateUrl: './admin-layout.component.html',
  styleUrl: './admin-layout.component.css',
})
export class AdminLayoutComponent implements OnInit, OnDestroy {
  readonly isSidebarOpen = signal<boolean>(false);
  private router = inject(Router);
  private themeService = inject(ThemeSettingsService);
  private auth = inject(AuthService);

  @HostListener('document:pointerdown')
  @HostListener('document:keydown')
  @HostListener('window:wheel')
  @HostListener('document:touchstart')
  onUserActivity(): void { this.auth.recordActivity(); }
  private navSub?: Subscription;

  ngOnInit(): void {
    // Automatically close sidebar drawer when a navigation link is selected
    this.navSub = this.router.events
      .pipe(filter((event) => event instanceof NavigationStart || event instanceof NavigationEnd))
      .subscribe(event => {
        if (event instanceof NavigationStart && event.navigationTrigger === 'popstate') this.auth.recordActivity();
        if (event instanceof NavigationEnd && this.isSidebarOpen()) {
          this.closeSidebar();
        }
      });
  }

  ngOnDestroy(): void {
    this.navSub?.unsubscribe();
    this.setScrollLock(false);
  }

  toggleSidebar(): void {
    this.isSidebarOpen.update((open) => !open);
    const openState = this.isSidebarOpen();
    this.setScrollLock(openState);
    if (openState) {
      this.focusDrawer();
    } else {
      this.restoreFocusToHamburger();
    }
  }

  closeSidebar(): void {
    if (this.isSidebarOpen()) {
      this.isSidebarOpen.set(false);
      this.setScrollLock(false);
      this.restoreFocusToHamburger();
    }
  }

  @HostListener('window:keydown.escape')
  onEscape(): void {
    if (this.isSidebarOpen()) {
      this.closeSidebar();
    }
  }

  @HostListener('window:resize')
  onResize(): void {
    // Resizing to desktop (>= 1280px) clears the overlay drawer and any scroll lock
    if (typeof window !== 'undefined' && window.innerWidth >= 1280 && this.isSidebarOpen()) {
      this.isSidebarOpen.set(false);
      this.setScrollLock(false);
    }
  }

  private setScrollLock(lock: boolean): void {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = lock ? 'hidden' : '';
    }
  }

  private focusDrawer(): void {
    if (typeof document !== 'undefined') {
      setTimeout(() => {
        const closeBtn = document.getElementById('admin-sidebar-close-btn');
        if (closeBtn) {
          closeBtn.focus();
        } else {
          const firstLink = document.querySelector('app-sidebar a') as HTMLElement;
          firstLink?.focus();
        }
      }, 50);
    }
  }

  private restoreFocusToHamburger(): void {
    if (typeof document !== 'undefined') {
      setTimeout(() => {
        const hamburgerBtn = document.getElementById('admin-hamburger-btn');
        hamburgerBtn?.focus();
      }, 50);
    }
  }
}

export { AdminLayoutComponent as AdminLayout };
