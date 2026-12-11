import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { RESCUELINK_DEMO_MODE } from '../rescuelink-admin-api.service';
import { VolunteersComponent } from './volunteers.component';

const ROLE_APPS_URL = '/api/admin/role-applications';
const ACCOUNTS_URL = '/api/admin/accounts';

function volunteerApp(
  applicationId: string,
  userId: string,
  status: 'Pending' | 'Approved' | 'Rejected' | 'Withdrawn',
  extra: Record<string, unknown> = {}
) {
  return {
    applicationId,
    userId,
    roleCode: 'volunteer',
    scope: 'rescuelink',
    status,
    createdAt: '2026-12-10T06:29:00Z',
    reason: 'Flood response volunteer',
    ...extra,
  };
}

describe('VolunteersComponent (live API)', () => {
  let fixture: ComponentFixture<VolunteersComponent>;
  let component: VolunteersComponent;
  let http: HttpTestingController;
  const byTestId = (id: string): HTMLElement | null => fixture.nativeElement.querySelector(`[data-testid="${id}"]`);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VolunteersComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(VolunteersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function flushInitialLoad(apps: unknown[] = []) {
    http
      .expectOne((r) => r.url === ACCOUNTS_URL)
      .flush({ items: [{ userId: 'u-1', accountStatus: 'active' }], page: 1, pageSize: 100, totalCount: 1 });
    http
      .expectOne((r) => r.url === ROLE_APPS_URL && r.params.get('roleCode') === 'volunteer')
      .flush({ items: apps, page: 1, pageSize: 100, totalCount: apps.length });
    fixture.detectChanges();
  }

  it('defaults to Volunteer Approval tab and Approval Queue filter, and tracks Withdrawn separately', () => {
    expect(component.activeTab()).toBe('approval');
    expect(component.approvalTabFilter()).toBe('queue');
    flushInitialLoad([
      volunteerApp('app-1', 'u-1', 'Pending'),
      volunteerApp('app-2', 'u-2', 'Approved'),
      volunteerApp('app-3', 'u-3', 'Rejected'),
      volunteerApp('app-4', 'u-4', 'Withdrawn'),
    ]);

    expect(fixture.nativeElement.textContent).toContain('Total Applications');
    expect(byTestId('kpi-total-volunteers')?.textContent?.trim()).toBe('4');
    expect(byTestId('kpi-pending-volunteers')?.textContent?.trim()).toBe('1');
    expect(byTestId('kpi-approved-volunteers')?.textContent?.trim()).toBe('1');
    expect(byTestId('kpi-rejected-volunteers')?.textContent?.trim()).toBe('1');
    expect(byTestId('filter-tab-withdrawn')?.textContent).toContain('Withdrawn (1)');
    expect(component.filteredVolunteers().map((v) => v.applicationId)).toEqual(['app-1']);

    component.selectApprovalTab('approved');
    fixture.detectChanges();
    expect(component.filteredVolunteers().map((v) => v.applicationId)).toEqual(['app-2']);

    component.selectApprovalTab('rejected');
    fixture.detectChanges();
    expect(component.filteredVolunteers().map((v) => v.applicationId)).toEqual(['app-3']);

    component.selectApprovalTab('withdrawn');
    fixture.detectChanges();
    expect(component.filteredVolunteers().map((v) => v.applicationId)).toEqual(['app-4']);

    component.selectApprovalTab('all');
    fixture.detectChanges();
    expect(component.filteredVolunteers().length).toBe(4);
  });

  it('formats timestamps in Asia/Colombo timezone while preserving raw ISO timestamps', () => {
    flushInitialLoad([volunteerApp('app-1', 'u-1', 'Pending', { createdAt: '2026-12-10T06:29:00Z' })]);

    expect(component.allVolunteers()[0].submittedOn).toBe('2026-12-10T06:29:00Z');
    const submittedCell = byTestId('volunteer-submitted-date')?.textContent?.trim();
    expect(submittedCell).toBe('10 Dec 2026, 11:59 AM');
  });

  it('prevents Withdrawn and Approved applications from being processed as pending', () => {
    flushInitialLoad([
      volunteerApp('app-2', 'u-2', 'Approved'),
      volunteerApp('app-4', 'u-4', 'Withdrawn'),
    ]);

    component.selectApprovalTab('withdrawn');
    fixture.detectChanges();
    component.openVolunteerDetails('app-4');
    fixture.detectChanges();
    http.expectOne('/api/admin/role-applications/app-4/identity').flush({}, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    expect(byTestId('approve-volunteer-btn')).toBeNull();
    expect(byTestId('reject-volunteer-btn')).toBeNull();
    component.reviewReason.set('Attempt');
    component.requestConfirmAction('approve', component.selectedVolunteer());
    expect(component.confirmAction()).toBeNull();
    component.approveVolunteer(component.selectedVolunteer()!);
    component.rejectVolunteer(component.selectedVolunteer()!);
    http.expectNone('/api/admin/role-applications/app-4/approve');
    http.expectNone('/api/admin/role-applications/app-4/reject');

    component.selectApprovalTab('approved');
    fixture.detectChanges();
    component.openVolunteerDetails('app-2');
    fixture.detectChanges();
    http.expectOne('/api/admin/role-applications/app-2/identity').flush({}, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(byTestId('approve-volunteer-btn')).toBeNull();
    expect(byTestId('reject-volunteer-btn')).toBeNull();
  });

  it('masks volunteer names when privacy mode is enabled', () => {
    flushInitialLoad([volunteerApp('app-1', 'u-1', 'Pending', { fullName: 'Kasun Perera' })]);
    expect(fixture.nativeElement.textContent).toContain('Kasun Perera');

    component.themeService.setPrivacyMode(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Kasun Perera');
    expect(fixture.nativeElement.textContent).toContain('••••••');
  });

  it('shows unavailable KPIs as em-dash and no fabricated records when role-applications API fails', () => {
    http.expectOne((r) => r.url === ACCOUNTS_URL).flush({}, { status: 403, statusText: 'Forbidden' });
    http
      .expectOne((r) => r.url === ROLE_APPS_URL && r.params.get('roleCode') === 'volunteer')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(byTestId('volunteers-load-error')?.textContent).toContain('not authorized');
    expect(byTestId('kpi-total-volunteers')?.textContent?.trim()).toBe('—');
    expect(byTestId('kpi-pending-volunteers')?.textContent?.trim()).toBe('—');
    expect(component.allVolunteers()).toEqual([]);
    expect(fixture.nativeElement.textContent).not.toContain('USR-VOL-101');
  });

  it('requires confirmation and displays success only after confirmed backend approval', () => {
    flushInitialLoad([volunteerApp('app-1', 'u-1', 'Pending')]);

    component.openVolunteerDetails('app-1');
    fixture.detectChanges();

    http.expectOne('/api/admin/role-applications/app-1/identity').flush({}, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    // First click opens inline confirmation without sending PATCH yet
    (byTestId('approve-volunteer-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(byTestId('confirm-action-panel')).not.toBeNull();
    expect(byTestId('operation-success')).toBeNull();

    // Confirming triggers PATCH /approve
    (byTestId('confirm-action-btn') as HTMLButtonElement).click();
    const approveReq = http.expectOne('/api/admin/role-applications/app-1/approve');
    expect(approveReq.request.method).toBe('PATCH');
    approveReq.flush(volunteerApp('app-1', 'u-1', 'Approved'));

    // Reloads volunteer applications after confirmed approval
    flushInitialLoad([volunteerApp('app-1', 'u-1', 'Approved')]);

    expect(byTestId('operation-success')?.textContent).toContain('approved');
  });

  it('requires a rejection reason before allowing rejection', () => {
    flushInitialLoad([volunteerApp('app-1', 'u-1', 'Pending')]);
    component.openVolunteerDetails('app-1');
    fixture.detectChanges();
    http.expectOne('/api/admin/role-applications/app-1/identity').flush({}, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    const rejectBtn = byTestId('reject-volunteer-btn') as HTMLButtonElement;
    expect(rejectBtn.disabled).toBe(true);

    component.reviewReason.set('Missing required verification details');
    fixture.detectChanges();
    expect(rejectBtn.disabled).toBe(false);

    rejectBtn.click();
    fixture.detectChanges();
    (byTestId('confirm-action-btn') as HTMLButtonElement).click();

    const rejectReq = http.expectOne('/api/admin/role-applications/app-1/reject');
    expect(rejectReq.request.method).toBe('PATCH');
    expect(rejectReq.request.body).toEqual({ reviewNotes: 'Missing required verification details' });
    rejectReq.flush(volunteerApp('app-1', 'u-1', 'Rejected'));

    flushInitialLoad([volunteerApp('app-1', 'u-1', 'Rejected')]);
    expect(byTestId('operation-success')?.textContent).toContain('rejected');
  });

  it('switches to Volunteer Assignments tab, marks assignments unavailable, and disables filters in live mode', () => {
    flushInitialLoad([]);

    (byTestId('tab-volunteer-assignments') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(component.activeTab()).toBe('assignments');
    expect(byTestId('volunteer-data-unavailable')).not.toBeNull();
    expect(byTestId('kpi-total-assignments')?.textContent?.trim()).toBe('—');
    expect(byTestId('kpi-in-progress-assignments')?.textContent?.trim()).toBe('—');
    expect(byTestId('kpi-pending-confirmation-assignments')?.textContent?.trim()).toBe('—');
    expect(byTestId('kpi-confirmed-assignments')?.textContent?.trim()).toBe('—');
    expect((byTestId('assignment-search-input') as HTMLInputElement).disabled).toBe(true);
    expect((byTestId('assignment-stage-filter') as HTMLSelectElement).disabled).toBe(true);
    expect(fixture.nativeElement.textContent).not.toContain('ASG-3078');
  });
});

describe('VolunteersComponent (demo mode)', () => {
  let fixture: ComponentFixture<VolunteersComponent>;
  let component: VolunteersComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VolunteersComponent],
      providers: [{ provide: RESCUELINK_DEMO_MODE, useValue: true }],
    }).compileComponents();
    fixture = TestBed.createComponent(VolunteersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('disables approval and rejection actions in demo mode so no fake approvals can run', () => {
    component.openVolunteerDetails('APP-VOL-101');
    fixture.detectChanges();

    const approveBtn = fixture.nativeElement.querySelector('[data-testid="approve-volunteer-btn"]') as HTMLButtonElement;
    const rejectBtn = fixture.nativeElement.querySelector('[data-testid="reject-volunteer-btn"]') as HTMLButtonElement;
    expect(approveBtn.disabled).toBe(true);
    expect(rejectBtn.disabled).toBe(true);
  });

  it('displays Volunteer Assignments demo data and preserves 5-stage stepper', () => {
    component.setTab('assignments');
    fixture.detectChanges();

    expect(component.totalAssignmentsCount()).toBe(4);
    expect(component.confirmedAssignmentsCount()).toBe(1);
    component.openAssignmentDetails('ASG-3078');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="stage-stepper"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="receiver-confirmation-pending-notice"]')).not.toBeNull();
  });
});
