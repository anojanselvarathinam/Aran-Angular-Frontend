import { computed, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { AdminLoadState, describeAdminHttpError } from '../../core/services/admin-http-error';
import { AdminPage } from './nearfix-admin-api.service';

export const PAGE_SIZE = 25;

/** One paged, server-filtered NearFix admin list with its own load state. */
export class PagedList<T> {
  readonly items = signal<T[]>([]);
  readonly state = signal<AdminLoadState>('loading');
  readonly error = signal<string | null>(null);
  readonly page = signal(1);
  readonly total = signal<number | null>(null);
  readonly status = signal<string>('');
  private generation = 0;

  readonly totalPages = computed(() => Math.max(1, Math.ceil((this.total() ?? 0) / PAGE_SIZE)));
  readonly rangeStart = computed(() => ((this.total() ?? 0) === 0 ? 0 : (this.page() - 1) * PAGE_SIZE + 1));
  readonly rangeEnd = computed(() => (this.page() - 1) * PAGE_SIZE + this.items().length);

  constructor(private readonly fetch: (page: number) => Observable<AdminPage<T>>, private readonly label: string) {}

  load(): void {
    const generation = ++this.generation;
    this.state.set('loading');
    this.error.set(null);
    this.fetch(this.page()).subscribe({
      next: (result) => {
        if (generation !== this.generation) return;
        this.items.set(result.items);
        this.total.set(result.totalCount);
        this.state.set('loaded');
      },
      error: (error: unknown) => {
        if (generation !== this.generation) return;
        this.items.set([]);
        this.total.set(null);
        this.error.set(describeAdminHttpError(error, `load ${this.label}`));
        this.state.set('error');
      },
    });
  }

  goTo(page: number): void {
    if (page < 1 || page > this.totalPages() || page === this.page()) return;
    this.page.set(page);
    this.load();
  }

  filter(status: string): void {
    this.status.set(status);
    this.page.set(1);
    this.load();
  }
}

/**
 * Start of a calendar day in the browser's local timezone (the zone the tables display), as a UTC instant.
 * The backend filters CreatedAtUtc >= fromUtc and < toUtc, so the "to" day passes the next day's start.
 */
export function localDayStartUtc(date: string, addDays: 0 | 1): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day + addDays).toISOString();
}
