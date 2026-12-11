import { Component, computed, effect, signal, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EMPTY, expand, forkJoin, of, reduce, Subscription } from 'rxjs';
import { catchError, switchMap, tap, timeout } from 'rxjs/operators';
import { UsersApprovalsService } from './users-approvals.service';
import { describeAdminHttpError } from '../../../core/services/admin-http-error';

export type PlatformWorkflow = 'NearFix' | 'RescueLink LK' | '—';
export type AccountStatus = string;
export type ReviewStatus = 'Pending' | 'Under Review' | 'Approved' | 'Rejected' | 'Withdrawn' | 'No Pending Change' | '—';

export interface SyntheticReviewHistoryEntry {
  timestamp: string;
  reviewerId: string;
  actionNote: string;
}

export interface UserApprovalAccount {
  id: string;
  applicationId?: string;
  workflow: PlatformWorkflow;
  currentRole: string;
  requestedRole: string | null;
  accountStatus: AccountStatus;
  reviewStatus: ReviewStatus;
  submissionDate: string;
  requestReason: string;
  reviewHistory: SyntheticReviewHistoryEntry[];
}

interface Application { applicationId: string; userId: string; roleCode: string; scope: string; reason: string; status: ReviewStatus; createdAt: string; reviewNotes: string | null; reviewedAt: string | null; reviewedBy: string | null; }
interface ApplicationPage { items: Application[]; page: number; pageSize: number; totalCount: number; }
interface AssignedRole { roleCode: string; scope: string; }
interface Account { userId: string; accountStatus: string; roles: AssignedRole[]; }
interface AccountPage { items: Account[]; page: number; pageSize: number; totalCount: number; }
interface GuestAccount {
  guestId: string;
  createdAtUtc: string;
  usedRequests: number;
  maximumRequests: number;
  remainingRequests: number;
  agreementVersion: string | null;
  agreementAcceptedAtUtc: string | null;
  convertedUserId: string | null;
  convertedAtUtc: string | null;
  hasActiveSession: boolean;
}
interface GuestAccountPage { items: GuestAccount[]; page: number; pageSize: number; totalCount: number; }

@Component({
  selector: 'app-users-approvals',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './users-approvals.component.html',
  styleUrl: './users-approvals.component.css',
})
export class UsersApprovalsComponent implements OnInit {
  private readonly api = inject(UsersApprovalsService);
  readonly totalAccountsCount = signal<number | string>('...');
  readonly pendingApprovalsCount = signal<number | string>('...');
  /** The backend has no "Under Review" application status. */
  readonly underReviewCount = signal<string>('Not available');
  readonly actionBusy = signal(false);
  readonly actionError = signal<string | null>(null);
  readonly roleChangeRequestsCount = signal<number | string>('...');
  readonly directoryState = signal<'loading' | 'error' | 'ready'>('loading');
  readonly guestAccounts = signal<GuestAccount[]>([]);
  readonly guestDirectoryState = signal<'loading' | 'error' | 'ready'>('loading');

  ngOnInit(): void {
    this.api.summary().pipe(
      timeout({ first: 12000 }), catchError(() => of(null)),
    ).subscribe(result => this.totalAccountsCount.set(result && Number.isFinite(result.totalUsers) ? result.totalUsers : '—'));
    this.api.guests<GuestAccountPage>(1, 100).pipe(
      timeout({ first: 12000 }),
      catchError(() => of(null)),
    ).subscribe(result => {
      if (!result || !Array.isArray(result.items)) {
        this.guestDirectoryState.set('error');
        return;
      }
      this.guestAccounts.set(result.items);
      this.guestDirectoryState.set('ready');
    });
    this.api.applications<ApplicationPage>(1, 1, 'Pending').pipe(timeout({ first: 12000 }), catchError(() => of(null)))
      .subscribe(result => this.pendingApprovalsCount.set(result && Number.isFinite(result.totalCount) ? result.totalCount : '—'));

    const page = (number: number) => this.api.applications<ApplicationPage>(number, 100).pipe(
      timeout({ first: 12000 }),
      tap(result => {
        if (!Array.isArray(result?.items) || result.page !== number || !Number.isInteger(result.pageSize) || result.pageSize < 1 || !Number.isInteger(result.totalCount) || result.totalCount < 0) throw new Error('Invalid application page');
        if (number === 1) this.roleChangeRequestsCount.set(result.totalCount);
      }),
    );
    const applications$ = page(1).pipe(
      expand(result => result.page * result.pageSize < result.totalCount && result.items.length > 0 ? page(result.page + 1) : EMPTY),
      reduce((pages, result) => [...pages, result], [] as ApplicationPage[]),
      catchError(() => { if (this.roleChangeRequestsCount() === '...') this.roleChangeRequestsCount.set('—'); return of(null); }),
    );
    const accountPage = (number: number) => this.api.accounts<AccountPage>(number, 100).pipe(
      timeout({ first: 12000 }),
      tap(result => {
        if (!Array.isArray(result?.items) || result.page !== number || !Number.isInteger(result.pageSize) || result.pageSize < 1 || !Number.isInteger(result.totalCount) || result.totalCount < 0) throw new Error('Invalid account page');
      }),
    );
    const accounts$ = accountPage(1).pipe(
      expand(result => result.page * result.pageSize < result.totalCount && result.items.length > 0 ? accountPage(result.page + 1) : EMPTY),
      reduce((pages, result) => [...pages, result], [] as AccountPage[]),
      catchError(() => of(null)),
    );
    forkJoin({ applications: applications$, accounts: accounts$ }).subscribe(({ applications: pages, accounts }) => {
      const validApplications = !!pages?.length && Number.isFinite(pages[0].totalCount) && pages.reduce((n, p) => n + p.items.length, 0) >= pages[0].totalCount;
      if (!accounts?.length || !Number.isFinite(accounts[0].totalCount) || accounts.reduce((n, p) => n + p.items.length, 0) < accounts[0].totalCount) {
        this.directoryState.set('error'); return;
      }
      const byUser = new Map<string, Application>();
      for (const application of validApplications ? pages!.flatMap(p => p.items) : []) {
        const existing = byUser.get(application.userId);
        if (!existing || (application.status === 'Pending' && existing.status !== 'Pending')) byUser.set(application.userId, application);
      }
      this.allAccounts.set(accounts.flatMap(p => p.items).map(account => {
        const application = byUser.get(account.userId);
        const scopes = [...new Set(account.roles.map(role => role.scope).filter(scope => scope === 'nearfix' || scope === 'rescuelink'))];
        const scope = application?.scope ?? (scopes.length === 1 ? scopes[0] : undefined);
        return {
          id: account.userId,
          applicationId: application?.applicationId,
          workflow: scope === 'nearfix' ? 'NearFix' : scope === 'rescuelink' ? 'RescueLink LK' : '—',
          currentRole: account.roles.map(role => `${role.roleCode} (${role.scope})`).join(', ') || '—',
          requestedRole: application?.roleCode ?? (validApplications ? null : '—'),
          accountStatus: account.accountStatus ? account.accountStatus[0].toUpperCase() + account.accountStatus.slice(1) : '—',
          reviewStatus: application?.status ?? (validApplications ? 'No Pending Change' : '—'),
          submissionDate: application?.createdAt ?? '—',
          requestReason: application?.reason ?? '—',
          reviewHistory: application?.reviewedAt && application.reviewedBy ? [{ timestamp: application.reviewedAt, reviewerId: `Admin …${application.reviewedBy.replace(/-/g, '').slice(-8)}`, actionNote: application.reviewNotes || application.status }] : [],
        };
      }));
      this.directoryState.set('ready');
    });
  }
  // Full-Page Detail View State
  readonly isDetailView = signal<boolean>(false);
  readonly isDetailDialogOpen = computed(() => this.isDetailView());

  private savedScrollPosition = 0;
  private lastTriggerElement: HTMLElement | null = null;

  // Volunteer identity photos (NIC front/back and live face photo) for the open application.
  readonly identityPhotos = signal<{ front: string | null; back: string | null; face: string | null }>({ front: null, back: null, face: null });
  readonly identityPhotoMessage = signal<string>('');
  private identityFor: string | null = null;
  private identityRequest: Subscription | null = null;
  private readonly identityLoader = effect(() => {
    const account = this.selectedAccount();
    const open = this.isDetailView();
    const id = open && account?.requestedRole === 'volunteer' ? account.applicationId ?? null : null;
    if (id !== this.identityFor) {
      this.identityFor = id;
      this.loadIdentityPhotos(id);
    }
  });

  private clearIdentityPhotos(): void {
    const photos = this.identityPhotos();
    for (const url of [photos.front, photos.back, photos.face]) if (url) URL.revokeObjectURL(url);
    this.identityPhotos.set({ front: null, back: null, face: null });
  }

  private loadIdentityPhotos(applicationId: string | null): void {
    this.identityRequest?.unsubscribe();
    this.clearIdentityPhotos();
    this.identityPhotoMessage.set('');
    if (!applicationId) return;
    this.identityPhotoMessage.set('Loading identity photos…');
    this.identityRequest = this.api.identity(applicationId).pipe(
      timeout({ first: 12000 }),
      switchMap(identity => {
        if (identity.status !== 'Submitted' && identity.status !== 'Approved') return of(null);
        const photo = (side: string, exists: boolean) => exists
          ? this.api.identityImage(applicationId, side).pipe(timeout({ first: 12000 }), catchError(() => of(null)))
          : of(null);
        return forkJoin({ front: photo('front', identity.frontUploaded), back: photo('back', identity.backUploaded), face: photo('face', !!identity.faceUploaded) });
      }),
    ).subscribe({
      next: blobs => {
        if (!blobs) { this.identityPhotoMessage.set('No identity photos were submitted.'); return; }
        this.identityPhotos.set({
          front: blobs.front ? URL.createObjectURL(blobs.front) : null,
          back: blobs.back ? URL.createObjectURL(blobs.back) : null,
          face: blobs.face ? URL.createObjectURL(blobs.face) : null,
        });
        this.identityPhotoMessage.set('');
      },
      error: error => this.identityPhotoMessage.set(error?.status === 404 ? 'No identity photos were submitted.' : 'Identity photos unavailable.'),
    });
  }

  readonly allAccounts = signal<UserApprovalAccount[]>([]);

  // Filters & Search
  readonly searchAccountId = signal<string>('');
  readonly workflowFilter = signal<string>('all'); // 'all' | 'NearFix' | 'RescueLink LK'
  readonly reviewStatusFilter = signal<string>('all'); // 'all' | 'Pending' | 'Under Review' | 'Approved' | 'No Pending Change'
  readonly sortColumn = signal<'id' | 'workflow' | 'currentRole' | 'submissionDate' | 'reviewStatus'>('id');
  readonly sortDirection = signal<'asc' | 'desc'>('asc');

  // Selection
  readonly selectedAccountId = signal<string>('');

  readonly hasActiveFilters = computed(
    () => !!this.searchAccountId().trim() || this.workflowFilter() !== 'all' || this.reviewStatusFilter() !== 'all'
  );

  // Filtered Accounts
  readonly filteredAccounts = computed(() => {
    let list = this.allAccounts();
    const query = this.searchAccountId().trim().toLowerCase();

    if (query) {
      list = list.filter(
        (a) =>
          a.id.toLowerCase().includes(query) ||
          a.workflow.toLowerCase().includes(query) ||
          a.currentRole.toLowerCase().includes(query) ||
          (a.requestedRole && a.requestedRole.toLowerCase().includes(query)) ||
          a.requestReason.toLowerCase().includes(query)
      );
    }

    const workflow = this.workflowFilter();
    if (workflow !== 'all') {
      list = list.filter((a) => a.workflow === workflow);
    }

    const status = this.reviewStatusFilter();
    if (status !== 'all') {
      list = list.filter((a) => a.reviewStatus === status);
    }

    return list;
  });

  // Sorted Accounts
  readonly sortedAccounts = computed(() => {
    const list = [...this.filteredAccounts()];
    const col = this.sortColumn();
    const dir = this.sortDirection();

    return list.sort((a, b) => {
      if (col === 'id') {
        const cmp = a.id.localeCompare(b.id);
        return dir === 'asc' ? cmp : -cmp;
      }
      const valA = a[col] || '';
      const valB = b[col] || '';
      const cmp = valA.localeCompare(valB, undefined, { sensitivity: 'base' });
      return dir === 'asc' ? cmp : -cmp;
    });
  });

  // Selected Account Record
  readonly selectedAccount = computed(() => {
    const list = this.sortedAccounts();
    const id = this.selectedAccountId();
    const found = list.find((a) => a.id === id);
    if (found) {
      return found;
    }
    return list.length > 0 ? list[0] : null;
  });

  readonly currentRecordIndex = computed(() => {
    const list = this.sortedAccounts();
    const currentId = this.selectedAccountId();
    return list.findIndex((a) => a.id === currentId);
  });
  readonly canNavigatePrevious = computed(() => this.currentRecordIndex() > 0);
  readonly canNavigateNext = computed(() => {
    const idx = this.currentRecordIndex();
    const list = this.sortedAccounts();
    return idx >= 0 && idx < list.length - 1;
  });

  toggleSort(column: 'id' | 'workflow' | 'currentRole' | 'submissionDate' | 'reviewStatus'): void {
    if (this.sortColumn() === column) {
      this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortColumn.set(column);
      this.sortDirection.set('asc');
    }
  }

  // User Actions
  openDetails(id: string, triggerBtn?: HTMLElement | EventTarget | null): void {
    this.actionError.set(null);
    if (typeof window !== 'undefined') {
      this.savedScrollPosition = window.scrollY;
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    if (triggerBtn instanceof HTMLElement) {
      this.lastTriggerElement = triggerBtn;
    }
    this.selectedAccountId.set(id);
    this.isDetailView.set(true);

    setTimeout(() => {
      const heading = document.getElementById('account-details-heading');
      if (heading) {
        heading.focus();
      }
    }, 50);
  }

  backToList(): void {
    this.isDetailView.set(false);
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

  selectPrevious(): void {
    const list = this.sortedAccounts();
    const currentId = this.selectedAccountId();
    const idx = list.findIndex(a => a.id === currentId);
    if (idx > 0) {
      this.selectedAccountId.set(list[idx - 1].id);
    }
  }

  selectNext(): void {
    const list = this.sortedAccounts();
    const currentId = this.selectedAccountId();
    const idx = list.findIndex(a => a.id === currentId);
    if (idx >= 0 && idx < list.length - 1) {
      this.selectedAccountId.set(list[idx + 1].id);
    }
  }

  selectAccount(id: string): void {
    this.openDetails(id);
  }

  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.searchAccountId.set(target.value);
  }

  onWorkflowFilterChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.workflowFilter.set(target.value);
  }

  onReviewStatusFilterChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.reviewStatusFilter.set(target.value);
  }

  approveSelected(reviewNotes = ''): void {
    const account = this.selectedAccount();
    if (!account?.applicationId || this.actionBusy()) return;
    this.actionBusy.set(true);
    this.actionError.set(null);
    this.api.approveApplication(account.applicationId, reviewNotes || undefined).subscribe({
      next: () => { this.actionBusy.set(false); this.ngOnInit(); },
      error: (error: unknown) => { this.actionBusy.set(false); this.actionError.set(describeAdminHttpError(error, 'approve this application')); },
    });
  }

  promptRejectSelected(): void {
    if (typeof window === 'undefined') return;
    const reason = window.prompt('Rejection reason');
    if (reason?.trim()) this.rejectSelected(reason);
  }

  rejectSelected(reviewNotes: string): void {
    const account = this.selectedAccount();
    if (!account?.applicationId || !reviewNotes.trim() || this.actionBusy()) return;
    this.actionBusy.set(true);
    this.actionError.set(null);
    this.api.rejectApplication(account.applicationId, reviewNotes.trim()).subscribe({
      next: () => { this.actionBusy.set(false); this.ngOnInit(); },
      error: (error: unknown) => { this.actionBusy.set(false); this.actionError.set(describeAdminHttpError(error, 'reject this application')); },
    });
  }

  clearFilters(): void {
    this.searchAccountId.set('');
    this.workflowFilter.set('all');
    this.reviewStatusFilter.set('all');
  }
}
