import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, EMPTY, expand, map, reduce } from 'rxjs';
import { API_BASE } from '../../../core/config/api.config';
import { describeAdminHttpError } from '../../../core/services/admin-http-error';

export interface TransportRate {
  rateLkrPerKm: number | null;
  version: string | null;
  updatedAtUtc: string | null;
}

export interface ChargeService {
  serviceId: string;
  categoryId: string;
  name: string;
  fixedLabourChargeLkr: number | null;
}

const SERVICES_PAGE_SIZE = 100;

/** Positive LKR amount with at most two decimals (matches backend validation). */
export function parseLkr(raw: string, allowZero: boolean): number | null {
  const text = raw.trim();
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(text)) return null;
  const value = Number(text);
  return value > 0 || (allowZero && value === 0) ? value : null;
}

/**
 * Admin-set NearFix charges: the transport rate per km and the fixed labour charge of each service.
 * These are the defaults customers and providers see in the app when a booking is made.
 */
@Component({
  selector: 'app-nearfix-charges-settings',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="bg-white rounded-2xl border border-sky-100/90 shadow-xs p-4 relative z-10 text-sm space-y-3" aria-label="Transport charge" data-testid="transport-settings">
      <div>
        <h2 class="text-base font-bold text-[#0a192f]">Transport charge</h2>
        <p class="text-slate-500 mt-0.5">Amount charged per kilometre of travel. New bookings use this rate.</p>
      </div>
      @if (transportError()) {
        <p role="alert" class="text-rose-700" data-testid="transport-error">{{ transportError() }}</p>
      }
      <div class="flex flex-wrap items-end gap-3">
        <label class="flex flex-col gap-1 text-slate-600 font-semibold">
          LKR per km
          <input type="text" inputmode="decimal" data-testid="transport-input"
            class="w-40 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[#0a192f]"
            [value]="transportInput()" (input)="transportInput.set($any($event.target).value)" />
        </label>
        <button type="button" data-testid="transport-save" (click)="saveTransport()"
          [disabled]="transportBusy() || parseLkr(transportInput(), true) === null"
          class="rounded-lg bg-[#1976d2] px-4 py-2 font-semibold text-white disabled:opacity-50">
          {{ transportBusy() ? 'Saving…' : 'Save rate' }}
        </button>
        <span class="text-slate-500" data-testid="transport-current">
          Current: {{ transport()?.rateLkrPerKm === null || transport()?.rateLkrPerKm === undefined ? 'Not set' : money(transport()!.rateLkrPerKm!) + ' / km' }}
          @if (transport()?.updatedAtUtc) { · updated {{ transport()!.updatedAtUtc | date: 'medium' }} }
        </span>
      </div>
      @if (transportSaved()) {
        <p role="status" class="text-emerald-700" data-testid="transport-saved">Transport rate saved.</p>
      }
    </section>

    <section class="bg-white rounded-2xl border border-sky-100/90 shadow-xs p-4 relative z-10 text-sm space-y-3" aria-label="Service labour charges" data-testid="labour-settings">
      <div>
        <h2 class="text-base font-bold text-[#0a192f]">Service labour charges</h2>
        <p class="text-slate-500 mt-0.5">Fixed labour amount for each service. It is shown as the default price for every provider offering that service.</p>
      </div>
      @if (servicesError()) {
        <p role="alert" class="text-rose-700" data-testid="services-error">{{ servicesError() }}</p>
      } @else if (services() === null) {
        <p role="status" class="text-slate-500">Loading services…</p>
      } @else if (services()!.length === 0) {
        <p class="text-slate-500" data-testid="services-empty">No active services found.</p>
      } @else {
        <div class="overflow-x-auto">
          <table class="w-full text-left">
            <thead>
              <tr class="text-xs uppercase tracking-wider text-slate-500 border-b border-slate-100">
                <th class="py-2 pr-3">Service</th>
                <th class="py-2 pr-3">Category</th>
                <th class="py-2 pr-3 text-right">Current charge</th>
                <th class="py-2 pr-3">New amount (LKR)</th>
                <th class="py-2"></th>
              </tr>
            </thead>
            <tbody>
              @for (s of services()!; track s.serviceId) {
                <tr class="border-b border-slate-50" [attr.data-testid]="'service-row-' + s.serviceId">
                  <td class="py-2 pr-3 font-semibold text-[#0a192f]">{{ s.name }}</td>
                  <td class="py-2 pr-3 text-slate-600">{{ categoryNames()[s.categoryId] ?? '—' }}</td>
                  <td class="py-2 pr-3 text-right">{{ s.fixedLabourChargeLkr === null ? 'Not set' : money(s.fixedLabourChargeLkr) }}</td>
                  <td class="py-2 pr-3">
                    <input type="text" inputmode="decimal" [attr.data-testid]="'labour-input-' + s.serviceId"
                      class="w-36 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[#0a192f]"
                      [value]="labourInputs()[s.serviceId] ?? ''" (input)="setLabourInput(s.serviceId, $any($event.target).value)" />
                  </td>
                  <td class="py-2 text-right whitespace-nowrap">
                    <button type="button" [attr.data-testid]="'labour-save-' + s.serviceId" (click)="saveLabour(s)"
                      [disabled]="busyServiceId() !== null || parseLkr(labourInputs()[s.serviceId] ?? '', false) === null"
                      class="rounded-lg bg-[#1976d2] px-3 py-1.5 font-semibold text-white disabled:opacity-50">
                      {{ busyServiceId() === s.serviceId ? 'Saving…' : 'Save' }}
                    </button>
                  </td>
                </tr>
                @if (labourErrors()[s.serviceId]; as message) {
                  <tr><td colspan="5" role="alert" class="pb-2 text-rose-700" [attr.data-testid]="'labour-error-' + s.serviceId">{{ message }}</td></tr>
                }
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
})
export class ChargesSettingsComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly parseLkr = parseLkr;

  readonly transport = signal<TransportRate | null>(null);
  readonly transportInput = signal('');
  readonly transportBusy = signal(false);
  readonly transportError = signal<string | null>(null);
  readonly transportSaved = signal(false);

  readonly services = signal<ChargeService[] | null>(null);
  readonly servicesError = signal<string | null>(null);
  readonly categoryNames = signal<Record<string, string>>({});
  readonly labourInputs = signal<Record<string, string>>({});
  readonly labourErrors = signal<Record<string, string>>({});
  readonly busyServiceId = signal<string | null>(null);

  ngOnInit(): void {
    this.http.get<TransportRate>(`${API_BASE}/admin/nearfix/settings/transport-charge`).subscribe({
      next: (rate) => this.applyTransport(rate),
      error: (error: unknown) => this.transportError.set(describeAdminHttpError(error, 'load the transport rate')),
    });
    this.http
      .get<{ categoryId: string; name: string }[]>(`${API_BASE}/nearfix/service-categories`, {
        params: new HttpParams().set('includeInactive', true),
      })
      .subscribe({
        next: (rows) => this.categoryNames.set(Object.fromEntries((rows ?? []).map((c) => [c.categoryId, c.name]))),
        error: () => undefined,
      });
    this.loadAllServices().subscribe({
      next: (rows) => {
        this.services.set(rows);
        this.labourInputs.set(
          Object.fromEntries(rows.map((s) => [s.serviceId, s.fixedLabourChargeLkr === null ? '' : String(s.fixedLabourChargeLkr)]))
        );
      },
      error: (error: unknown) => this.servicesError.set(describeAdminHttpError(error, 'load the services')),
    });
  }

  saveTransport(): void {
    const rate = parseLkr(this.transportInput(), true);
    if (rate === null || this.transportBusy()) return;
    this.transportBusy.set(true);
    this.transportError.set(null);
    this.transportSaved.set(false);
    this.http.put<TransportRate>(`${API_BASE}/admin/nearfix/settings/transport-charge`, { rateLkrPerKm: rate }).subscribe({
      next: (saved) => {
        this.transportBusy.set(false);
        this.applyTransport(saved);
        this.transportSaved.set(true);
      },
      error: (error: unknown) => {
        this.transportBusy.set(false);
        this.transportError.set(describeAdminHttpError(error, 'save the transport rate'));
      },
    });
  }

  setLabourInput(serviceId: string, value: string): void {
    this.labourInputs.update((all) => ({ ...all, [serviceId]: value }));
  }

  saveLabour(service: ChargeService): void {
    const amount = parseLkr(this.labourInputs()[service.serviceId] ?? '', false);
    if (amount === null || this.busyServiceId() !== null) return;
    this.busyServiceId.set(service.serviceId);
    this.labourErrors.update((all) => {
      const next = { ...all };
      delete next[service.serviceId];
      return next;
    });
    this.http
      .put<{ amountLkr: number | null }>(`${API_BASE}/admin/nearfix/services/${service.serviceId}/labour-charge`, { amountLkr: amount })
      .subscribe({
        next: (saved) => {
          this.busyServiceId.set(null);
          this.services.update((rows) =>
            (rows ?? []).map((s) => (s.serviceId === service.serviceId ? { ...s, fixedLabourChargeLkr: saved.amountLkr } : s))
          );
        },
        error: (error: unknown) => {
          this.busyServiceId.set(null);
          this.labourErrors.update((all) => ({
            ...all,
            [service.serviceId]: describeAdminHttpError(error, `save the labour charge for ${service.name}`),
          }));
        },
      });
  }

  money(value: number): string {
    return `LKR ${value.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  private applyTransport(rate: TransportRate): void {
    this.transport.set(rate);
    this.transportInput.set(rate.rateLkrPerKm === null ? '' : String(rate.rateLkrPerKm));
  }

  /** Active services, page by page (the backend allows at most 100 per page). */
  private loadAllServices(): Observable<ChargeService[]> {
    const fetch = (page: number) =>
      this.http
        .get<ChargeService[]>(`${API_BASE}/services`, {
          params: new HttpParams().set('page', page).set('pageSize', SERVICES_PAGE_SIZE),
        })
        .pipe(map((rows) => ({ page, rows: rows ?? [] })));
    return fetch(1).pipe(
      expand((result) => (result.rows.length === SERVICES_PAGE_SIZE ? fetch(result.page + 1) : EMPTY)),
      reduce((all, result) => all.concat(result.rows.map((s) => ({ ...s, fixedLabourChargeLkr: s.fixedLabourChargeLkr ?? null }))), [] as ChargeService[])
    );
  }
}
