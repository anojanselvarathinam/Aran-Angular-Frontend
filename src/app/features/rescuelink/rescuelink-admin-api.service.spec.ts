import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describeAdminHttpError } from '../../core/services/admin-http-error';
import { enumName, humanizeEnum, RELIEF_STATUSES, RescueLinkAdminApi, statusCount } from './rescuelink-admin-api.service';

describe('RescueLinkAdminApi', () => {
  let api: RescueLinkAdminApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(RescueLinkAdminApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('resolves backend enums sent as numbers, numeric strings or names', () => {
    expect(enumName(RELIEF_STATUSES, 4)).toBe('Fulfilled');
    expect(enumName(RELIEF_STATUSES, '2')).toBe('Approved');
    expect(enumName(RELIEF_STATUSES, 'partiallyfulfilled')).toBe('PartiallyFulfilled');
    expect(enumName(RELIEF_STATUSES, 7)).toBeNull();
    expect(enumName(RELIEF_STATUSES, 1.5)).toBeNull();
    expect(enumName(RELIEF_STATUSES, null)).toBeNull();
    expect(humanizeEnum('PartiallyFulfilled')).toBe('Partially fulfilled');
  });

  it('parses the RescueLink summary and treats missing statuses as zero', () => {
    let result: unknown;
    api.summary().subscribe((summary) => (result = summary));
    http.expectOne('/api/rescuelink/admin/dashboard/summary').flush({
      reliefRequests: 3,
      reliefByStatus: [{ status: 'Submitted', count: 3 }],
      sos: { total: 1, byReviewStatus: [{ status: 'Reviewed', count: 1 }] },
    });
    const summary = result as { reliefByStatus: Array<{ status: string; count: number }> };
    expect(statusCount(summary.reliefByStatus, 'Submitted')).toBe(3);
    expect(statusCount(summary.reliefByStatus, 'Fulfilled')).toBe(0);
  });

  it('rejects a malformed summary instead of reporting zero totals', () => {
    let error: unknown;
    api.summary().subscribe({ error: (e) => (error = e) });
    http.expectOne('/api/rescuelink/admin/dashboard/summary').flush({ reliefRequests: -1, reliefByStatus: [], sos: { total: 0, byReviewStatus: [] } });
    expect(error).toBeInstanceOf(Error);
  });

  it('sends the relief status filter and limit, and a numeric status on update', () => {
    api.reliefRequests('Approved', 200).subscribe();
    const list = http.expectOne((r) => r.url === '/api/rescuelink/admin/relief-requests');
    expect(list.request.params.get('status')).toBe('Approved');
    expect(list.request.params.get('take')).toBe('200');
    list.flush([]);

    api.updateReliefStatus('abc', 'Rejected', null).subscribe();
    const update = http.expectOne('/api/rescuelink/admin/relief-requests/abc/status');
    expect(update.request.method).toBe('PATCH');
    expect(update.request.body).toEqual({ status: 5, note: null });
    update.flush({});
  });

  it('requests SOS pages with the server paging contract', () => {
    let total = -1;
    api.sosPage(3, 25, 'UnderReview').subscribe((page) => (total = page.total));
    const request = http.expectOne((r) => r.url === '/api/admin/sos');
    expect(request.request.params.get('page')).toBe('3');
    expect(request.request.params.get('pageSize')).toBe('25');
    expect(request.request.params.get('status')).toBe('UnderReview');
    request.flush({ page: 3, pageSize: 25, total: 61, items: [] });
    expect(total).toBe(61);
  });

  it('describes authorization, conflict and network failures without server internals', () => {
    const fail = (status: number, error: unknown = null) => new HttpErrorResponse({ status, error });
    expect(describeAdminHttpError(fail(401), 'load data')).toContain('session has expired');
    expect(describeAdminHttpError(fail(403), 'load data')).toContain('not authorized');
    expect(describeAdminHttpError(fail(409, 'Invalid status transition.'), 'update')).toBe('Could not update: Invalid status transition.');
    expect(describeAdminHttpError(fail(0), 'load data')).toContain('could not be reached');
    expect(describeAdminHttpError(fail(500, 'System.Exception at line 4'), 'load data')).toBe('Could not load data (server error 500).');
  });
});
