import { Injectable, OnDestroy, signal } from '@angular/core';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastOptions {
  type: ToastType;
  message: string;
  title?: string;
  durationMs?: number;
  dismissible?: boolean;
}

export interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
  title?: string;
  durationMs: number;
  dismissible: boolean;
}

const DEFAULT_DURATIONS_MS: Record<ToastType, number> = {
  success: 4000,
  info: 4000,
  warning: 6000,
  error: 8000,
};

const MAX_VISIBLE_TOASTS = 5;

@Injectable({
  providedIn: 'root',
})
export class ToastService implements OnDestroy {
  private readonly _toasts = signal<ToastMessage[]>([]);
  readonly toasts = this._toasts.asReadonly();

  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private nextId = 0;

  show(options: ToastOptions): string {
    const id = `toast-${++this.nextId}`;
    const durationMs =
      options.durationMs !== undefined ? options.durationMs : DEFAULT_DURATIONS_MS[options.type];
    const dismissible = options.dismissible ?? true;

    const toast: ToastMessage = {
      id,
      type: options.type,
      message: options.message,
      title: options.title,
      durationMs,
      dismissible,
    };

    this._toasts.update((current) => {
      const updated = [...current, toast];
      if (updated.length > MAX_VISIBLE_TOASTS) {
        const evicted = updated.slice(0, updated.length - MAX_VISIBLE_TOASTS);
        for (const old of evicted) {
          this.clearTimer(old.id);
        }
        return updated.slice(-MAX_VISIBLE_TOASTS);
      }
      return updated;
    });

    if (durationMs > 0) {
      const timer = setTimeout(() => {
        this.dismiss(id);
      }, durationMs);
      this.timers.set(id, timer);
    }

    return id;
  }

  success(message: string, title?: string, durationMs?: number): string {
    return this.show({ type: 'success', message, title, durationMs });
  }

  error(message: string, title?: string, durationMs?: number): string {
    return this.show({ type: 'error', message, title, durationMs });
  }

  warning(message: string, title?: string, durationMs?: number): string {
    return this.show({ type: 'warning', message, title, durationMs });
  }

  info(message: string, title?: string, durationMs?: number): string {
    return this.show({ type: 'info', message, title, durationMs });
  }

  dismiss(id: string): void {
    this.clearTimer(id);
    this._toasts.update((current) => current.filter((t) => t.id !== id));
  }

  dismissLatest(): void {
    const list = this._toasts();
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].dismissible) {
        this.dismiss(list[i].id);
        return;
      }
    }
  }

  clear(): void {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
    this._toasts.set([]);
  }

  ngOnDestroy(): void {
    this.clear();
  }

  private clearTimer(id: string): void {
    const timer = this.timers.get(id);
    if (timer !== undefined) {
      clearTimeout(timer);
      this.timers.delete(id);
    }
  }
}
