import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { UsersApprovalsComponent } from './users-approvals.component';

describe('UsersApprovals database data', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [UsersApprovalsComponent], providers: [provideHttpClient(), provideHttpClientTesting()] }));
  it('renders accounts and applications and filters them', async () => {
    const fixture = TestBed.createComponent(UsersApprovalsComponent);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/admin/dashboard/summary').flush({ totalUsers: 2 });
    http.expectOne(r => r.url === '/api/admin/guests').flush({ page: 1, pageSize: 100, totalCount: 0, items: [] });
    http.expectOne(r => r.url === '/api/admin/role-applications' && r.params.has('status')).flush({ totalCount: 1 });
    http.expectOne(r => r.url === '/api/admin/role-applications' && !r.params.has('status')).flush({ page: 1, pageSize: 100, totalCount: 1, items: [{ userId: 'user-1', roleCode: 'service_provider', scope: 'nearfix', status: 'Pending', reason: 'request', createdAt: '2026-01-01', reviewedBy: null, reviewedAt: null, reviewNotes: null }] });
    http.expectOne(r => r.url === '/api/admin/accounts').flush({ page: 1, pageSize: 100, totalCount: 2, items: [{ userId: 'user-1', accountStatus: 'active', roles: [{ roleCode: 'normal_user', scope: 'shared' }] }, { userId: 'user-2', accountStatus: 'active', roles: [] }] });
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('[data-testid="kpi-total-accounts"]')?.textContent?.trim()).toBe('2');
    expect(element.querySelector('[data-testid="kpi-pending-approvals"]')?.textContent?.trim()).toBe('1');
    expect(element.textContent).toContain('service_provider');
    expect(element.textContent).toContain('user-2');
    fixture.componentInstance.searchAccountId.set('user-1');
    await fixture.whenStable();
    expect(fixture.componentInstance.sortedAccounts().length).toBe(1);
    fixture.componentInstance.workflowFilter.set('RescueLink LK');
    expect(fixture.componentInstance.sortedAccounts().length).toBe(0);
    http.verify();
  });
  it('keeps accounts visible when applications fail', async () => {
    const fixture = TestBed.createComponent(UsersApprovalsComponent);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/admin/dashboard/summary').flush({ totalUsers: 1 });
    http.expectOne(r => r.url === '/api/admin/guests').flush({ page: 1, pageSize: 100, totalCount: 0, items: [] });
    http.expectOne(r => r.url === '/api/admin/role-applications' && r.params.has('status')).flush({}, { status: 403, statusText: 'Forbidden' });
    http.expectOne(r => r.url === '/api/admin/role-applications' && !r.params.has('status')).flush({}, { status: 403, statusText: 'Forbidden' });
    http.expectOne(r => r.url === '/api/admin/accounts').flush({ page: 1, pageSize: 100, totalCount: 1, items: [{ userId: 'user-1', accountStatus: 'active', roles: [] }] });
    await fixture.whenStable();
    expect(fixture.componentInstance.pendingApprovalsCount()).toBe('—');
    expect(fixture.componentInstance.allAccounts()[0].reviewStatus).toBe('—');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('user-1');
    http.verify();
  });
  it('reports an invalid directory response as unavailable, while retaining the application total', async () => {
    const fixture = TestBed.createComponent(UsersApprovalsComponent);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/admin/dashboard/summary').flush({ totalUsers: 0 });
    http.expectOne(r => r.url === '/api/admin/guests').flush({ page: 1, pageSize: 100, totalCount: 0, items: [] });
    http.expectOne(r => r.url === '/api/admin/role-applications' && r.params.has('status')).flush({ totalCount: 0 });
    http.expectOne(r => r.url === '/api/admin/role-applications' && !r.params.has('status')).flush({ page: 1, pageSize: 100, totalCount: 0, items: [] });
    http.expectOne(r => r.url === '/api/admin/accounts').flush({ page: 1, pageSize: 100, totalCount: 0 });
    await fixture.whenStable();
    expect(fixture.componentInstance.roleChangeRequestsCount()).toBe(0);
    expect(fixture.componentInstance.directoryState()).toBe('error');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Account directory unavailable');
    http.verify();
  });

  describe('application actions (mocked API)', () => {
    function setup() {
      vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
      const fixture = TestBed.createComponent(UsersApprovalsComponent);
      fixture.detectChanges();
      const http = TestBed.inject(HttpTestingController);
      http.expectOne('/api/admin/dashboard/summary').flush({ totalUsers: 1 });
      http.expectOne(r => r.url === '/api/admin/guests').flush({ page: 1, pageSize: 100, totalCount: 0, items: [] });
      http.expectOne(r => r.url === '/api/admin/role-applications' && r.params.has('status')).flush({ totalCount: 1 });
      http.expectOne(r => r.url === '/api/admin/role-applications' && !r.params.has('status')).flush({ page: 1, pageSize: 100, totalCount: 1, items: [{ applicationId: 'app-1', userId: 'user-1', roleCode: 'volunteer', scope: 'rescuelink', status: 'Pending', reason: 'help', createdAt: '2026-01-01', reviewedBy: null, reviewedAt: null, reviewNotes: null }] });
      http.expectOne(r => r.url === '/api/admin/accounts').flush({ page: 1, pageSize: 100, totalCount: 1, items: [{ userId: 'user-1', accountStatus: 'active', roles: [] }] });
      fixture.detectChanges();
      fixture.componentInstance.openDetails('user-1');
      fixture.detectChanges();
      // Volunteer identity photos load on open; none were submitted.
      http.expectOne('/api/admin/role-applications/app-1/identity').flush({}, { status: 404, statusText: 'Not Found' });
      fixture.detectChanges();
      return { fixture, http, component: fixture.componentInstance, el: fixture.nativeElement as HTMLElement };
    }

    afterEach(() => vi.restoreAllMocks());

    it('shows only real review statuses and labels Under Review as not available', () => {
      const { el, http, component, fixture } = setup();
      component.backToList();
      fixture.detectChanges();
      const options = [...el.querySelectorAll('option')].map(o => o.textContent?.trim());
      expect(options).toContain('Rejected');
      expect(options).toContain('Withdrawn');
      expect(options).not.toContain('Under Review');
      expect(el.querySelector('[data-testid="kpi-under-review"]')?.textContent?.trim()).toBe('Not available');
      http.verify();
    });

    it('shows the server reason and allows retry when approval fails', () => {
      const { component, el, fixture, http } = setup();
      (el.querySelector('[data-testid="approve-application-btn"]') as HTMLButtonElement).click();
      expect(component.actionBusy()).toBe(true);
      component.approveSelected();
      const req = http.expectOne('/api/admin/role-applications/app-1/approve');
      expect(req.request.method).toBe('PATCH');
      req.flush({ detail: 'The applicant is no longer eligible for approval.' }, { status: 409, statusText: 'Conflict' });
      fixture.detectChanges();
      expect(component.actionBusy()).toBe(false);
      expect(el.querySelector('[data-testid="application-action-error"]')?.textContent).toContain('no longer eligible');
      http.verify();
    });

    it('sends a rejection with notes and reloads from the server', () => {
      const { component, http } = setup();
      component.rejectSelected('  Incomplete details  ');
      const req = http.expectOne('/api/admin/role-applications/app-1/reject');
      expect(req.request.body).toEqual({ reviewNotes: 'Incomplete details' });
      req.flush({ applicationId: 'app-1', status: 'Rejected' });
      expect(component.actionBusy()).toBe(false);
      http.expectOne('/api/admin/dashboard/summary').flush({ totalUsers: 1 });
      http.expectOne(r => r.url === '/api/admin/guests').flush({ page: 1, pageSize: 100, totalCount: 0, items: [] });
      http.expectOne(r => r.url === '/api/admin/role-applications' && r.params.has('status')).flush({ totalCount: 0 });
      http.expectOne(r => r.url === '/api/admin/role-applications' && !r.params.has('status')).flush({ page: 1, pageSize: 100, totalCount: 1, items: [{ applicationId: 'app-1', userId: 'user-1', roleCode: 'volunteer', scope: 'rescuelink', status: 'Rejected', reason: 'help', createdAt: '2026-01-01', reviewedBy: 'aaaaaaaa-bbbb-cccc-dddd-eeeeffff0000', reviewedAt: '2026-01-02', reviewNotes: 'Incomplete details' }] });
      http.expectOne(r => r.url === '/api/admin/accounts').flush({ page: 1, pageSize: 100, totalCount: 1, items: [{ userId: 'user-1', accountStatus: 'active', roles: [] }] });
      const account = component.allAccounts()[0];
      expect(account.reviewStatus).toBe('Rejected');
      expect(account.reviewHistory[0].reviewerId).toBe('Admin …ffff0000');
      http.verify();
    });
  });
});
