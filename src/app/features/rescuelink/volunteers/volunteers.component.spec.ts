import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { VolunteersComponent } from './volunteers.component';

const VOLUNTEERS_URL = '/api/rescuelink/admin/volunteers';
const TASKS_URL = '/api/rescuelink/admin/volunteer-tasks';

function volunteerRow(
  applicationId: string,
  userId: string,
  applicationStatus: 'Pending' | 'Approved' | 'Rejected' | 'Withdrawn',
  extra: Record<string, unknown> = {}
) {
  return {
    applicationId,
    userId,
    displayName: 'Kavya Example',
    accountStatus: 'active',
    applicationStatus,
    isLatestApplication: true,
    hasVolunteerRole: applicationStatus === 'Approved',
    submittedAtUtc: '2026-12-10T06:29:00Z',
    reviewedAtUtc: applicationStatus === 'Pending' || applicationStatus === 'Withdrawn' ? null : '2026-12-10T07:00:00Z',
    applicantDeclared: { district: 'Jaffna', availability: 'Weekends' },
    isOnline: true,
    lastSeenAtUtc: '2026-12-10T03:55:00Z',
    activeTaskId: null,
    completedTaskCount: 4,
    ...extra,
  };
}

function taskRow(
  taskId: string,
  taskCode: string,
  stage: string,
  extra: Record<string, unknown> = {}
) {
  return {
    taskId,
    taskCode,
    stage,
    isOpen: stage === 'Open',
    donationId: 'don-1',
    reliefRequestId: 'rel-1',
    pickupArea: 'Nallur',
    dropoffArea: 'Jaffna',
    volunteerUserId: stage === 'Open' ? null : 'u-1',
    volunteerDisplayName: stage === 'Open' ? null : 'Kavya Example',
    createdAtUtc: '2026-12-10T03:00:00Z',
    acceptedAtUtc: stage === 'Open' ? null : '2026-12-10T04:00:00Z',
    collectByUtc: stage === 'Accepted' ? '2026-12-10T06:00:00Z' : null,
    collectionOverdue: false,
    pickedUpAtUtc: null,
    deliveredAtUtc: null,
    itemCount: 2,
    isPartialDelivery: false,
    receiverConfirmation: 'NotConfirmed',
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

  function flushVolunteersLoad(
    listingItems: unknown[],
    totals: {
      filteredTotal?: number;
      all?: number;
      distinct?: number;
      pending?: number;
      approved?: number;
      rejected?: number;
      withdrawn?: number;
    } = {},
    expectedStatus: string | null = 'Pending'
  ) {
    const reqs = http.match((r) => r.url === VOLUNTEERS_URL);
    for (const req of reqs) {
      const status = req.request.params.get('applicationStatus');
      const pageSize = req.request.params.get('pageSize');
      if (pageSize === '1' && status === null) {
        req.flush({ items: [], page: 1, pageSize: 1, totalCount: totals.all ?? listingItems.length, distinctVolunteerCount: totals.distinct ?? listingItems.length });
      } else if (pageSize === '1' && status === 'Pending') {
        req.flush({ items: [], page: 1, pageSize: 1, totalCount: totals.pending ?? 0, distinctVolunteerCount: 0 });
      } else if (pageSize === '1' && status === 'Approved') {
        req.flush({ items: [], page: 1, pageSize: 1, totalCount: totals.approved ?? 0, distinctVolunteerCount: 0 });
      } else if (pageSize === '1' && status === 'Rejected') {
        req.flush({ items: [], page: 1, pageSize: 1, totalCount: totals.rejected ?? 0, distinctVolunteerCount: 0 });
      } else if (pageSize === '1' && status === 'Withdrawn') {
        req.flush({ items: [], page: 1, pageSize: 1, totalCount: totals.withdrawn ?? 0, distinctVolunteerCount: 0 });
      } else {
        expect(status).toBe(expectedStatus);
        req.flush({
          items: listingItems,
          page: Number(req.request.params.get('page')),
          pageSize: Number(pageSize),
          totalCount: totals.filteredTotal ?? listingItems.length,
          distinctVolunteerCount: totals.distinct ?? listingItems.length,
        });
      }
    }
    fixture.detectChanges();
  }

  function flushTasksLoad(
    listingItems: unknown[] = [],
    totals: { filteredTotal?: number; all?: number; open?: number; delivered?: number; cancelled?: number } = {}
  ) {
    const reqs = http.match((r) => r.url === TASKS_URL);
    for (const req of reqs) {
      const stage = req.request.params.get('stage');
      const pageSize = req.request.params.get('pageSize');
      if (pageSize === '1' && stage === null) {
        req.flush({ items: [], page: 1, pageSize: 1, totalCount: totals.all ?? listingItems.length });
      } else if (pageSize === '1' && stage === 'Open') {
        req.flush({ items: [], page: 1, pageSize: 1, totalCount: totals.open ?? 0 });
      } else if (pageSize === '1' && stage === 'Delivered') {
        req.flush({ items: [], page: 1, pageSize: 1, totalCount: totals.delivered ?? 0 });
      } else if (pageSize === '1' && stage === 'Cancelled') {
        req.flush({ items: [], page: 1, pageSize: 1, totalCount: totals.cancelled ?? 0 });
      } else {
        req.flush({
          items: listingItems,
          page: Number(req.request.params.get('page')),
          pageSize: Number(pageSize),
          totalCount: totals.filteredTotal ?? listingItems.length,
        });
      }
    }
    fixture.detectChanges();
  }

  it('uses server totals for applications vs unique accounts and displays profile fields', () => {
    flushVolunteersLoad(
      [volunteerRow('app-1', 'u-1', 'Pending')],
      { filteredTotal: 2, all: 7, distinct: 5, pending: 2, approved: 3, rejected: 1, withdrawn: 1 }
    );
    flushTasksLoad([]);

    expect(byTestId('kpi-total-volunteers')?.textContent?.trim()).toBe('7');
    expect(byTestId('kpi-distinct-volunteers')?.textContent).toContain('5 unique account(s)');
    expect(byTestId('kpi-pending-volunteers')?.textContent?.trim()).toBe('2');
    expect(byTestId('kpi-approved-volunteers')?.textContent?.trim()).toBe('3');
    expect(byTestId('kpi-rejected-volunteers')?.textContent?.trim()).toBe('1');
    expect(byTestId('filter-tab-withdrawn')?.textContent).toContain('Withdrawn (1)');
    expect(byTestId('volunteer-submitted-date')?.textContent?.trim()).toBe('10 Dec 2026, 11:59 AM');
    expect(fixture.nativeElement.textContent).toContain('Jaffna');
    expect(fixture.nativeElement.textContent).toContain('Kavya Example');
  });

  it('masks volunteer names when privacy mode is enabled', () => {
    flushVolunteersLoad([volunteerRow('app-1', 'u-1', 'Pending')]);
    flushTasksLoad([]);

    expect(fixture.nativeElement.textContent).toContain('Kavya Example');
    component.themeService.setPrivacyMode(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Kavya Example');
    expect(fixture.nativeElement.textContent).toContain('••••••');
    component.themeService.setPrivacyMode(false);
  });

  it('shows unavailable KPIs as em-dash when volunteers API fails', () => {
    const volunteerReqs = http.match((r) => r.url === VOLUNTEERS_URL);
    expect(volunteerReqs.length).toBe(6);
    volunteerReqs[0].flush({}, { status: 403, statusText: 'Forbidden' });
    expect(volunteerReqs.slice(1).every((r) => r.cancelled)).toBe(true);
    flushTasksLoad([]);

    expect(byTestId('volunteers-load-error')?.textContent).toContain('not authorized');
    expect(byTestId('kpi-total-volunteers')?.textContent?.trim()).toBe('—');
    expect(byTestId('kpi-pending-volunteers')?.textContent?.trim()).toBe('—');
    expect(component.allVolunteers()).toEqual([]);
  });

  it('prevents Withdrawn and Approved applications from being processed as pending', () => {
    flushVolunteersLoad([volunteerRow('app-4', 'u-4', 'Withdrawn')]);
    flushTasksLoad([]);

    component.openVolunteerDetails('app-4');
    fixture.detectChanges();
    http.expectOne('/api/admin/role-applications/app-4/identity').flush({}, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    expect(byTestId('approve-volunteer-btn')).toBeNull();
    expect(byTestId('reject-volunteer-btn')).toBeNull();
    component.requestConfirmAction('approve', component.selectedVolunteer());
    expect(component.confirmAction()).toBeNull();
    component.approveVolunteer(component.selectedVolunteer()!);
    http.expectNone('/api/admin/role-applications/app-4/approve');
  });

  it('requires confirmation and reloads after confirmed backend approval', () => {
    flushVolunteersLoad([volunteerRow('app-1', 'u-1', 'Pending')], { pending: 1 });
    flushTasksLoad([]);

    component.openVolunteerDetails('app-1');
    fixture.detectChanges();
    http.expectOne('/api/admin/role-applications/app-1/identity').flush({}, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    (byTestId('approve-volunteer-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    (byTestId('confirm-action-btn') as HTMLButtonElement).click();

    const approveReq = http.expectOne('/api/admin/role-applications/app-1/approve');
    expect(approveReq.request.method).toBe('PATCH');
    approveReq.flush({ applicationId: 'app-1', userId: 'u-1', status: 'Approved' });

    flushVolunteersLoad([], { all: 1, distinct: 1, pending: 0, approved: 1 });
    expect(byTestId('operation-success')?.textContent).toContain('approved');
  });

  it('displays server task totals, distinguishes open tasks from accepted, and loads task detail', () => {
    flushVolunteersLoad([]);
    flushTasksLoad(
      [
        taskRow('task-open', 'DN-100001', 'Open'),
        taskRow('task-part', 'DN-100002', 'Delivered', { isPartialDelivery: true, receiverConfirmation: 'PartiallyConfirmed' }),
      ],
      { filteredTotal: 12, all: 12, open: 4, delivered: 3, cancelled: 1 }
    );

    (byTestId('tab-volunteer-assignments') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(byTestId('kpi-total-assignments')?.textContent?.trim()).toBe('12');
    expect(byTestId('kpi-open-tasks')?.textContent?.trim()).toBe('4');
    expect(byTestId('kpi-in-progress-assignments')?.textContent?.trim()).toBe('4'); // 12 - 4 - 3 - 1
    expect(byTestId('kpi-confirmed-assignments')?.textContent?.trim()).toBe('3');
    expect(fixture.nativeElement.textContent).toContain('Open (Unaccepted)');
    expect(fixture.nativeElement.textContent).toContain('Partially Confirmed');

    (byTestId('view-details-assignment-task-part') as HTMLButtonElement).click();
    fixture.detectChanges();

    const detailReq = http.expectOne('/api/rescuelink/admin/volunteer-tasks/task-part');
    detailReq.flush({
      summary: taskRow('task-part', 'DN-100002', 'Delivered', {
        isPartialDelivery: true,
        receiverConfirmation: 'PartiallyConfirmed',
        deliveredAtUtc: '2026-12-10T05:00:00Z',
      }),
      updatedAtUtc: '2026-12-10T05:10:00Z',
      pickupArrivedAtUtc: '2026-12-10T04:20:00Z',
      destinationArrivedAtUtc: '2026-12-10T05:00:00Z',
      items: [
        {
          deliveryItemId: 'item-1',
          name: 'Food packs',
          category: 'Food',
          unit: 'packs',
          plannedQuantity: 20,
          pickedUpQuantity: 20,
          confirmedQuantity: 15,
          missingQuantity: 5,
        },
      ],
      assignments: [],
      history: [],
      receiverConfirmation: {
        status: 'PartiallyConfirmed',
        confirmedAtUtc: '2026-12-10T05:10:00Z',
        confirmedItemCount: 1,
        totalConfirmedQuantity: 15,
        totalMissingQuantity: 5,
      },
    });
    fixture.detectChanges();

    expect(byTestId('partial-receipt-notice')?.textContent).toContain('15 confirmed, 5 missing');
    expect(fixture.nativeElement.textContent).toContain('Food packs');
  });
});
