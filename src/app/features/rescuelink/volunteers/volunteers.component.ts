import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { EMPTY, Subscription, catchError, expand, forkJoin, of, reduce, tap, timeout } from 'rxjs';
import { API_BASE } from '../../../core/config/api.config';
import { describeAdminHttpError } from '../../../core/services/admin-http-error';
import { ThemeSettingsService } from '../../../core/services/theme-settings.service';
import { RescueLinkAdminApi } from '../rescuelink-admin-api.service';

export type VolunteerWorkspaceTab = 'approval' | 'assignments';
export type VolunteerApprovalFilter = 'all' | 'queue' | 'approved' | 'rejected' | 'withdrawn';
export type VolunteerStage = 'Proposed' | 'Assigned' | 'Picked up' | 'Delivered' | 'Receiver confirmed';

export interface VolunteerApplicationRecord {
  id: string;
  applicationId: string;
  name: string;
  district: string;
  availability: string;
  skillsOrPreferences: string;
  submittedOn: string;
  status: string;
  tabGroup: 'queue' | 'approved' | 'rejected' | 'withdrawn' | 'other';
  reviewNotes: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
}

export interface VolunteerAssignment {
  id: string;
  linkedDonationId: string;
  itemName: string;
  totalQuantity: number;
  confirmedReceivedQuantity: number;
  unit: string;
  district: string;
  targetDestination: string;
  volunteerTeamPseudonym: string;
  currentStage: VolunteerStage;
  receiverConfirmationState: 'Receiver confirmation pending' | 'Partial confirmation' | 'Confirmed Received' | 'Pending';
  plannedPickup: string;
  plannedDelivery: string;
  notes: string;
}

interface RoleApplicationDto {
  applicationId: string;
  userId: string;
  roleCode: string;
  scope: string;
  status: string;
  createdAt: string;
  reason?: string | null;
  reviewNotes?: string | null;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
  fullName?: string | null;
  displayName?: string | null;
  district?: string | null;
  serviceArea?: string | null;
  availability?: string | null;
  specialization?: string | null;
  professionalDescription?: string | null;
}

interface RoleApplicationPage {
  items: RoleApplicationDto[];
  page: number;
  pageSize: number;
  totalCount: number;
}

interface IdentityDto {
  applicationId: string;
  status: string;
  frontUploaded: boolean;
  backUploaded: boolean;
  faceUploaded?: boolean;
}

interface AccountPage {
  items: { userId: string; accountStatus: string }[];
  page: number;
  pageSize: number;
  totalCount: number;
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
  private savedScrollPosition = 0;
  private lastTriggerElement: HTMLElement | null = null;

  // Primary Workspace Tab: Volunteer Approval (default) | Volunteer Assignments
  readonly activeTab = signal<VolunteerWorkspaceTab>('approval');
  readonly isLiveData = signal<boolean>(false);

  // =========================================================================
  // TAB 1: VOLUNTEER APPROVAL STATE
  // =========================================================================
  readonly approvalLoadState = signal<'loading' | 'error' | 'ready'>('loading');
  readonly approvalLoadError = signal<string | null>(null);
  readonly allVolunteers = signal<VolunteerApplicationRecord[]>([]);
  readonly accountStatuses = signal<Record<string, string>>({});

  readonly approvalTabFilter = signal<VolunteerApprovalFilter>('queue');
  readonly approvalSearch = signal<string>('');
  readonly selectedDistrict = signal<string>('all');
  readonly approvalSortColumn = signal<'id' | 'name' | 'district' | 'submittedOn' | 'status'>('submittedOn');
  readonly approvalSortDirection = signal<'asc' | 'desc'>('desc');
  readonly approvalPageSize = signal<number>(10);
  readonly approvalCurrentPage = signal<number>(1);

  readonly isVolunteerDetailView = signal<boolean>(false);
  readonly selectedVolunteerApplicationId = signal<string>('');

  // Identity & Review State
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

  // Derived Approval KPI Counts (never 0 while loading or errored)
  readonly totalVolunteersCount = computed<number | string>(() =>
    this.approvalLoadState() === 'ready' ? this.allVolunteers().length : '—'
  );
  readonly pendingApprovalCount = computed<number | string>(() =>
    this.approvalLoadState() === 'ready' ? this.allVolunteers().filter((v) => v.status === 'Pending').length : '—'
  );
  readonly approvedVolunteersCount = computed<number | string>(() =>
    this.approvalLoadState() === 'ready' ? this.allVolunteers().filter((v) => v.status === 'Approved').length : '—'
  );
  readonly rejectedApplicationsCount = computed<number | string>(() =>
    this.approvalLoadState() === 'ready' ? this.allVolunteers().filter((v) => v.status === 'Rejected').length : '—'
  );
  readonly withdrawnApplicationsCount = computed<number | string>(() =>
    this.approvalLoadState() === 'ready' ? this.allVolunteers().filter((v) => v.status === 'Withdrawn').length : '—'
  );

  // District filter options — only populated when backend data actually includes districts
  readonly districtOptions = computed(() =>
    [...new Set(this.allVolunteers().map((v) => v.district).filter((d) => d && d !== 'Not recorded' && d !== '—'))].sort((a, b) =>
      a.localeCompare(b)
    )
  );

  readonly hasActiveApprovalFilters = computed(
    () => !!this.approvalSearch().trim() || this.selectedDistrict() !== 'all' || this.approvalTabFilter() !== 'queue'
  );

  readonly filteredVolunteers = computed(() => {
    const tab = this.approvalTabFilter();
    const query = this.approvalSearch().trim().toLowerCase();
    const district = this.selectedDistrict();

    return this.allVolunteers().filter((v) => {
      if (tab === 'queue' && v.tabGroup !== 'queue') return false;
      if (tab === 'approved' && v.tabGroup !== 'approved') return false;
      if (tab === 'rejected' && v.tabGroup !== 'rejected') return false;
      if (tab === 'withdrawn' && v.tabGroup !== 'withdrawn') return false;

      if (district !== 'all' && v.district !== district) return false;

      if (query) {
        const matches =
          v.id.toLowerCase().includes(query) ||
          v.applicationId.toLowerCase().includes(query) ||
          v.name.toLowerCase().includes(query) ||
          v.district.toLowerCase().includes(query) ||
          v.skillsOrPreferences.toLowerCase().includes(query);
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

  readonly approvalTotalPages = computed(() => Math.max(1, Math.ceil(this.sortedVolunteers().length / this.approvalPageSize())));

  readonly paginatedVolunteers = computed(() => {
    const page = Math.min(this.approvalCurrentPage(), this.approvalTotalPages());
    const size = this.approvalPageSize();
    return this.sortedVolunteers().slice((page - 1) * size, page * size);
  });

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
  // TAB 2: VOLUNTEER ASSIGNMENTS STATE
  // =========================================================================
  readonly allAssignments = signal<VolunteerAssignment[]>([]);
  /** No administrator endpoint lists volunteer assignments; volunteer task APIs are volunteer-only. */
  readonly volunteerDataAvailable = computed(() => !this.isLiveData());

  readonly assignmentSearch = signal<string>('');
  readonly assignmentStageFilter = signal<string>('all');
  readonly assignmentSortColumn = signal<'id' | 'itemName' | 'totalQuantity' | 'district' | 'currentStage'>('id');
  readonly assignmentSortDirection = signal<'asc' | 'desc'>('asc');
  readonly assignmentPageSize = signal<number>(10);
  readonly assignmentCurrentPage = signal<number>(1);
  readonly isAssignmentDetailView = signal<boolean>(false);
  readonly selectedAssignmentId = signal<string>('');

  readonly totalAssignmentsCount = computed(() => (this.volunteerDataAvailable() ? this.allAssignments().length : null));
  readonly inProgressAssignmentsCount = computed(() =>
    !this.volunteerDataAvailable()
      ? null
      : this.allAssignments().filter((a) => a.currentStage === 'Assigned' || a.currentStage === 'Picked up' || a.currentStage === 'Delivered')
          .length
  );
  readonly pendingConfirmationAssignmentsCount = computed(() =>
    !this.volunteerDataAvailable()
      ? null
      : this.allAssignments().filter(
          (a) => a.receiverConfirmationState === 'Receiver confirmation pending' || a.receiverConfirmationState === 'Partial confirmation'
        ).length
  );
  readonly confirmedAssignmentsCount = computed(() =>
    !this.volunteerDataAvailable() ? null : this.allAssignments().filter((a) => a.currentStage === 'Receiver confirmed').length
  );

  readonly assignmentEmptyTitle = computed(() => {
    if (!this.volunteerDataAvailable()) return 'Volunteer assignments unavailable';
    return this.allAssignments().length === 0 ? 'No volunteer assignments available' : 'No volunteer assignments match your criteria';
  });
  readonly assignmentEmptyBody = computed(() => {
    if (!this.volunteerDataAvailable()) return 'The backend does not provide an administrator listing of volunteer assignments.';
    return this.allAssignments().length === 0
      ? 'There are currently no volunteer assignments recorded.'
      : 'Try adjusting your search query or assignment stage filter.';
  });

  readonly filteredAssignments = computed(() => {
    let list = this.allAssignments();
    const query = this.assignmentSearch().trim().toLowerCase();

    if (query) {
      list = list.filter(
        (a) =>
          a.id.toLowerCase().includes(query) ||
          a.linkedDonationId.toLowerCase().includes(query) ||
          a.itemName.toLowerCase().includes(query) ||
          a.district.toLowerCase().includes(query)
      );
    }

    const stage = this.assignmentStageFilter();
    if (stage !== 'all') {
      list = list.filter((a) => a.currentStage === stage);
    }

    return list;
  });

  readonly sortedAssignments = computed(() => {
    const list = [...this.filteredAssignments()];
    const col = this.assignmentSortColumn();
    const dir = this.assignmentSortDirection();

    return list.sort((a, b) => {
      if (col === 'id') {
        const numA = parseInt(a.id.replace(/\D/g, ''), 10) || 0;
        const numB = parseInt(b.id.replace(/\D/g, ''), 10) || 0;
        return dir === 'asc' ? numA - numB : numB - numA;
      }
      if (col === 'totalQuantity') {
        return dir === 'asc' ? a.totalQuantity - b.totalQuantity : b.totalQuantity - a.totalQuantity;
      }
      const valA = a[col] || '';
      const valB = b[col] || '';
      const cmp = valA.localeCompare(valB, undefined, { sensitivity: 'base' });
      return dir === 'asc' ? cmp : -cmp;
    });
  });

  readonly assignmentTotalPages = computed(() => Math.max(1, Math.ceil(this.sortedAssignments().length / this.assignmentPageSize())));

  readonly paginatedAssignments = computed(() => {
    const page = Math.min(this.assignmentCurrentPage(), this.assignmentTotalPages());
    const size = this.assignmentPageSize();
    return this.sortedAssignments().slice((page - 1) * size, page * size);
  });

  readonly selectedAssignment = computed(() => {
    const list = this.sortedAssignments();
    const id = this.selectedAssignmentId();
    return list.find((a) => a.id === id) ?? (list.length > 0 ? list[0] : null);
  });

  readonly currentAssignmentIndex = computed(() => {
    const list = this.sortedAssignments();
    const currentId = this.selectedAssignmentId();
    return list.findIndex((a) => a.id === currentId);
  });
  readonly canNavigatePreviousAssignment = computed(() => this.currentAssignmentIndex() > 0);
  readonly canNavigateNextAssignment = computed(() => {
    const idx = this.currentAssignmentIndex();
    return idx >= 0 && idx < this.sortedAssignments().length - 1;
  });

  readonly workflowStages: VolunteerStage[] = ['Proposed', 'Assigned', 'Picked up', 'Delivered', 'Receiver confirmed'];

  ngOnInit(): void {
    if (!this.api.available || !this.http) {
      if (!this.api.available) {
        // Demo mode fixtures for isolated UI tests only.
        this.approvalLoadState.set('ready');
        this.allVolunteers.set([
          {
            id: 'USR-VOL-101',
            applicationId: 'APP-VOL-101',
            name: 'Volunteer Applicant #101',
            district: 'Colombo',
            availability: 'Weekends',
            skillsOrPreferences: 'First Aid & Distribution',
            submittedOn: '2026-12-01T09:00:00Z',
            status: 'Pending',
            tabGroup: 'queue',
            reviewNotes: null,
            reviewedAt: null,
            reviewedBy: null,
          },
          {
            id: 'USR-VOL-102',
            applicationId: 'APP-VOL-102',
            name: 'Volunteer Applicant #102',
            district: 'Kandy',
            availability: 'Full-time',
            skillsOrPreferences: 'Logistics & Transport',
            submittedOn: '2026-12-02T10:30:00Z',
            status: 'Approved',
            tabGroup: 'approved',
            reviewNotes: 'Verified',
            reviewedAt: '2026-12-03T08:00:00Z',
            reviewedBy: 'admin-1',
          },
          {
            id: 'USR-VOL-103',
            applicationId: 'APP-VOL-103',
            name: 'Volunteer Applicant #103',
            district: 'Galle',
            availability: 'Evenings',
            skillsOrPreferences: 'Medical Support',
            submittedOn: '2026-12-03T11:15:00Z',
            status: 'Rejected',
            tabGroup: 'rejected',
            reviewNotes: 'Incomplete ID submission',
            reviewedAt: '2026-12-04T09:00:00Z',
            reviewedBy: 'admin-1',
          },
        ]);
        this.allAssignments.set([
          {
            id: 'ASG-3078',
            linkedDonationId: 'DON-2041',
            itemName: 'Dry Ration Food Packs',
            totalQuantity: 40,
            confirmedReceivedQuantity: 0,
            unit: 'packs',
            district: 'Colombo',
            targetDestination: 'Shelter A - Colombo',
            volunteerTeamPseudonym: 'Volunteer Team #04',
            currentStage: 'Delivered',
            receiverConfirmationState: 'Receiver confirmation pending',
            plannedPickup: '2026-11-24',
            plannedDelivery: '2026-11-24',
            notes: 'Demo fixture',
          },
          {
            id: 'ASG-3079',
            linkedDonationId: 'DON-2042',
            itemName: 'Drinking Water',
            totalQuantity: 100,
            confirmedReceivedQuantity: 60,
            unit: 'bottles',
            district: 'Galle',
            targetDestination: 'Galle Relief Hub',
            volunteerTeamPseudonym: 'Volunteer Team #02',
            currentStage: 'Delivered',
            receiverConfirmationState: 'Partial confirmation',
            plannedPickup: '2026-11-25',
            plannedDelivery: '2026-11-25',
            notes: 'Demo fixture',
          },
          {
            id: 'ASG-3080',
            linkedDonationId: 'DON-2043',
            itemName: 'First Aid Medicine Packs',
            totalQuantity: 25,
            confirmedReceivedQuantity: 25,
            unit: 'packs',
            district: 'Kandy',
            targetDestination: 'Peradeniya Community Health Post',
            volunteerTeamPseudonym: 'Volunteer Team #06',
            currentStage: 'Receiver confirmed',
            receiverConfirmationState: 'Confirmed Received',
            plannedPickup: '2026-11-26',
            plannedDelivery: '2026-11-26',
            notes: 'Demo fixture',
          },
          {
            id: 'ASG-3081',
            linkedDonationId: 'DON-2044',
            itemName: 'Blankets',
            totalQuantity: 50,
            confirmedReceivedQuantity: 50,
            unit: 'pieces',
            district: 'Jaffna',
            targetDestination: 'Jaffna Relief Hub',
            volunteerTeamPseudonym: 'Volunteer Team #07',
            currentStage: 'Assigned',
            receiverConfirmationState: 'Receiver confirmation pending',
            plannedPickup: '2026-11-27',
            plannedDelivery: '2026-11-28',
            notes: 'Demo fixture',
          },
        ]);
      } else {
        this.isLiveData.set(true);
        this.approvalLoadState.set('error');
        this.approvalLoadError.set('Volunteer registration service is unavailable.');
      }
      return;
    }

    this.isLiveData.set(true);
    this.loadVolunteers();
  }

  ngOnDestroy(): void {
    this.detailRequest?.unsubscribe();
    this.documentRequest?.unsubscribe();
    this.clearDocuments();
  }

  loadVolunteers(): void {
    if (!this.api.available || !this.http) {
      this.approvalLoadState.set('error');
      this.approvalLoadError.set('Volunteer registration service is unavailable.');
      return;
    }

    this.approvalLoadState.set('loading');
    this.approvalLoadError.set(null);

    const accountPage = (n: number) =>
      this.http!.get<AccountPage>(`${API_BASE}/admin/accounts`, { params: { page: String(n), pageSize: '100' } }).pipe(
        timeout({ first: 12000 })
      );
    accountPage(1)
      .pipe(
        expand((p) => (p.page * p.pageSize < p.totalCount && p.items.length ? accountPage(p.page + 1) : EMPTY)),
        reduce((items, p) => [...items, ...p.items], [] as AccountPage['items']),
        catchError(() => of([] as AccountPage['items']))
      )
      .subscribe((items) => this.accountStatuses.set(Object.fromEntries(items.map((item) => [item.userId, item.accountStatus]))));

    let expectedTotal: number | null = null;
    const page = (n: number) =>
      this.http!
        .get<RoleApplicationPage>(`${API_BASE}/admin/role-applications`, {
          params: { roleCode: 'volunteer', page: String(n), pageSize: '100' },
        })
        .pipe(
          timeout({ first: 12000 }),
          tap((p) => {
            if (
              !Array.isArray(p?.items) ||
              p.page !== n ||
              !Number.isInteger(p.pageSize) ||
              p.pageSize < 1 ||
              !Number.isInteger(p.totalCount) ||
              p.totalCount < 0 ||
              (expectedTotal !== null && p.totalCount !== expectedTotal) ||
              (!p.items.length && (n - 1) * p.pageSize < p.totalCount)
            ) {
              throw new Error('Invalid volunteer application page');
            }
            expectedTotal = p.totalCount;
          })
        );

    page(1)
      .pipe(
        expand((p) => (p.page * p.pageSize < p.totalCount && p.items.length ? page(p.page + 1) : EMPTY)),
        reduce((items, p) => [...items, ...p.items], [] as RoleApplicationDto[])
      )
      .subscribe({
        next: (applications) => {
          if (applications.length !== expectedTotal) {
            this.allVolunteers.set([]);
            this.approvalLoadError.set('Volunteer application list could not be verified.');
            this.approvalLoadState.set('error');
            return;
          }
          const mapped = applications
            .filter((a) => a.roleCode === 'volunteer')
            .map((a): VolunteerApplicationRecord => {
              const tabGroup: VolunteerApplicationRecord['tabGroup'] =
                a.status === 'Pending'
                  ? 'queue'
                  : a.status === 'Approved'
                    ? 'approved'
                    : a.status === 'Rejected'
                      ? 'rejected'
                      : a.status === 'Withdrawn'
                        ? 'withdrawn'
                        : 'other';
              return {
                id: a.userId,
                applicationId: a.applicationId,
                name: a.fullName?.trim() || a.displayName?.trim() || '—',
                district: a.district?.trim() || a.serviceArea?.trim() || 'Not recorded',
                availability: a.availability?.trim() || 'Not recorded',
                skillsOrPreferences: a.specialization?.trim() || a.professionalDescription?.trim() || a.reason?.trim() || 'Not recorded',
                submittedOn: a.createdAt,
                status: a.status,
                tabGroup,
                reviewNotes: a.reviewNotes ?? null,
                reviewedAt: a.reviewedAt ?? null,
                reviewedBy: a.reviewedBy ?? null,
              };
            });
          this.allVolunteers.set(mapped);
          this.approvalLoadState.set('ready');
        },
        error: (error: unknown) => {
          this.allVolunteers.set([]);
          this.approvalLoadError.set(describeAdminHttpError(error, 'load volunteer registrations'));
          this.approvalLoadState.set('error');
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
  }

  onApprovalSearch(event: Event): void {
    this.approvalSearch.set((event.target as HTMLInputElement).value);
    this.approvalCurrentPage.set(1);
  }

  onDistrictChange(event: Event): void {
    this.selectedDistrict.set((event.target as HTMLSelectElement).value);
    this.approvalCurrentPage.set(1);
  }

  clearApprovalFilters(): void {
    this.approvalSearch.set('');
    this.selectedDistrict.set('all');
    this.approvalTabFilter.set('queue');
    this.approvalCurrentPage.set(1);
  }

  toggleApprovalSort(column: 'id' | 'name' | 'district' | 'submittedOn' | 'status'): void {
    if (this.approvalSortColumn() === column) {
      this.approvalSortDirection.set(this.approvalSortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.approvalSortColumn.set(column);
      this.approvalSortDirection.set('asc');
    }
    this.approvalCurrentPage.set(1);
  }

  onApprovalPageSizeChange(event: Event): void {
    this.approvalPageSize.set(Number((event.target as HTMLSelectElement).value));
    this.approvalCurrentPage.set(1);
  }

  prevApprovalPage(): void {
    if (this.approvalCurrentPage() > 1) this.approvalCurrentPage.update((p) => p - 1);
  }

  nextApprovalPage(): void {
    if (this.approvalCurrentPage() < this.approvalTotalPages()) this.approvalCurrentPage.update((p) => p + 1);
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
  // VOLUNTEER ASSIGNMENTS METHODS
  // =========================================================================
  isStageCompletedOrActive(currentStage: VolunteerStage, checkStage: VolunteerStage): boolean {
    const stageOrder: Record<VolunteerStage, number> = {
      Proposed: 1,
      Assigned: 2,
      'Picked up': 3,
      Delivered: 4,
      'Receiver confirmed': 5,
    };
    return stageOrder[currentStage] >= stageOrder[checkStage];
  }

  isStageCompleted(currentStage: VolunteerStage, checkStage: VolunteerStage): boolean {
    const stageOrder: Record<VolunteerStage, number> = {
      Proposed: 1,
      Assigned: 2,
      'Picked up': 3,
      Delivered: 4,
      'Receiver confirmed': 5,
    };
    return stageOrder[currentStage] > stageOrder[checkStage];
  }

  toggleAssignmentSort(column: 'id' | 'itemName' | 'totalQuantity' | 'district' | 'currentStage'): void {
    if (this.assignmentSortColumn() === column) {
      this.assignmentSortDirection.set(this.assignmentSortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.assignmentSortColumn.set(column);
      this.assignmentSortDirection.set('asc');
    }
    this.assignmentCurrentPage.set(1);
  }

  onAssignmentSearch(event: Event): void {
    this.assignmentSearch.set((event.target as HTMLInputElement).value);
    this.assignmentCurrentPage.set(1);
  }

  onAssignmentStageFilter(event: Event): void {
    this.assignmentStageFilter.set((event.target as HTMLSelectElement).value);
    this.assignmentCurrentPage.set(1);
  }

  clearAssignmentFilters(): void {
    this.assignmentSearch.set('');
    this.assignmentStageFilter.set('all');
    this.assignmentCurrentPage.set(1);
  }

  onAssignmentPageSizeChange(event: Event): void {
    this.assignmentPageSize.set(Number((event.target as HTMLSelectElement).value));
    this.assignmentCurrentPage.set(1);
  }

  prevAssignmentPage(): void {
    if (this.assignmentCurrentPage() > 1) this.assignmentCurrentPage.update((p) => p - 1);
  }

  nextAssignmentPage(): void {
    if (this.assignmentCurrentPage() < this.assignmentTotalPages()) this.assignmentCurrentPage.update((p) => p + 1);
  }

  openAssignmentDetails(id: string, triggerBtn?: HTMLElement | EventTarget | null): void {
    if (typeof window !== 'undefined') {
      this.savedScrollPosition = window.scrollY;
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    if (triggerBtn instanceof HTMLElement) {
      this.lastTriggerElement = triggerBtn;
    }
    this.selectedAssignmentId.set(id);
    this.isAssignmentDetailView.set(true);

    setTimeout(() => {
      const heading = document.getElementById('assignment-details-heading');
      if (heading) heading.focus();
    }, 50);
  }

  backToAssignmentsList(): void {
    this.isAssignmentDetailView.set(false);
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
    if (idx > 0) this.selectedAssignmentId.set(list[idx - 1].id);
  }

  selectNextAssignment(): void {
    const list = this.sortedAssignments();
    const idx = this.currentAssignmentIndex();
    if (idx >= 0 && idx < list.length - 1) this.selectedAssignmentId.set(list[idx + 1].id);
  }
}
