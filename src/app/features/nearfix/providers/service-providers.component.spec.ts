import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ServiceProvidersComponent } from './service-providers.component';

describe('Service provider review', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [ServiceProvidersComponent], providers: [provideHttpClient(), provideHttpClientTesting()] }));

  it('renders pending NearFix applications and requires separate identity and role approvals', async () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const fixture = TestBed.createComponent(ServiceProvidersComponent);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.url === '/api/admin/accounts').flush({page: 1, pageSize: 100, totalCount: 1, items: [{userId: 'account-1', accountStatus: 'active'}]});
    http.expectOne('/api/admin/nearfix/dashboard/summary').flush({ totalProviders: 4 });
    http.expectOne(r => r.url === '/api/admin/role-applications' && r.params.get('roleCode') === 'service_provider' && r.params.get('status') === 'Pending').flush({page: 1, pageSize: 100, totalCount: 1, items: [{applicationId: 'application-1', userId: 'account-1', roleCode: 'service_provider', scope: 'nearfix', status: 'Pending', createdAt: '2026-01-01', specialization: 'Plumbing', experienceYears: 3, serviceArea: 'Colombo', professionalDescription: 'Repair work'}]});
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('account-1');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Plumbing');
    fixture.componentInstance.openDetails('account-1');
    http.expectOne('/api/admin/role-applications/application-1/identity').flush({applicationId: 'application-1', status: 'Submitted', frontUploaded: true, backUploaded: true});
    const front = http.expectOne('/api/admin/role-applications/application-1/identity/front');
    const back = http.expectOne('/api/admin/role-applications/application-1/identity/back');
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    front.flush(new Blob(['front'])); back.flush(new Blob(['back']));
    const provider = fixture.componentInstance.selectedProvider()!;
    fixture.componentInstance.approve(provider);
    http.expectOne('/api/admin/role-applications/application-1/identity/approve').flush({applicationId: 'application-1', status: 'Approved', frontUploaded: true, backUploaded: true});
    fixture.componentInstance.approve(provider);
    http.expectOne('/api/admin/role-applications/application-1/approve').flush({applicationId: 'application-1', status: 'Approved'});
    http.expectOne(r => r.url === '/api/admin/accounts').flush({page: 1, pageSize: 100, totalCount: 0, items: []});
    http.expectOne('/api/admin/nearfix/dashboard/summary').flush({totalProviders: 4});
    http.expectOne(r => r.url === '/api/admin/role-applications').flush({page: 1, pageSize: 100, totalCount: 0, items: []});
    expect(fixture.componentInstance.queueCount()).toBe(0);
    expect(revoke).toHaveBeenCalled();
    create.mockRestore(); revoke.mockRestore();
    http.verify();
  });

  it('shows an unavailable state when the application request fails', async () => {
    const fixture = TestBed.createComponent(ServiceProvidersComponent);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.url === '/api/admin/accounts').flush({}, {status: 503, statusText: 'Unavailable'});
    http.expectOne('/api/admin/nearfix/dashboard/summary').flush({}, {status: 503, statusText: 'Unavailable'});
    http.expectOne(r => r.url === '/api/admin/role-applications').flush({}, {status: 503, statusText: 'Unavailable'});
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Provider applications unavailable');
    http.verify();
  });

  it('requires a reason and sends correction to the selected identity', () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const fixture = TestBed.createComponent(ServiceProvidersComponent);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.url === '/api/admin/accounts').flush({page: 1, pageSize: 100, totalCount: 0, items: []});
    http.expectOne('/api/admin/nearfix/dashboard/summary').flush({totalProviders: 0});
    http.expectOne(r => r.url === '/api/admin/role-applications').flush({page: 1, pageSize: 100, totalCount: 1, items: [{applicationId: 'app', userId: 'user', roleCode: 'service_provider', scope: 'nearfix', status: 'Pending', createdAt: '2026-01-01', specialization: null, experienceYears: null, serviceArea: null, professionalDescription: null}]});
    fixture.componentInstance.openDetails('user');
    http.expectOne('/api/admin/role-applications/app/identity').flush({applicationId: 'app', status: 'Approved', frontUploaded: true, backUploaded: true});
    const front = http.expectOne('/api/admin/role-applications/app/identity/front');
    const back = http.expectOne('/api/admin/role-applications/app/identity/back');
    const provider = fixture.componentInstance.selectedProvider()!;
    fixture.componentInstance.review(provider, 'identity/correction');
    http.expectNone('/api/admin/role-applications/app/identity/correction');
    fixture.componentInstance.reviewReason.set('Please update your document');
    fixture.componentInstance.review(provider, 'identity/correction');
    const request = http.expectOne('/api/admin/role-applications/app/identity/correction');
    expect(request.request.body).toEqual({reviewNotes: 'Please update your document'});
    request.flush({applicationId: 'app', status: 'CorrectionRequired', frontUploaded: true, backUploaded: true});
    expect(fixture.componentInstance.identity()?.status).toBe('CorrectionRequired');
    expect(front.cancelled).toBe(true);
    expect(back.cancelled).toBe(true);
    http.verify();
  });
});
