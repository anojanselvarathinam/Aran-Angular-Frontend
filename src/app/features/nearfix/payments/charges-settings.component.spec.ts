import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ChargesSettingsComponent, parseLkr } from './charges-settings.component';

const TRANSPORT = '/api/admin/nearfix/settings/transport-charge';

describe('ChargesSettingsComponent (admin-set NearFix charges)', () => {
  let fixture: ComponentFixture<ChargesSettingsComponent>;
  let http: HttpTestingController;
  const byTestId = (id: string): HTMLElement | null => fixture.nativeElement.querySelector(`[data-testid="${id}"]`);
  const type = (id: string, value: string): void => {
    const input = byTestId(id) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChargesSettingsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ChargesSettingsComponent);
    fixture.detectChanges();
    http.expectOne(TRANSPORT).flush({ rateLkrPerKm: 50, version: 'v1', updatedAtUtc: '2026-12-01T00:00:00Z' });
    http.expectOne((r) => r.url === '/api/nearfix/service-categories').flush([{ categoryId: 'c1', name: 'Home repair' }]);
    http.expectOne((r) => r.url === '/api/services' && r.params.get('page') === '1').flush([
      { serviceId: 's1', categoryId: 'c1', name: 'Room painting', fixedLabourChargeLkr: 8000 },
      { serviceId: 's2', categoryId: 'c1', name: 'Pipe repair', fixedLabourChargeLkr: null },
    ]);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('shows the current transport rate and saves a new one', () => {
    expect(byTestId('transport-current')?.textContent).toContain('LKR 50.00 / km');
    type('transport-input', '65.5');
    (byTestId('transport-save') as HTMLButtonElement).click();
    const req = http.expectOne(TRANSPORT);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ rateLkrPerKm: 65.5 });
    req.flush({ rateLkrPerKm: 65.5, version: 'v2', updatedAtUtc: '2026-12-12T00:00:00Z' });
    fixture.detectChanges();
    expect(byTestId('transport-current')?.textContent).toContain('LKR 65.50 / km');
    expect(byTestId('transport-saved')).not.toBeNull();
  });

  it('lists services with their category and saves a labour charge', () => {
    const row = byTestId('service-row-s2')!.textContent!;
    expect(row).toContain('Pipe repair');
    expect(row).toContain('Home repair');
    expect(row).toContain('Not set');
    expect((byTestId('labour-save-s2') as HTMLButtonElement).disabled).toBe(true);

    type('labour-input-s2', '3500');
    (byTestId('labour-save-s2') as HTMLButtonElement).click();
    const req = http.expectOne('/api/admin/nearfix/services/s2/labour-charge');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ amountLkr: 3500 });
    req.flush({ serviceId: 's2', amountLkr: 3500, versionId: 'x', effectiveAtUtc: '2026-12-12T00:00:00Z' });
    fixture.detectChanges();
    expect(byTestId('service-row-s2')!.textContent).toContain('LKR 3,500.00');
  });

  it('shows a server refusal next to the service', () => {
    type('labour-input-s1', '9000');
    (byTestId('labour-save-s1') as HTMLButtonElement).click();
    http.expectOne('/api/admin/nearfix/services/s1/labour-charge').flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(byTestId('labour-error-s1')?.textContent).toContain('not authorized');
  });

  it('accepts only positive amounts with up to two decimals', () => {
    expect(parseLkr('100', false)).toBe(100);
    expect(parseLkr('12.34', false)).toBe(12.34);
    expect(parseLkr('0', false)).toBeNull();
    expect(parseLkr('0', true)).toBe(0);
    expect(parseLkr('1.234', false)).toBeNull();
    expect(parseLkr('-5', false)).toBeNull();
    expect(parseLkr('abc', false)).toBeNull();
  });
});
