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
    http.expectOne(r => r.url === '/api/admin/role-applications' && r.params.has('status')).flush({ totalCount: 0 });
    http.expectOne(r => r.url === '/api/admin/role-applications' && !r.params.has('status')).flush({ page: 1, pageSize: 100, totalCount: 0, items: [] });
    http.expectOne(r => r.url === '/api/admin/accounts').flush({ page: 1, pageSize: 100, totalCount: 0 });
    await fixture.whenStable();
    expect(fixture.componentInstance.roleChangeRequestsCount()).toBe(0);
    expect(fixture.componentInstance.directoryState()).toBe('error');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Account directory unavailable');
    http.verify();
  });
});
