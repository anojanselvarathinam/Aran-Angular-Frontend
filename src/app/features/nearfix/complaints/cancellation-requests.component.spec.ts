import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CancellationRequestsComponent } from './cancellation-requests.component';

describe('CancellationRequestsComponent', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CancellationRequestsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const item = {
    request: {
      requestId: 'req-1', bookingId: 'b-1', requesterRole: 'Customer', reason: 'Plans changed',
      status: 'Pending', adminNote: null, createdAtUtc: '2026-12-10T10:00:00Z', decidedAtUtc: null,
    },
    bookingType: 'Advance', bookingStatus: 'Accepted', jobStatus: 'Pending',
    preferredAtUtc: '2026-12-11T05:00:00Z', cancellationDeadlineAtUtc: '2026-12-10T09:00:00Z',
    arrivalVerified: false, customerName: 'Customer', providerName: 'Provider', serviceName: 'Plumbing',
  };

  it('loads pending requests and approves one with a note', () => {
    const fixture = TestBed.createComponent(CancellationRequestsComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url.endsWith('/admin/nearfix/cancellation-requests')
      && r.params.get('status') === 'Pending').flush({ items: [item], page: 1, pageSize: 50, totalCount: 1 });
    fixture.detectChanges();
    const component = fixture.componentInstance;
    expect(component.pendingCount()).toBe(1);
    expect(component.noteValid('req-1')).toBe(false);

    component.notes.set({ 'req-1': 'Reason accepted' });
    component.decide(component.items()[0], true);
    const decision = http.expectOne((r) => r.url.endsWith('/cancellation-requests/req-1/approve'));
    expect(decision.request.method).toBe('PATCH');
    expect(decision.request.body).toEqual({ note: 'Reason accepted' });
    decision.flush({ ...item.request, status: 'Approved' });
    http.expectOne((r) => r.url.endsWith('/admin/nearfix/cancellation-requests'))
      .flush({ items: [], page: 1, pageSize: 50, totalCount: 0 });
    expect(component.items().length).toBe(0);
  });
});
