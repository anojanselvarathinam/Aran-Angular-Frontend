import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ServiceProvidersComponent } from './service-providers.component';
import { ToastService } from '../../../core/services/toast.service';

const PROVIDERS = '/api/admin/nearfix/providers';
const flushVerified = (http: HttpTestingController, items: unknown[] = []) =>
  http.expectOne(r => r.url === PROVIDERS && r.params.get('type') === 'Verified').flush({page: 1, pageSize: 100, totalCount: items.length, items});

describe('Service provider review', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [ServiceProvidersComponent], providers: [provideHttpClient(), provideHttpClientTesting()] }));

  it('renders pending NearFix applications and approves identity then role in one click', async () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const fixture = TestBed.createComponent(ServiceProvidersComponent);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.url === '/api/admin/accounts').flush({page: 1, pageSize: 100, totalCount: 1, items: [{userId: 'account-1', accountStatus: 'active'}]});
    http.expectOne('/api/admin/nearfix/dashboard/summary').flush({ totalProviders: 4 });
    flushVerified(http);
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
    http.expectOne('/api/admin/role-applications/application-1/approve').flush({applicationId: 'application-1', status: 'Approved'});
    http.expectOne(r => r.url === '/api/admin/accounts').flush({page: 1, pageSize: 100, totalCount: 0, items: []});
    http.expectOne('/api/admin/nearfix/dashboard/summary').flush({totalProviders: 4});
    flushVerified(http);
    http.expectOne(r => r.url === '/api/admin/role-applications').flush({page: 1, pageSize: 100, totalCount: 0, items: []});
    expect(fixture.componentInstance.queueCount()).toBe(0);
    expect(revoke).toHaveBeenCalled();
    create.mockRestore(); revoke.mockRestore();
    http.verify();
  });

  it('shows the applicant registered details, split submitted date/time and plain detail cards', async () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const fixture = TestBed.createComponent(ServiceProvidersComponent);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.url === '/api/admin/accounts').flush({page: 1, pageSize: 100, totalCount: 0, items: []});
    http.expectOne('/api/admin/nearfix/dashboard/summary').flush({ totalProviders: 1 });
    flushVerified(http);
    http.expectOne(r => r.url === '/api/admin/role-applications').flush({page: 1, pageSize: 100, totalCount: 1, items: [{applicationId: 'application-1', userId: 'account-1', roleCode: 'service_provider', scope: 'nearfix', status: 'Pending', createdAt: '2026-12-11T14:29:43.625396Z', specialization: 'Electrical', experienceYears: 2, serviceArea: 'Jaffna', professionalDescription: 'Wiring', applicantName: 'Registered Provider', applicantMobile: '+94771234567', applicantEmail: 'provider@example.test'}]});
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const provider = component.providers()[0];
    expect(provider.name).toBe('Registered Provider');
    const listText = (fixture.nativeElement as HTMLElement).textContent!;
    expect(listText).toContain('Registered Provider');
    expect(listText).toContain('+94771234567');
    expect(component.submittedDate(provider)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(component.submittedTime(provider)).toMatch(/^\d{2}:\d{2} (AM|PM)$/);
    expect(component.submittedDate({...provider, submittedOn: '—'})).toBe('—');
    expect(component.submittedTime({...provider, submittedOn: '—'})).toBe('');
    component.openDetails('account-1');
    http.expectOne('/api/admin/role-applications/application-1/identity').flush({applicationId: 'application-1', status: 'Submitted', frontUploaded: false, backUploaded: false});
    fixture.detectChanges();
    const detail = fixture.nativeElement as HTMLElement;
    expect(detail.querySelector('#evidence-review-heading')!.textContent).toContain('Registered Provider');
    expect(detail.textContent).toContain('provider@example.test');
    expect((detail.textContent!.match(/Doc Preview/g) ?? []).length).toBe(2);
    http.verify();
  });

  const openPendingWithoutNic = async (createdAt: string, identity: (r: ReturnType<HttpTestingController['expectOne']>) => void) => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const fixture = TestBed.createComponent(ServiceProvidersComponent);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.url === '/api/admin/accounts').flush({page: 1, pageSize: 100, totalCount: 0, items: []});
    http.expectOne('/api/admin/nearfix/dashboard/summary').flush({ totalProviders: 1 });
    flushVerified(http);
    http.expectOne(r => r.url === '/api/admin/role-applications').flush({page: 1, pageSize: 100, totalCount: 1, items: [{applicationId: 'application-1', userId: 'account-1', roleCode: 'service_provider', scope: 'nearfix', status: 'Pending', createdAt, specialization: 'Electrical', experienceYears: 2, serviceArea: 'Jaffna', professionalDescription: 'Wiring', applicantName: 'No Nic'}]});
    await fixture.whenStable();
    fixture.componentInstance.openDetails('account-1');
    identity(http.expectOne('/api/admin/role-applications/application-1/identity'));
    return {fixture, http};
  };

  it.each([
    ['no identity case', (r: ReturnType<HttpTestingController['expectOne']>) => r.flush({}, {status: 404, statusText: 'Not Found'})],
    ['a failed identity lookup', (r: ReturnType<HttpTestingController['expectOne']>) => r.flush({}, {status: 500, statusText: 'Error'})],
    ['an unsubmitted draft', (r: ReturnType<HttpTestingController['expectOne']>) => r.flush({applicationId: 'application-1', status: 'Draft', frontUploaded: true, backUploaded: false})],
  ])('never auto-rejects and approves the role directly when the applicant has %s', async (_label, identity) => {
    const {fixture, http} = await openPendingWithoutNic(new Date(Date.now() - 31 * 60_000).toISOString(), identity);
    http.expectNone('/api/admin/role-applications/application-1/reject');
    fixture.componentInstance.approve(fixture.componentInstance.selectedProvider()!);
    http.expectNone('/api/admin/role-applications/application-1/identity/approve');
    http.expectOne('/api/admin/role-applications/application-1/approve').flush({applicationId: 'application-1', status: 'Approved'});
    http.expectOne(r => r.url === '/api/admin/accounts').flush({page: 1, pageSize: 100, totalCount: 0, items: []});
    http.expectOne('/api/admin/nearfix/dashboard/summary').flush({ totalProviders: 1 });
    flushVerified(http);
    http.expectOne(r => r.url === '/api/admin/role-applications').flush({page: 1, pageSize: 100, totalCount: 0, items: []});
    expect(fixture.componentInstance.isDetailView()).toBe(false);
    expect(TestBed.inject(ToastService).toasts().some(t => t.message.includes('No Nic'))).toBe(true);
    http.verify();
  });

  it('shows an unavailable state when the application request fails', async () => {
    const fixture = TestBed.createComponent(ServiceProvidersComponent);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.url === '/api/admin/accounts').flush({}, {status: 503, statusText: 'Unavailable'});
    http.expectOne('/api/admin/nearfix/dashboard/summary').flush({}, {status: 503, statusText: 'Unavailable'});
    flushVerified(http);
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
    flushVerified(http);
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

describe('Service providers: verified records and action errors', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [ServiceProvidersComponent], providers: [provideHttpClient(), provideHttpClientTesting()] }));

  function setup(applications: unknown[], verified: unknown[]) {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const fixture = TestBed.createComponent(ServiceProvidersComponent);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.url === '/api/admin/accounts').flush({page: 1, pageSize: 100, totalCount: 1, items: [{userId: 'verified-user', accountStatus: 'active'}]});
    http.expectOne('/api/admin/nearfix/dashboard/summary').flush({totalProviders: 2, verifiedProviders: 1});
    flushVerified(http, verified);
    if (verified.length) http.expectOne(r => r.url === '/api/admin/role-applications' && r.params.get('status') === 'Approved').flush({page: 1, pageSize: 100, totalCount: 1, items: [
      {applicationId: 'approved-app', userId: 'verified-user', roleCode: 'service_provider', scope: 'nearfix', status: 'Approved', createdAt: '2026-01-02', specialization: 'Plumbing', experienceYears: 4, serviceArea: 'Galle', professionalDescription: 'Pipes', applicantMobile: '+94770000000', applicantEmail: 'verified@example.test'}]});
    http.expectOne(r => r.url === '/api/admin/role-applications' && r.params.get('status') === 'Pending').flush({page: 1, pageSize: 100, totalCount: applications.length, items: applications});
    fixture.detectChanges();
    return { fixture, http, component: fixture.componentInstance, el: fixture.nativeElement as HTMLElement };
  }
  const application = (extra: Record<string, unknown> = {}) => ({applicationId: 'app', userId: 'user', roleCode: 'service_provider', scope: 'nearfix', status: 'Pending', createdAt: '2026-01-01', specialization: 'Electrical', experienceYears: null, serviceArea: 'Kandy', professionalDescription: 'Wiring', ...extra});
  const verifiedRow = {providerId: 'p1', userId: 'verified-user', displayName: 'Verified Provider', accountStatus: 'active', isActive: true, verificationStatus: 'Verified', isAvailable: true, bookings: 0, jobs: 0, complaints: 0, publishedRatings: 0, realOutstandingCommissionLkr: 0};

  afterEach(() => vi.restoreAllMocks());

  it('lists verified providers from the server in the Verified tab, read-only', () => {
    const { component, el, http } = setup([], [verifiedRow]);
    expect(el.textContent).toContain('Verified Providers (1)');
    expect(el.querySelector('[data-testid="kpi-reverification"]')?.textContent?.trim()).toBe('Not available');
    component.selectTab('verified');
    expect(component.sortedProviders().map(p => p.name)).toEqual(['Verified Provider']);
    const filled = component.verifiedProviders()[0];
    expect([filled.phone, filled.email, filled.category, filled.declaredArea]).toEqual(['+94770000000', 'verified@example.test', 'Plumbing', 'Galle']);
    component.openDetails('verified-user');
    http.expectNone(r => r.url.includes('/identity'));
    expect(component.identityMessage()).toContain('no pending application');
    component.reviewReason.set('Some reason');
    component.review(component.selectedProvider()!, 'reject');
    http.expectNone(r => r.url.includes('/reject'));
    component.block(component.selectedProvider()!);
    const block = http.expectOne('/api/admin/nearfix/providers/verified-user/block');
    expect(block.request.method).toBe('PATCH');
    expect(block.request.body).toEqual({reason: 'Some reason'});
    block.flush({userId: 'verified-user', status: 'Blocked'});
    http.expectOne(r => r.url === '/api/admin/accounts').flush({page: 1, pageSize: 100, totalCount: 0, items: []});
    http.expectOne('/api/admin/nearfix/dashboard/summary').flush({totalProviders: 0});
    flushVerified(http);
    http.expectOne(r => r.url === '/api/admin/role-applications').flush({page: 1, pageSize: 100, totalCount: 0, items: []});
    expect(component.isDetailView()).toBe(false);
    http.verify();
  });

  it('derives category options and evidence status from real application data', () => {
    const { component, el, http } = setup([application()], []);
    expect(component.categoryOptions()).toEqual(['Electrical']);
    expect(el.textContent).not.toContain('Vehicle Repair');
    const checks = component.providers()[0].evidenceChecks;
    expect(checks.find(c => c.id === 'service-cert')!.status).toBe('Action Needed');
    expect(checks.find(c => c.id === 'work-sample')!.status).toBe('Complete');
    http.verify();
  });

  it('shows the server reason and re-enables controls when an action fails', () => {
    const { component, http } = setup([application()], []);
    component.openDetails('user');
    http.expectOne('/api/admin/role-applications/app/identity').flush({applicationId: 'app', status: 'Submitted', frontUploaded: false, backUploaded: false});
    component.reviewReason.set('Missing details');
    component.review(component.selectedProvider()!, 'reject');
    expect(component.busy()).toBe(true);
    http.expectOne('/api/admin/role-applications/app/reject').flush({detail: 'Only pending applications can be reviewed.'}, {status: 409, statusText: 'Conflict'});
    expect(component.busy()).toBe(false);
    expect(component.identityMessage()).toContain('Only pending applications can be reviewed.');
    http.verify();
  });
});
