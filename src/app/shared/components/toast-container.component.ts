import { Component, HostListener, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastMessage, ToastService, ToastType } from '../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (toastService.toasts().length > 0) {
      <section
        aria-label="Toast notifications"
        data-testid="toast-container"
        class="fixed bottom-5 right-5 z-40 flex flex-col gap-3 w-96 max-w-[calc(100vw-2.5rem)] pointer-events-none"
      >
        @for (toast of toastService.toasts(); track toast.id) {
          <div
            [attr.data-testid]="'toast-' + toast.type"
            [attr.role]="toast.type === 'error' ? 'alert' : 'status'"
            [attr.aria-live]="toast.type === 'error' ? 'assertive' : 'polite'"
            aria-atomic="true"
            class="pointer-events-auto flex items-start gap-3 p-4 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] text-[var(--admin-text-primary)] shadow-lg transition-all duration-200"
            [ngClass]="getContainerClasses(toast.type)"
          >
            <!-- Semantic Icon -->
            <div
              class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border"
              [ngClass]="getIconWrapperClasses(toast.type)"
              aria-hidden="true"
            >
              @switch (toast.type) {
                @case ('success') {
                  <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                }
                @case ('error') {
                  <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                }
                @case ('warning') {
                  <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                    />
                  </svg>
                }
                @case ('info') {
                  <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                }
              }
            </div>

            <!-- Content -->
            <div class="flex-1 min-w-0 pt-0.5">
              @if (toast.title) {
                <p class="text-xs font-bold leading-snug text-[#0a192f] dark:text-[#edf0f4]">
                  {{ toast.title }}
                </p>
              }
              <p
                class="text-xs leading-relaxed text-slate-600 dark:text-[#b5c0cd]"
                [class.mt-0.5]="!!toast.title"
              >
                {{ toast.message }}
              </p>
            </div>

            <!-- Close Button -->
            @if (toast.dismissible) {
              <button
                type="button"
                data-testid="toast-close-btn"
                (click)="dismiss(toast)"
                [attr.aria-label]="'Dismiss ' + toast.type + ' notification'"
                class="shrink-0 p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-[#98a6b6] dark:hover:text-[#edf0f4] dark:hover:bg-[#2b3745] transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1976d2] dark:focus-visible:ring-[#88afd6]"
              >
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            }
          </div>
        }
      </section>
    }
  `,
})
export class ToastContainerComponent {
  readonly toastService = inject(ToastService);

  dismiss(toast: ToastMessage): void {
    this.toastService.dismiss(toast.id);
  }

  @HostListener('window:keydown.escape', ['$event'])
  onEscape(event?: Event): void {
    if (event?.defaultPrevented) {
      return;
    }
    if (typeof document !== 'undefined') {
      const hasBlockingOverlay = document.querySelector(
        '[role="dialog"][aria-modal="true"], [role="menu"], [data-testid="sidebar-backdrop"], [aria-expanded="true"][aria-haspopup]',
      );
      if (hasBlockingOverlay) {
        return;
      }
    }
    if (this.toastService.toasts().length > 0) {
      this.toastService.dismissLatest();
    }
  }

  getContainerClasses(type: ToastType): string {
    switch (type) {
      case 'success':
        return 'border-l-4 border-l-emerald-600 dark:border-l-[#96c1a8]';
      case 'error':
        return 'border-l-4 border-l-rose-600 dark:border-l-[#d99a9a]';
      case 'warning':
        return 'border-l-4 border-l-amber-600 dark:border-l-[#d8b77a]';
      case 'info':
        return 'border-l-4 border-l-[#1976d2] dark:border-l-[#88afd6]';
    }
  }

  getIconWrapperClasses(type: ToastType): string {
    switch (type) {
      case 'success':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#96c1a8]/15 dark:text-[#96c1a8] dark:border-[#96c1a8]/30';
      case 'error':
        return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-[#d99a9a]/15 dark:text-[#d99a9a] dark:border-[#d99a9a]/30';
      case 'warning':
        return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-[#d8b77a]/15 dark:text-[#d8b77a] dark:border-[#d8b77a]/30';
      case 'info':
        return 'bg-sky-50 text-[#1976d2] border-sky-200 dark:bg-[#88afd6]/15 dark:text-[#88afd6] dark:border-[#88afd6]/30';
    }
  }
}
