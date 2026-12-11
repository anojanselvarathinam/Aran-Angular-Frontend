import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Subscription, catchError, forkJoin, of, timeout } from 'rxjs';
import { API_BASE } from '../../../core/config/api.config';
import { describeAdminHttpError } from '../../../core/services/admin-http-error';
import { ThemeSettingsService } from '../../../core/services/theme-settings.service';
import {
  AdminVolunteerApplication,
  AdminVolunteerTaskDetail,
  AdminVolunteerTaskSummary,
  RescueLinkAdminApi,
  VOLUNTEER_TASK_STAGES,
  VolunteerApplicationStatus,
  VolunteerTaskStage,
} from '../rescuelink-admin-api.service';

export type VolunteerWorkspaceTab = 'approval' | 'assignments';
export type VolunteerApprovalFilter = 'all' | 'queue' | 'approved' | 'rejected' | 'withdrawn';

export interface VolunteerApplicationRecord {
  id: string;
  applicationId: string;
  name: string;
  accountStatus: string;
  district: string;
  availability: string;
  submittedOn: string;
  reviewedAt: string | null;
  status: string;
  isLatestApplication: boolean;
  hasVolunteerRole: boolean;
  isOnline: boolean;
  lastSeenAtUtc: string | null;
  activeTaskId: string | null;
  completedTaskCount: number;
}

interface RoleApplicationDto {
  applicationId: string;
  userId: string;
  status: string;
}

interface IdentityDto {
  applicationId: string;
  status: string;
  frontUploaded: boolean;
  backUploaded: boolean;
  faceUploaded?: boolean;
}

@Component({
  selector: 'app-volunteers',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './volunteers.component.html',
  styleUrl: './volunteers.component.css',
})
export class VolunteersComponent implements OnInit, OnDestroy {
  readonly themeService = inject(ThemeSettingsService);
  private readonly api = inject(RescueLinkAdminApi);
  private readonly http = inject(HttpClient, { optional: true });

  private detailRequest?: Subscription;
  private documentRequest?: Subscription;
  private taskDetailRequest?: Subscription;
  private savedScrollPosition = 0;
  private lastTriggerElement: HTMLElement | null = null;
  private approvalLoadGen = 0;
  private tasksLoadGen = 0;

  // Primary Workspace Tab: Volunteer Approval (default) | Volunteer Assignments
  readonly activeTab = signal<VolunteerWorkspaceTab>('approval');

  // =========================================================================
  // TAB 1: VOLUNTEER APPROVAL STATE (GET /api/rescuelink/admin/volunteers)
  // =========================================================================
  readonly approvalLoadState = signal<'loading' | 'error' | 'ready'>('loading');
  readonly approvalLoadError = signal<string | null>(null);
  readonly allVolunteers = signal<VolunteerApplicationRecord[]>([]);

  // Server totals (never derived from current page length)
  readonly totalApplicationsServerCount = signal<number | null>(null);
  readonly distinctVolunteerServerCount = signal<number | null>(null);
  readonly pendingServerCount = signal<number | null>(null);
  readonly approvedServerCount = signal<number | null>(null);
  readonly rejectedServerCount = signal<number | null>(null);
  readonly withdrawnServerCount = signal<number | null>(null);
  readonly approvalFilteredServerTotal = signal<number | null>(null);

  readonly approvalTabFilter = signal<VolunteerApprovalFilter>('queue');
  readonly approvalSearch = signal<string>('');
  readonly selectedDistrict = signal<string>('all');
  readonly approvalSortColumn = signal<'id' | 'name' | 'district' | 'submittedOn' | 'status'>('submittedOn');
  readonly approvalSortDirection = signal<'asc' | 'desc'>('desc');
  readonly approvalPageSize = signal<number>(20);
  readonly approvalCurrentPage = signal<number>(1);

  readonly isVolunteerDetailView = signal<boolean>(false);
  readonly selectedVolunteerApplicationId = signal<string>('');

  // Identity & Review State (/api/admin/role-applications/*)
  readonly identity = signal<IdentityDto | null>(null);
  readonly identityMessage = signal<string>('');
  readonly frontUrl = signal<string | null>(null);
  readonly backUrl = signal<string | null>(null);
  readonly faceUrl = signal<string | null>(null);
  readonly busy = signal<boolean>(false);
  readonly reviewReason = signal<string>('');
  readonly confirmAction = signal<'approve' | 'reject' | null>(null);
  readonly operationMessage = signal<string | null>(null);
  readonly operationError = signal<string | null>(null);

  // Derived Approval KPI Counts from server totals
  readonly totalVolunteersCount = computed<number | string>(() =>
    this.approvalLoadState() === 'ready' && this.totalApplicationsServerCount() !== null
      ? this.totalApplicationsServerCount()!
      : '—'
  );
  readonly distinctVolunteerCount = computed<number | string>(() =>
    this.approvalLoadState() === 'ready' && this.distinctVolunteerServerCount() !== null
      ? this.distinctVolunteerServerCount()!
      : '—'
  );
  readonly pendingApprovalCount = computed<number | string>(() =>
    this.approvalLoadState() === 'ready' && this.pendingServerCount() !== null ? this.pendingServerCount()! : '—'
  );
  readonly approvedVolunteersCount = computed<number | string>(() =>
    this.approvalLoadState() === 'ready' && this.approvedServerCount() !== null ? this.approvedServerCount()! : '—'
  );
  readonly rejectedApplicationsCount = computed<number | string>(() =>
    this.approvalLoadState() === 'ready' && this.rejectedServerCount() !== null ? this.rejectedServerCount()! : '—'
  );
  readonly withdrawnApplicationsCount = computed<number | string>(() =>
    this.approvalLoadState() === 'ready' && this.withdrawnServerCount() !== null ? this.withdrawnServerCount()! : '—'
  );

  readonly districtOptions = computed(() =>
    [...new Set(this.allVolunteers().map((v) => v.district).filter((d) => d && d !== 'Not available' && d !== '—'))].sort((a, b) =>
      a.localeCompare(b)
    )
  );

  readonly hasActiveApprovalFilters = computed(
    () => !!this.approvalSearch().trim() || this.selectedDistrict() !== 'all' || this.approvalTabFilter() !== 'queue'
  );

  readonly filteredVolunteers = computed(() => {
    const query = this.approvalSearch().trim().toLowerCase();
    const district = this.selectedDistrict();

    return this.allVolunteers().filter((v) => {
      if (district !== 'all' && v.district !== district) return false;
      if (query) {
        const matches =
          v.id.toLowerCase().includes(query) ||
          v.applicationId.toLowerCase().includes(query) ||
          v.name.toLowerCase().includes(query) ||
          v.district.toLowerCase().includes(query);
        if (!matches) return false;
      }
      return true;
    });
  });

  readonly sortedVolunteers = computed(() => {
    const list = [...this.filteredVolunteers()];
    const col = this.approvalSortColumn();
    const dir = this.approvalSortDirection();

    return list.sort((a, b) => {
      const valA = a[col] || '';
      const valB = b[col] || '';
      const cmp = valA.localeCompare(valB, undefined, { sensitivity: 'base' });
      return dir === 'asc' ? cmp : -cmp;
    });
  });

  readonly approvalTotalPages = computed(() =>
    Math.max(1, Math.ceil((this.approvalFilteredServerTotal() ?? 0) / this.approvalPageSize()))
  );

  // Server returns the requested page directly
  readonly paginatedVolunteers = computed(() => this.sortedVolunteers());

  readonly selectedVolunteer = computed(() => {
    const list = this.sortedVolunteers();
    const appId = this.selectedVolunteerApplicationId();
    return list.find((v) => v.applicationId === appId) ?? (list.length > 0 ? list[0] : null);
  });

  readonly currentVolunteerIndex = computed(() => {
    const list = this.sortedVolunteers();
    const appId = this.selectedVolunteerApplicationId();
    return list.findIndex((v) => v.applicationId === appId);
  });
  readonly canNavigatePreviousVolunteer = computed(() => this.currentVolunteerIndex() > 0);
  readonly canNavigateNextVolunteer = computed(() => {
    const idx = this.currentVolunteerIndex();
    return idx >= 0 && idx < this.sortedVolunteers().length - 1;
  });

  // =========================================================================
  // TAB 2: VOLUNTEER TASKS / ASSIGNMENTS (GET /api/rescuelink/admin/volunteer-tasks)
  // =========================================================================
  readonly tasksLoadState = signal<'loading' | 'error' | 'ready'>('loading');
  readonly tasksLoadError = signal<string | null>(null);
  readonly allTasks = signal<AdminVolunteerTaskSummary[]>([]);
  readonly tasksFilteredServerTotal = signal<number | null>(null);

  // Server task totals
  readonly totalTasksServerCount = signal<number | null>(null);
  readonly openTasksServerCount = signal<number | null>(null);
  readonly deliveredTasksServerCount = signal<number | null>(null);
  readonly cancelledTasksServerCount = signal<number | null>(null);

  readonly assignmentSearch = signal<string>('');
  readonly assignmentStageFilter = signal<string>('all');
  readonly assignmentSortColumn = signal<'taskCode' | 'itemCount' | 'dropoffArea' | 'stage'>('taskCode');
  readonly assignmentSortDirection = signal<'asc' | 'desc'>('asc');
  readonly assignmentPageSize = signal<number>(20);
  readonly assignmentCurrentPage = signal<number>(1);
  readonly isAssignmentDetailView = signal<boolean>(false);
  readonly selectedAssignmentId = signal<string>('');

  // Task Detail State (GET /api/rescuelink/admin/volunteer-tasks/{id})
  readonly taskDetailLoadState = signal<'idle' | 'loading' | 'error' | 'ready'>('idle');
  readonly taskDetailLoadError = signal<string | null>(null);
  readonly selectedTaskDetail = signal<AdminVolunteerTaskDetail | null>(null);

  readonly taskStageOptions = VOLUNTEER_TASK_STAGES;

  readonly totalAssignmentsCount = computed(() =>
    this.tasksLoadState() === 'ready' ? this.totalTasksServerCount() : null
  );
  readonly openTasksCount = computed(() =>
    this.tasksLoadState() === 'ready' ? this.openTasksServerCount() : null
  );
  readonly inProgressAssignmentsCount = computed(() => {
    if (this.tasksLoadState() !== 'ready') return null;
    const total = this.totalTasksServerCount();
    const open = this.openTasksServerCount();
    const delivered = this.deliveredTasksServerCount();
    const cancelled = this.cancelledTasksServerCount();
    if (total === null || open === null || delivered === null || cancelled === null) return null;
    return Math.max(0, total - open - delivered - cancelled);
  });
  readonly deliveredTasksCount = computed(() =>
    this.tasksLoadState() === 'ready' ? this.deliveredTasksServerCount() : null
  );

  readonly assignmentEmptyTitle = computed(() => {
    if (this.tasksLoadState() === 'loading') return 'Loading volunteer tasks…';
    if (this.tasksLoadState() === 'error') return 'Volunteer tasks could not be loaded';
    return this.allTasks().length === 0 ? 'No volunteer tasks available' : 'No volunteer tasks match your criteria';
  });
  readonly assignmentEmptyBody = computed(() => {
    if (this.tasksLoadState() !== 'ready') return 'No task records are shown until the server responds.';
    return this.allTasks().length === 0
      ? 'There are currently no volunteer collection tasks recorded for this filter.'
      : 'Try adjusting your search query or stage filter.';
  });

  readonly filteredAssignments = computed(() => {
    const query = this.assignmentSearch().trim().toLowerCase();
    if (!query) return this.allTasks();

    return this.allTasks().filter(
      (t) =>
        t.taskCode.toLowerCase().includes(query) ||
        t.taskId.toLowerCase().includes(query) ||
        t.donationId.toLowerCase().includes(query) ||
        (t.pickupArea ?? '').toLowerCase().includes(query) ||
        (t.dropoffArea ?? '').toLowerCase().includes(query) ||
        (t.volunteerDisplayName ?? '').toLowerCase().includes(query)
    );
  });

  readonly sortedAssignments = computed(() => {
    const list = [...this.filteredAssignments()];
    const col = this.assignmentSortColumn();
    const dir = this.assignmentSortDirection();

    return list.sort((a, b) => {
      if (col === 'itemCount') {
        return dir === 'asc' ? a.itemCount - b.itemCount : b.itemCount - a.itemCount;
      }
      const valA = (a[col] ?? '') as string;
      const valB = (b[col] ?? '') as string;
      const cmp = valA.localeCompare(valB, undefined, { sensitivity: 'base' });
      return dir === 'asc' ? cmp : -cmp;
    });
  });

  readonly assignmentTotalPages = computed(() =>
    Math.max(1, Math.ceil((this.tasksFilteredServerTotal() ?? 0) / this.assignmentPageSize()))
  );

  // Server returns the requested page directly
  readonly paginatedAssignments = computed(() => this.sortedAssignments());

  readonly selectedAssignment = computed(() => {
    const list = this.sortedAssignments();
    const id = this.selectedAssignmentId();
    return list.find((a) => a.taskId === id) ?? (list.length > 0 ? list[0] : null);
  });

  readonly currentAssignmentIndex = computed(() => {
    const list = this.sortedAssignments();
    const currentId = this.selectedAssignmentId();
    return list.findIndex((a) => a.taskId === currentId);
  });
  readonly canNavigatePreviousAssignment = computed(() => this.currentAssignmentIndex() > 0);
  readonly canNavigateNextAssignment = computed(() => {
    const idx = this.currentAssignmentIndex();
    return idx >= 0 && idx < this.sortedAssignments().length - 1;
  });

  ngOnInit(): void {
    if (!this.api.available) {
      this.approvalLoadState.set('error');
      this.approvalLoadError.set('Volunteer monitoring service is unavailable.');
      this.tasksLoadState.set('error');
      this.tasksLoadError.set('Volunteer task service is unavailable.');
      return;
    }

    this.loadVolunteers();
    this.loadVolunteerTasks();
  }

  ngOnDestroy(): void {
    this.detailRequest?.unsubscribe();
    this.documentRequest?.unsubscribe();
    this.taskDetailRequest?.unsubscribe();
    this.clearDocuments();
  }

  private mapApprovalFilterToApiStatus(filter: VolunteerApprovalFilter): VolunteerApplicationStatus | null {
    switch (filter) {
      case 'queue':
        return 'Pending';
      case 'approved':
        return 'Approved';
      case 'rejected':
        return 'Rejected';
      case 'withdrawn':
        return 'Withdrawn';
      default:
        return null;
    }
  }

  loadVolunteers(): void {
    if (!this.api.available) {
      this.approvalLoadState.set('error');
      this.approvalLoadError.set('Volunteer monitoring service is unavailable.');
      return;
    }

    const gen = ++this.approvalLoadGen;
    this.approvalLoadState.set('loading');
    this.approvalLoadError.set(null);

    const statusParam = this.mapApprovalFilterToApiStatus(this.approvalTabFilter());
    const page = this.approvalCurrentPage();
    const pageSize = this.approvalPageSize();

    forkJoin({
      listing: this.api.volunteers(statusParam, page, pageSize).pipe(timeout({ first: 12000 })),
      allTotal: this.api.volunteers(null, 1, 1).pipe(timeout({ first: 12000 })),
      pendingTotal: this.api.volunteers('Pending', 1, 1).pipe(timeout({ first: 12000 })),
      approvedTotal: this.api.volunteers('Approved', 1, 1).pipe(timeout({ first: 12000 })),
      rejectedTotal: this.api.volunteers('Rejected', 1, 1).pipe(timeout({ first: 12000 })),
      withdrawnTotal: this.api.volunteers('Withdrawn', 1, 1).pipe(timeout({ first: 12000 })),
    }).subscribe({
      next: ({ listing, allTotal, pendingTotal, approvedTotal, rejectedTotal, withdrawnTotal }) => {
        if (gen !== this.approvalLoadGen) return;
        this.allVolunteers.set(listing.items.map(mapVolunteerApplication));
        this.approvalFilteredServerTotal.set(listing.totalCount);
        this.totalApplicationsServerCount.set(allTotal.totalCount);
        this.distinctVolunteerServerCount.set(allTotal.distinctVolunteerCount);
        this.pendingServerCount.set(pendingTotal.totalCount);
        this.approvedServerCount.set(approvedTotal.totalCount);
        this.rejectedServerCount.set(rejectedTotal.totalCount);
        this.withdrawnServerCount.set(withdrawnTotal.totalCount);
        this.approvalLoadState.set('ready');
      },
      error: (error: unknown) => {
        if (gen !== this.approvalLoadGen) return;
        this.allVolunteers.set([]);
        this.approvalFilteredServerTotal.set(null);
        this.totalApplicationsServerCount.set(null);
        this.distinctVolunteerServerCount.set(null);
        this.pendingServerCount.set(null);
        this.approvedServerCount.set(null);
        this.rejectedServerCount.set(null);
        this.withdrawnServerCount.set(null);
        this.approvalLoadError.set(describeAdminHttpError(error, 'load volunteer registrations'));
        this.approvalLoadState.set('error');
      },
    });
  }

  loadVolunteerTasks(): void {
    if (!this.api.available) {
      this.tasksLoadState.set('error');
      this.tasksLoadError.set('Volunteer task service is unavailable.');
      return;
    }

    const gen = ++this.tasksLoadGen;
    this.tasksLoadState.set('loading');
    this.tasksLoadError.set(null);

    const stageFilter = this.assignmentStageFilter();
    const stageParam = stageFilter === 'all' ? null : (stageFilter as VolunteerTaskStage);
    const page = this.assignmentCurrentPage();
    const pageSize = this.assignmentPageSize();

    forkJoin({
      listing: this.api.volunteerTasks(stageParam, page, pageSize).pipe(timeout({ first: 12000 })),
      allTotal: this.api.volunteerTasks(null, 1, 1).pipe(timeout({ first: 12000 })),
      openTotal: this.api.volunteerTasks('Open', 1, 1).pipe(timeout({ first: 12000 })),
      deliveredTotal: this.api.volunteerTasks('Delivered', 1, 1).pipe(timeout({ first: 12000 })),
      cancelledTotal: this.api.volunteerTasks('Cancelled', 1, 1).pipe(timeout({ first: 12000 })),
    }).subscribe({
      next: ({ listing, allTotal, openTotal, deliveredTotal, cancelledTotal }) => {
        if (gen !== this.tasksLoadGen) return;
        this.allTasks.set(listing.items);
        this.tasksFilteredServerTotal.set(listing.totalCount);
        this.totalTasksServerCount.set(allTotal.totalCount);
        this.openTasksServerCount.set(openTotal.totalCount);
        this.deliveredTasksServerCount.set(deliveredTotal.totalCount);
        this.cancelledTasksServerCount.set(cancelledTotal.totalCount);
        this.tasksLoadState.set('ready');
      },
      error: (error: unknown) => {
        if (gen !== this.tasksLoadGen) return;
        this.allTasks.set([]);
        this.tasksFilteredServerTotal.set(null);
        this.totalTasksServerCount.set(null);
        this.openTasksServerCount.set(null);
        this.deliveredTasksServerCount.set(null);
        this.cancelledTasksServerCount.set(null);
        this.tasksLoadError.set(describeAdminHttpError(error, 'load volunteer tasks'));
        this.tasksLoadState.set('error');
      },
    });
  }

  // =========================================================================
  // TAB SWITCHING & APPROVAL ACTIONS
  // =========================================================================
  setTab(tab: VolunteerWorkspaceTab): void {
    this.activeTab.set(tab);
    this.isVolunteerDetailView.set(false);
    this.isAssignmentDetailView.set(false);
    this.confirmAction.set(null);
    this.operationMessage.set(null);
    this.operationError.set(null);
  }

  selectApprovalTab(tab: VolunteerApprovalFilter): void {
    this.approvalTabFilter.set(tab);
    this.approvalCurrentPage.set(1);
    this.isVolunteerDetailView.set(false);
    this.loadVolunteers();
  }

  onApprovalSearch(event: Event): void {
    this.approvalSearch.set((event.target as HTMLInputElement).value);
  }

  onDistrictChange(event: Event): void {
    this.selectedDistrict.set((event.target as HTMLSelectElement).value);
  }

  clearApprovalFilters(): void {
    this.approvalSearch.set('');
    this.selectedDistrict.set('all');
    const changedTab = this.approvalTabFilter() !== 'queue';
    this.approvalTabFilter.set('queue');
    this.approvalCurrentPage.set(1);
    if (changedTab) this.loadVolunteers();
  }

  toggleApprovalSort(column: 'id' | 'name' | 'district' | 'submittedOn' | 'status'): void {
    if (this.approvalSortColumn() === column) {
      this.approvalSortDirection.set(this.approvalSortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.approvalSortColumn.set(column);
      this.approvalSortDirection.set('asc');
    }
  }

  onApprovalPageSizeChange(event: Event): void {
    this.approvalPageSize.set(Number((event.target as HTMLSelectElement).value));
    this.approvalCurrentPage.set(1);
    this.loadVolunteers();
  }

  prevApprovalPage(): void {
    if (this.approvalCurrentPage() > 1) {
      this.approvalCurrentPage.update((p) => p - 1);
      this.loadVolunteers();
    }
  }

  nextApprovalPage(): void {
    if (this.approvalCurrentPage() < this.approvalTotalPages()) {
      this.approvalCurrentPage.update((p) => p + 1);
      this.loadVolunteers();
    }
  }

  openVolunteerDetails(applicationId: string, triggerBtn?: HTMLElement | EventTarget | null): void {
    if (typeof window !== 'undefined') {
      this.savedScrollPosition = window.scrollY;
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    if (triggerBtn instanceof HTMLElement) {
      this.lastTriggerElement = triggerBtn;
    }
    this.selectedVolunteerApplicationId.set(applicationId);
    this.isVolunteerDetailView.set(true);
    this.confirmAction.set(null);
    this.operationMessage.set(null);
    this.operationError.set(null);

    const vol = this.allVolunteers().find((v) => v.applicationId === applicationId);
    if (vol) this.loadIdentity(vol);

    setTimeout(() => {
      const heading = document.getElementById('volunteer-details-heading');
      if (heading) heading.focus();
    }, 50);
  }

  backToVolunteersList(): void {
    this.detailRequest?.unsubscribe();
    this.documentRequest?.unsubscribe();
    this.clearDocuments();
    this.isVolunteerDetailView.set(false);
    this.confirmAction.set(null);
    this.operationMessage.set(null);
    this.operationError.set(null);
    if (typeof window !== 'undefined') {
      setTimeout(() => {
        window.scrollTo({ top: this.savedScrollPosition, behavior: 'instant' });
        if (this.lastTriggerElement) {
          this.lastTriggerElement.focus();
          this.lastTriggerElement = null;
        }
      }, 50);
    }
  }

  selectPreviousVolunteer(): void {
    const list = this.sortedVolunteers();
    const idx = this.currentVolunteerIndex();
    if (idx > 0) {
      const prev = list[idx - 1];
      this.selectedVolunteerApplicationId.set(prev.applicationId);
      this.confirmAction.set(null);
      this.operationMessage.set(null);
      this.operationError.set(null);
      this.loadIdentity(prev);
    }
  }

  selectNextVolunteer(): void {
    const list = this.sortedVolunteers();
    const idx = this.currentVolunteerIndex();
    if (idx >= 0 && idx < list.length - 1) {
      const next = list[idx + 1];
      this.selectedVolunteerApplicationId.set(next.applicationId);
      this.confirmAction.set(null);
      this.operationMessage.set(null);
      this.operationError.set(null);
      this.loadIdentity(next);
    }
  }

  private clearDocuments(): void {
    for (const url of [this.frontUrl(), this.backUrl(), this.faceUrl()]) {
      if (url) URL.revokeObjectURL(url);
    }
    this.frontUrl.set(null);
    this.backUrl.set(null);
    this.faceUrl.set(null);
  }

  private loadIdentity(volunteer: VolunteerApplicationRecord): void {
    this.detailRequest?.unsubscribe();
    this.documentRequest?.unsubscribe();
    this.clearDocuments();
    this.identity.set(null);
    this.reviewReason.set('');

    if (!this.api.available || !this.http) {
      this.identityMessage.set('Identity verification records require a live backend connection.');
      return;
    }

    if (!volunteer.applicationId) {
      this.identityMessage.set('No application ID is associated with this record.');
      return;
    }

    this.identityMessage.set('Loading identity status…');
    this.detailRequest = this.http
      .get<IdentityDto>(`${API_BASE}/admin/role-applications/${encodeURIComponent(volunteer.applicationId)}/identity`)
      .pipe(timeout({ first: 12000 }))
      .subscribe({
        next: (identity) => {
          if (identity.applicationId && identity.applicationId !== volunteer.applicationId) {
            this.identityMessage.set('Identity response does not match this application.');
            return;
          }
          this.identity.set(identity);
          this.identityMessage.set(`Identity: ${identity.status}`);
          if (identity.status !== 'Submitted' && identity.status !== 'Approved') return;
          const doc = (side: string, exists: boolean) =>
            exists
              ? this.http!
                  .get(`${API_BASE}/admin/role-applications/${encodeURIComponent(volunteer.applicationId)}/identity/${side}`, {
                    responseType: 'blob',
                  })
                  .pipe(timeout({ first: 12000 }), catchError(() => of(null)))
              : of(null);
          this.documentRequest = forkJoin({
            front: doc('front', identity.frontUploaded),
            back: doc('back', identity.backUploaded),
            face: doc('face', !!identity.faceUploaded),
          }).subscribe(({ front, back, face }) => {
            if (front) this.frontUrl.set(URL.createObjectURL(front));
            if (back) this.backUrl.set(URL.createObjectURL(back));
            if (face) this.faceUrl.set(URL.createObjectURL(face));
          });
        },
        error: (error) =>
          this.identityMessage.set(error?.status === 404 ? 'No identity submission found.' : 'Identity status unavailable.'),
      });
  }

  formatTimestamp(isoDateString: string | null | undefined): string {
    if (!isoDateString) return '—';
    const d = new Date(isoDateString);
    if (Number.isNaN(d.getTime())) return isoDateString;

    const dateStr =
      this.themeService.dateFormat() === 'iso'
        ? new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Colombo',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
          }).format(d)
        : new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Asia/Colombo',
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }).format(d);

    const timeStr =
      this.themeService.timeFormat() === '24h'
        ? new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Asia/Colombo',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          }).format(d)
        : new Intl.DateTimeFormat('en-US', {
            timeZone: 'Asia/Colombo',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
          }).format(d);

    return `${dateStr}, ${timeStr}`;
  }

  requestConfirmAction(action: 'approve' | 'reject', volunteer?: VolunteerApplicationRecord | null): void {
    const target = volunteer ?? this.selectedVolunteer();
    if (!this.api.available || !this.http || this.busy() || !target || target.status !== 'Pending') return;
    if (action === 'reject' && !this.reviewReason().trim()) {
      this.operationError.set('A rejection reason is required before rejecting a volunteer application.');
      return;
    }
    this.operationError.set(null);
    this.confirmAction.set(action);
  }

  cancelConfirmAction(): void {
    this.confirmAction.set(null);
  }

  approveIdentity(volunteer: VolunteerApplicationRecord): void {
    const idState = this.identity();
    if (!this.api.available || !this.http || this.busy() || volunteer.status !== 'Pending' || idState?.status !== 'Submitted') return;
    this.busy.set(true);
    this.operationError.set(null);
    this.operationMessage.set(null);

    this.http
      .patch<IdentityDto>(`${API_BASE}/admin/role-applications/${encodeURIComponent(volunteer.applicationId)}/identity/approve`, {})
      .pipe(timeout({ first: 12000 }))
      .subscribe({
        next: (updated) => {
          this.busy.set(false);
          if (updated?.status === 'Approved') {
            this.identity.set(updated);
            this.identityMessage.set('Identity approved. You may now approve the volunteer application.');
            this.operationMessage.set('Identity verification approved.');
          } else {
            this.operationError.set('Identity approval could not be confirmed.');
          }
        },
        error: (error: unknown) => {
          this.busy.set(false);
          this.operationError.set(describeAdminHttpError(error, 'approve volunteer identity'));
        },
      });
  }

  approveVolunteer(volunteer: VolunteerApplicationRecord): void {
    if (!this.api.available || !this.http || this.busy() || volunteer.status !== 'Pending') return;
    this.busy.set(true);
    this.operationError.set(null);
    this.operationMessage.set(null);
    const notes = this.reviewReason().trim() || null;

    this.http
      .patch<RoleApplicationDto>(`${API_BASE}/admin/role-applications/${encodeURIComponent(volunteer.applicationId)}/approve`, {
        reviewNotes: notes,
      })
      .pipe(timeout({ first: 12000 }))
      .subscribe({
        next: (updated) => {
          this.busy.set(false);
          this.confirmAction.set(null);
          if (updated?.applicationId === volunteer.applicationId && updated?.status === 'Approved') {
            this.isVolunteerDetailView.set(false);
            this.operationMessage.set(`Volunteer application ${volunteer.applicationId} approved.`);
            this.loadVolunteers();
          } else {
            this.operationError.set('Volunteer approval could not be confirmed.');
          }
        },
        error: (error: unknown) => {
          this.busy.set(false);
          this.confirmAction.set(null);
          this.operationError.set(describeAdminHttpError(error, 'approve this volunteer'));
        },
      });
  }

  rejectVolunteer(volunteer: VolunteerApplicationRecord): void {
    const reason = this.reviewReason().trim();
    if (!this.api.available || !this.http || this.busy() || volunteer.status !== 'Pending' || !reason || reason.length > 1000) return;
    this.busy.set(true);
    this.operationError.set(null);
    this.operationMessage.set(null);

    this.http
      .patch<RoleApplicationDto>(`${API_BASE}/admin/role-applications/${encodeURIComponent(volunteer.applicationId)}/reject`, {
        reviewNotes: reason,
      })
      .pipe(timeout({ first: 12000 }))
      .subscribe({
        next: (updated) => {
          this.busy.set(false);
          this.confirmAction.set(null);
          if (updated?.applicationId === volunteer.applicationId && updated?.status === 'Rejected') {
            this.isVolunteerDetailView.set(false);
            this.operationMessage.set(`Volunteer application ${volunteer.applicationId} rejected.`);
            this.reviewReason.set('');
            this.loadVolunteers();
          } else {
            this.operationError.set('Volunteer rejection could not be confirmed.');
          }
        },
        error: (error: unknown) => {
          this.busy.set(false);
          this.confirmAction.set(null);
          this.operationError.set(describeAdminHttpError(error, 'reject this volunteer'));
        },
      });
  }

  // =========================================================================
  // VOLUNTEER TASKS / ASSIGNMENTS METHODS
  // =========================================================================
  toggleAssignmentSort(column: 'taskCode' | 'itemCount' | 'dropoffArea' | 'stage'): void {
    if (this.assignmentSortColumn() === column) {
      this.assignmentSortDirection.set(this.assignmentSortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.assignmentSortColumn.set(column);
      this.assignmentSortDirection.set('asc');
    }
  }

  onAssignmentSearch(event: Event): void {
    this.assignmentSearch.set((event.target as HTMLInputElement).value);
  }

  onAssignmentStageFilter(event: Event): void {
    this.assignmentStageFilter.set((event.target as HTMLSelectElement).value);
    this.assignmentCurrentPage.set(1);
    this.loadVolunteerTasks();
  }

  clearAssignmentFilters(): void {
    this.assignmentSearch.set('');
    const changedStage = this.assignmentStageFilter() !== 'all';
    this.assignmentStageFilter.set('all');
    this.assignmentCurrentPage.set(1);
    if (changedStage) this.loadVolunteerTasks();
  }

  onAssignmentPageSizeChange(event: Event): void {
    this.assignmentPageSize.set(Number((event.target as HTMLSelectElement).value));
    this.assignmentCurrentPage.set(1);
    this.loadVolunteerTasks();
  }

  prevAssignmentPage(): void {
    if (this.assignmentCurrentPage() > 1) {
      this.assignmentCurrentPage.update((p) => p - 1);
      this.loadVolunteerTasks();
    }
  }

  nextAssignmentPage(): void {
    if (this.assignmentCurrentPage() < this.assignmentTotalPages()) {
      this.assignmentCurrentPage.update((p) => p + 1);
      this.loadVolunteerTasks();
    }
  }

  openAssignmentDetails(taskId: string, triggerBtn?: HTMLElement | EventTarget | null): void {
    if (typeof window !== 'undefined') {
      this.savedScrollPosition = window.scrollY;
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    if (triggerBtn instanceof HTMLElement) {
      this.lastTriggerElement = triggerBtn;
    }
    this.selectedAssignmentId.set(taskId);
    this.isAssignmentDetailView.set(true);
    this.loadTaskDetail(taskId);

    setTimeout(() => {
      const heading = document.getElementById('assignment-details-heading');
      if (heading) heading.focus();
    }, 50);
  }

  private loadTaskDetail(taskId: string): void {
    this.taskDetailRequest?.unsubscribe();
    this.selectedTaskDetail.set(null);
    this.taskDetailLoadError.set(null);
    if (!this.api.available) {
      this.taskDetailLoadState.set('error');
      this.taskDetailLoadError.set('Volunteer task service is unavailable.');
      return;
    }

    this.taskDetailLoadState.set('loading');
    this.taskDetailRequest = this.api
      .volunteerTaskDetail(taskId)
      .pipe(timeout({ first: 12000 }))
      .subscribe({
        next: (detail) => {
          this.selectedTaskDetail.set(detail);
          this.taskDetailLoadState.set('ready');
        },
        error: (error: unknown) => {
          this.taskDetailLoadError.set(describeAdminHttpError(error, 'load volunteer task details'));
          this.taskDetailLoadState.set('error');
        },
      });
  }

  backToAssignmentsList(): void {
    this.taskDetailRequest?.unsubscribe();
    this.isAssignmentDetailView.set(false);
    this.selectedTaskDetail.set(null);
    this.taskDetailLoadState.set('idle');
    if (typeof window !== 'undefined') {
      setTimeout(() => {
        window.scrollTo({ top: this.savedScrollPosition, behavior: 'instant' });
        if (this.lastTriggerElement) {
          this.lastTriggerElement.focus();
          this.lastTriggerElement = null;
        }
      }, 50);
    }
  }

  selectPreviousAssignment(): void {
    const list = this.sortedAssignments();
    const idx = this.currentAssignmentIndex();
    if (idx > 0) {
      const prev = list[idx - 1];
      this.selectedAssignmentId.set(prev.taskId);
      this.loadTaskDetail(prev.taskId);
    }
  }

  selectNextAssignment(): void {
    const list = this.sortedAssignments();
    const idx = this.currentAssignmentIndex();
    if (idx >= 0 && idx < list.length - 1) {
      const next = list[idx + 1];
      this.selectedAssignmentId.set(next.taskId);
      this.loadTaskDetail(next.taskId);
    }
  }

  formatStageLabel(stage: string): string {
    return stage.replace(/([a-z])([A-Z])/g, '$1 $2');
  }

  formatConfirmationLabel(status: string): string {
    if (status === 'PartiallyConfirmed') return 'Partially Confirmed';
    if (status === 'NotConfirmed') return 'Not Confirmed';
    return status;
  }
}

function mapVolunteerApplication(a: AdminVolunteerApplication): VolunteerApplicationRecord {
  return {
    id: a.userId,
    applicationId: a.applicationId,
    name: a.displayName ?? '—',
    accountStatus: a.accountStatus ?? '—',
    district: a.applicantDeclared?.district ?? 'Not available',
    availability: a.applicantDeclared?.availability ?? 'Not available',
    submittedOn: a.submittedAtUtc,
    reviewedAt: a.reviewedAtUtc,
    status: a.applicationStatus,
    isLatestApplication: a.isLatestApplication,
    hasVolunteerRole: a.hasVolunteerRole,
    isOnline: a.isOnline,
    lastSeenAtUtc: a.lastSeenAtUtc,
    activeTaskId: a.activeTaskId,
    completedTaskCount: a.completedTaskCount,
  };
}
