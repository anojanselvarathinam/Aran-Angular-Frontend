import { Component, computed, signal, inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { EMPTY, expand, reduce, timeout, forkJoin, catchError, of, Subscription, tap, switchMap } from 'rxjs';
import { API_BASE } from '../../../core/config/api.config';
import { describeAdminHttpError } from '../../../core/services/admin-http-error';
import { ToastService } from '../../../core/services/toast.service';


export type ProviderTabFilter = 'all' | 'queue' | 'verified' | 're-verification';

export interface EvidenceCheck {
  id: string;
  name: string;
  status: 'Complete' | 'Under Review' | 'Action Needed';
  details: string;
}

export interface ServiceProvider {
  id: string;
  name: string;
  category: string;
  declaredArea: string;
  availability: string;
  submittedOn: string;
  status: string;
  tabGroup: 'queue' | 'verified' | 're-verification';
  evidenceChecks: EvidenceCheck[];
  applicationId: string;
  experience: number | null;
  description: string | null;
  phone: string;
  email: string;
}

interface ProviderApplication { applicationId: string; userId: string; roleCode: string; scope: string; status: string; createdAt: string; specialization: string | null; experienceYears: number | null; serviceArea: string | null; professionalDescription: string | null; applicantName?: string | null; applicantMobile?: string | null; applicantEmail?: string | null; }
interface Page { items: ProviderApplication[]; page: number; pageSize: number; totalCount: number; }
interface Identity { applicationId: string; status: string; frontUploaded: boolean; backUploaded: boolean; }
interface AccountPage { items: {userId: string; accountStatus: string}[]; page: number; pageSize: number; totalCount: number; }
/** AdminProvider from GET /api/admin/nearfix/providers. Only non-contact fields are read. */
interface AdminProviderRow { providerId: string; userId: string; displayName: string; isActive: boolean; verificationStatus: string; isAvailable: boolean; }
interface ProviderPage { items: AdminProviderRow[]; page: number; pageSize: number; totalCount: number; }

@Component({
  selector: 'app-service-providers',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './service-providers.component.html',
  styleUrl: './service-providers.component.css',
})
export class ServiceProvidersComponent implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private detailRequest?: Subscription;
  private documentRequest?: Subscription;
  readonly loadState = signal<'loading' | 'error' | 'ready'>('loading');
  readonly totalRegisteredProviders = signal<number | string>('—');
  readonly totalVerifiedProviders = signal<number | string>('—');
  readonly identity = signal<Identity | null>(null);
  readonly identityMessage = signal('');
  readonly frontUrl = signal<string | null>(null);
  readonly backUrl = signal<string | null>(null);
  readonly busy = signal(false);
  readonly reviewReason = signal('');
  readonly accountStatuses = signal<Record<string, string>>({});
  /** Pending NearFix provider applications (the verification queue). */
  readonly providers = signal<ServiceProvider[]>([]);
  /** Verified providers, read-only; they have no application to review here. */
  readonly verifiedProviders = signal<ServiceProvider[]>([]);
  readonly verifiedState = signal<'loading' | 'error' | 'ready'>('loading');
  readonly allProviders = computed(() => [...this.providers(), ...this.verifiedProviders()]);
  /** Specializations present in the loaded applications, for the category filter. */
  readonly categoryOptions = computed(() =>
    [...new Set(this.allProviders().map((p) => p.category).filter((c) => c !== '—'))].sort((a, b) => a.localeCompare(b)));

  ngOnInit(): void { this.loadProviders(); }
  ngOnDestroy(): void { this.detailRequest?.unsubscribe(); this.documentRequest?.unsubscribe(); this.clearDocuments(); }

  private loadProviders(): void {
    this.loadState.set('loading');
    this.loadVerifiedProviders();
    const accountPage = (n: number) => this.http.get<AccountPage>(`${API_BASE}/admin/accounts`, {params: {page: String(n), pageSize: '100'}}).pipe(timeout({first: 12000}));
    accountPage(1).pipe(
      expand(p => p.page * p.pageSize < p.totalCount && p.items.length ? accountPage(p.page + 1) : EMPTY),
      reduce((items, p) => [...items, ...p.items], [] as AccountPage['items']),
      catchError(() => of([] as AccountPage['items'])),
    ).subscribe(items => this.accountStatuses.set(Object.fromEntries(items.map(item => [item.userId, item.accountStatus]))));
    this.http.get<{totalProviders: number; verifiedProviders: number}>(`${API_BASE}/admin/nearfix/dashboard/summary`).pipe(timeout({first: 12000}), catchError(() => of(null))).subscribe(result => {
      this.totalRegisteredProviders.set(result && Number.isFinite(result.totalProviders) ? result.totalProviders : '—');
      this.totalVerifiedProviders.set(result && Number.isFinite(result.verifiedProviders) ? result.verifiedProviders : '—');
    });
    let expectedTotal: number | null = null;
    const page = (n: number) => this.http.get<Page>(`${API_BASE}/admin/role-applications`, {params: {roleCode: 'service_provider', status: 'Pending', page: String(n), pageSize: '100'}}).pipe(timeout({first: 12000}), tap(p => {
      if (!Array.isArray(p?.items) || p.page !== n || !Number.isInteger(p.pageSize) || p.pageSize < 1 || !Number.isInteger(p.totalCount) || p.totalCount < 0 || (expectedTotal !== null && p.totalCount !== expectedTotal) || (!p.items.length && (n - 1) * p.pageSize < p.totalCount)) throw new Error('Invalid application page');
      expectedTotal = p.totalCount;
    }));
    page(1).pipe(
      expand(p => p.page * p.pageSize < p.totalCount && p.items.length ? page(p.page + 1) : EMPTY),
      reduce((items, p) => [...items, ...p.items], [] as ProviderApplication[]),
    ).subscribe({
      next: applications => {
        if (applications.length !== expectedTotal) { this.loadState.set('error'); return; }
        this.providers.set(applications.filter(a => a.scope === 'nearfix' && a.status === 'Pending').map(a => ({
          id: a.userId, applicationId: a.applicationId, name: a.applicantName || '—', phone: a.applicantMobile || '—', email: a.applicantEmail || '—', category: a.specialization ?? '—', declaredArea: a.serviceArea ?? '—',
          availability: '—', submittedOn: a.createdAt, status: a.status, tabGroup: 'queue' as const,
          experience: a.experienceYears, description: a.professionalDescription, evidenceChecks: [
            {id: 'nic-front', name: 'NIC (Front)', status: 'Under Review', details: 'See identity status below.'},
            {id: 'nic-back', name: 'NIC (Back)', status: 'Under Review', details: 'See identity status below.'},
            {id: 'service-cert', name: 'Experience', status: a.experienceYears == null ? 'Action Needed' : 'Complete', details: a.experienceYears == null ? 'Unavailable' : `${a.experienceYears} years`},
            {id: 'work-sample', name: 'Professional description', status: a.professionalDescription ? 'Complete' : 'Action Needed', details: a.professionalDescription ?? 'Unavailable'},
          ],
        })));
        this.loadState.set('ready');
      },
      error: () => this.loadState.set('error'),
    });
  }

  private loadVerifiedProviders(): void {
    this.verifiedState.set('loading');
    let expected: number | null = null;
    const page = (n: number) => this.http.get<ProviderPage>(`${API_BASE}/admin/nearfix/providers`, {params: {type: 'Verified', page: String(n), pageSize: '100'}}).pipe(timeout({first: 12000}), tap(p => {
      if (!Array.isArray(p?.items) || p.page !== n || !Number.isInteger(p.totalCount) || p.totalCount < 0) throw new Error('Invalid provider page');
      expected = p.totalCount;
    }));
    page(1).pipe(
      expand(p => p.page * p.pageSize < p.totalCount && p.items.length ? page(p.page + 1) : EMPTY),
      reduce((items, p) => [...items, ...p.items], [] as AdminProviderRow[]),
    ).subscribe({
      next: rows => {
        if (rows.length !== expected) { this.verifiedState.set('error'); return; }
        this.verifiedProviders.set(rows.map(r => ({
          id: r.userId, applicationId: '', name: r.displayName || '—', phone: '—', email: '—', category: '—', declaredArea: '—',
          availability: r.isActive ? (r.isAvailable ? 'Available' : 'Unavailable') : 'Inactive',
          submittedOn: '—', status: r.verificationStatus, tabGroup: 'verified' as const,
          experience: null, description: null, evidenceChecks: [],
        })));
        this.verifiedState.set('ready');
        this.fillVerifiedDetails();
      },
      error: () => this.verifiedState.set('error'),
    });
  }

  /** Verified rows carry no contact/application details; fill them from the approved application. */
  private fillVerifiedDetails(): void {
    if (!this.verifiedProviders().length) return;
    this.http.get<Page>(`${API_BASE}/admin/role-applications`, {params: {roleCode: 'service_provider', status: 'Approved', page: '1', pageSize: '100'}})
      .pipe(timeout({first: 60000}), catchError(() => of(null))).subscribe(page => {
        const latest = new Map<string, ProviderApplication>();
        for (const a of page?.items ?? []) {
          if (a.scope !== 'nearfix') continue;
          const seen = latest.get(a.userId);
          if (!seen || Date.parse(a.createdAt) > Date.parse(seen.createdAt)) latest.set(a.userId, a);
        }
        if (!latest.size) return;
        this.verifiedProviders.update(rows => rows.map(r => {
          const a = latest.get(r.id);
          return !a ? r : {...r,
            name: r.name !== '—' ? r.name : (a.applicantName || '—'), phone: a.applicantMobile || '—', email: a.applicantEmail || '—',
            category: a.specialization ?? '—', declaredArea: a.serviceArea ?? '—', submittedOn: a.createdAt,
            experience: a.experienceYears, description: a.professionalDescription, evidenceChecks: [
              {id: 'service-cert', name: 'Experience', status: a.experienceYears == null ? 'Action Needed' : 'Complete', details: a.experienceYears == null ? 'Unavailable' : `${a.experienceYears} years`},
              {id: 'work-sample', name: 'Professional description', status: a.professionalDescription ? 'Complete' : 'Action Needed', details: a.professionalDescription ?? 'Unavailable'},
            ]};
        }));
      });
  }

  private clearDocuments(): void {
    for (const url of [this.frontUrl(), this.backUrl()]) if (url) URL.revokeObjectURL(url);
    this.frontUrl.set(null); this.backUrl.set(null);
  }

  private loadIdentity(provider: ServiceProvider): void {
    this.detailRequest?.unsubscribe(); this.documentRequest?.unsubscribe(); this.clearDocuments(); this.identity.set(null); this.reviewReason.set(''); this.identityMessage.set('Loading identity status…');
    if (!provider.applicationId) { this.identityMessage.set('Verified provider: there is no pending application or identity submission to review here.'); return; }
    this.detailRequest = this.http.get<Identity>(`${API_BASE}/admin/role-applications/${provider.applicationId}/identity`).pipe(timeout({first: 60000})).subscribe({
      next: identity => {
        if (identity.applicationId !== provider.applicationId) { this.identityMessage.set('Identity response does not match this application.'); return; }
        this.identity.set(identity); this.identityMessage.set(`Identity: ${identity.status}`);
        if (identity.status !== 'Submitted' && identity.status !== 'Approved') return;
        const document = (side: string, exists: boolean) => exists ? this.http.get(`${API_BASE}/admin/role-applications/${provider.applicationId}/identity/${side}`, {responseType: 'blob'}).pipe(timeout({first: 45000}), catchError(() => of(null))) : of(null);
        this.documentRequest = forkJoin({front: document('front', identity.frontUploaded), back: document('back', identity.backUploaded)}).subscribe(({front, back}) => {
          if (front) this.frontUrl.set(URL.createObjectURL(front));
          if (back) this.backUrl.set(URL.createObjectURL(back));
          if (!front || !back) this.identityMessage.set(`Identity: ${identity.status}. Documents unavailable.`);
        });
      },
      // NIC photos are optional, so a missing or unreadable identity case never blocks approval.
      error: error => this.identityMessage.set(error.status === 404 ? 'No NIC photos submitted. You can still approve.' : 'NIC status unavailable. You can still approve.'),
    });
  }

  /**
   * One-click approval. NIC review is optional: a submitted NIC case is approved first (kept for
   * the audit trail), then the provider role is approved. Without NIC photos the role is approved directly.
   */
  approve(provider: ServiceProvider): void {
    if (this.busy() || provider.status !== 'Pending' || !provider.applicationId) return;
    this.busy.set(true);
    this.identityMessage.set('Approving provider…');
    const base = `${API_BASE}/admin/role-applications/${provider.applicationId}`;
    const identityStep = this.identity()?.status === 'Submitted'
      ? this.http.patch<Identity>(`${base}/identity/approve`, {}).pipe(timeout({first: 60000}), catchError(() => of(null)))
      : of(null);
    identityStep.pipe(
      switchMap(() => this.http.patch<ProviderApplication>(`${base}/approve`, {}).pipe(timeout({first: 60000}))),
    ).subscribe({
      next: updated => {
        this.busy.set(false);
        if (updated.applicationId === provider.applicationId && updated.status === 'Approved') {
          this.toast.show({type: 'success', title: 'Provider approved', message: `${provider.name !== '—' ? provider.name : 'The provider'} is now approved.`});
          this.backToList(); this.loadProviders();
        } else this.identityMessage.set('Application approval could not be confirmed.');
      },
      error: (error: unknown) => { this.busy.set(false); this.identityMessage.set(describeAdminHttpError(error, 'approve this provider')); },
    });
  }

  /** Blocks an already-verified provider with the typed reason; it then leaves the Verified list. */
  block(provider: ServiceProvider): void {
    const reason = this.reviewReason().trim();
    if (this.busy() || provider.status === 'Pending' || !reason || reason.length > 1000) return;
    this.busy.set(true);
    this.identityMessage.set('Blocking provider…');
    this.http.patch<{userId: string; status: string}>(`${API_BASE}/admin/nearfix/providers/${provider.id}/block`, {reason}).pipe(timeout({first: 60000})).subscribe({
      next: result => {
        this.busy.set(false);
        if (result?.status === 'Blocked') {
          this.toast.show({type: 'warning', title: 'Provider blocked', message: `${provider.name !== '—' ? provider.name : 'The provider'} is blocked and can no longer take jobs.`});
          this.backToList(); this.loadProviders();
        } else this.identityMessage.set('Block could not be confirmed.');
      },
      error: (error: unknown) => { this.busy.set(false); this.identityMessage.set(describeAdminHttpError(error, 'block this provider')); },
    });
  }

  review(provider: ServiceProvider, action: 'identity/reject' | 'identity/correction' | 'reject'): void {
    const reason = this.reviewReason().trim();
    const identity = this.identity();
    if (this.busy() || !provider.applicationId || provider.status !== 'Pending' || !reason || reason.length > 1000) return;
    if (action === 'identity/reject' && identity?.status !== 'Submitted') return;
    if (action === 'identity/correction' && identity?.status !== 'Submitted' && identity?.status !== 'Approved') return;
    this.busy.set(true);
    this.http.patch<Identity | ProviderApplication>(`${API_BASE}/admin/role-applications/${provider.applicationId}/${action}`, {reviewNotes: reason}).pipe(timeout({first: 12000})).subscribe({
      next: result => {
        this.busy.set(false);
        if (action === 'reject') {
          const updated = result as ProviderApplication;
          if (updated.applicationId === provider.applicationId && updated.status === 'Rejected') { this.backToList(); this.loadProviders(); }
          else this.identityMessage.set('Application rejection could not be confirmed.');
        } else {
          const updated = result as Identity;
          const expected = action === 'identity/reject' ? 'Rejected' : 'CorrectionRequired';
          if (updated.applicationId === provider.applicationId && updated.status === expected) {
            this.documentRequest?.unsubscribe(); this.identity.set(updated); this.reviewReason.set(''); this.clearDocuments(); this.identityMessage.set(`Identity: ${updated.status}`);
          } else this.identityMessage.set('Identity review could not be confirmed.');
        }
      },
      error: (error: unknown) => { this.busy.set(false); this.identityMessage.set(describeAdminHttpError(error, 'record this review')); },
    });
  }

  // Full-Page Detail View State
  readonly isDetailView = signal<boolean>(false);
  readonly isDetailDialogOpen = computed(() => this.isDetailView());

  private savedScrollPosition = 0;
  private lastTriggerElement: HTMLElement | null = null;

  // Filter signals
  readonly activeTabFilter = signal<ProviderTabFilter>('queue');
  readonly searchQuery = signal<string>('');
  readonly selectedCategory = signal<string>('all');

  // Sorting & Pagination signals
  readonly sortColumn = signal<'id' | 'name' | 'category' | 'submittedOn' | 'status'>('id');
  readonly sortDirection = signal<'asc' | 'desc'>('asc');
  readonly pageSize = signal<number>(10);
  readonly currentPage = signal<number>(1);

  // Selected provider for evidence review
  readonly selectedProviderId = signal<string>('');

  // Derived KPI Counts
  readonly totalProvidersCount = computed(() => this.allProviders().length);
  readonly queueCount = computed(() => this.providers().filter((p) => p.tabGroup === 'queue').length);
  readonly verifiedCount = computed(() => this.verifiedProviders().length);
  readonly reVerificationCount = computed(() => this.providers().filter((p) => p.tabGroup === 're-verification').length);

  // Filtered providers list
  readonly filteredProviders = computed(() => {
    const tab = this.activeTabFilter();
    const query = this.searchQuery().trim().toLowerCase();
    const cat = this.selectedCategory();

    return this.allProviders().filter((provider) => {
      // Tab group match
      if (tab !== 'all' && provider.tabGroup !== tab) {
        return false;
      }
      // Category match
      if (cat !== 'all' && provider.category !== cat) {
        return false;
      }
      // Search query match
      if (query) {
        const matchesName = provider.name.toLowerCase().includes(query);
        const matchesId = provider.id.toLowerCase().includes(query);
        const matchesArea = provider.declaredArea.toLowerCase().includes(query);
        const matchesCategory = provider.category.toLowerCase().includes(query);
        if (!matchesName && !matchesId && !matchesArea && !matchesCategory) {
          return false;
        }
      }
      return true;
    });
  });

  // Sorted providers list
  readonly sortedProviders = computed(() => {
    const list = [...this.filteredProviders()];
    const col = this.sortColumn();
    const dir = this.sortDirection();

    return list.sort((a, b) => {
      let valA: string = a[col] || '';
      let valB: string = b[col] || '';

      // Numeric comparison for IDs e.g. SP-2031 vs SP-1001
      if (col === 'id') {
        const cmp = valA.localeCompare(valB);
        return dir === 'asc' ? cmp : -cmp;
      }

      const cmp = valA.localeCompare(valB, undefined, { sensitivity: 'base' });
      return dir === 'asc' ? cmp : -cmp;
    });
  });

  // Paginated providers slice for table view
  readonly paginatedProviders = computed(() => {
    const list = this.sortedProviders();
    const size = this.pageSize();
    const page = Math.max(1, Math.min(this.currentPage(), this.totalPages()));
    const start = (page - 1) * size;
    return list.slice(start, start + size);
  });

  readonly totalPages = computed(() => {
    const total = this.sortedProviders().length;
    const size = this.pageSize();
    return Math.max(1, Math.ceil(total / size));
  });

  readonly visibleRangeStart = computed(() => {
    if (this.sortedProviders().length === 0) return 0;
    return (this.currentPage() - 1) * this.pageSize() + 1;
  });

  readonly visibleRangeEnd = computed(() => {
    const end = this.currentPage() * this.pageSize();
    return Math.min(end, this.sortedProviders().length);
  });

  readonly hasActiveFilters = computed(() => {
    return (
      this.searchQuery().trim() !== '' ||
      this.selectedCategory() !== 'all' ||
      this.activeTabFilter() !== 'queue'
    );
  });

  // Selected provider details
  readonly selectedProvider = computed(() => {
    const id = this.selectedProviderId();
    const match = this.allProviders().find((p) => p.id === id);
    if (match) {
      return match;
    }
    // Fallback to first sorted or first overall
    const sorted = this.sortedProviders();
    return sorted.length > 0 ? sorted[0] : this.allProviders()[0];
  });

  readonly currentRecordIndex = computed(() => {
    const list = this.sortedProviders();
    const currentId = this.selectedProviderId();
    return list.findIndex((p) => p.id === currentId);
  });
  readonly canNavigatePrevious = computed(() => this.currentRecordIndex() > 0);
  readonly canNavigateNext = computed(() => {
    const idx = this.currentRecordIndex();
    const list = this.sortedProviders();
    return idx >= 0 && idx < list.length - 1;
  });

  /** Submitted date (local time), shown separately from the time. */
  submittedDate(provider: ServiceProvider): string {
    const at = new Date(provider.submittedOn);
    if (provider.submittedOn === '—' || Number.isNaN(at.getTime())) return provider.submittedOn || '—';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
  }

  /** Submitted time (local time, 12-hour). Empty when there is no valid date. */
  submittedTime(provider: ServiceProvider): string {
    const at = new Date(provider.submittedOn);
    if (provider.submittedOn === '—' || Number.isNaN(at.getTime())) return '';
    const hours = at.getHours() % 12 || 12;
    return `${String(hours).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')} ${at.getHours() < 12 ? 'AM' : 'PM'}`;
  }

  toggleSort(column: 'id' | 'name' | 'category' | 'submittedOn' | 'status'): void {
    if (this.sortColumn() === column) {
      this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortColumn.set(column);
      this.sortDirection.set('asc');
    }
  }

  setPage(page: number): void {
    if (page >= 1 && page <= this.totalPages()) {
      this.currentPage.set(page);
    }
  }

  nextPage(): void {
    if (this.currentPage() < this.totalPages()) {
      this.currentPage.update((p) => p + 1);
    }
  }

  prevPage(): void {
    if (this.currentPage() > 1) {
      this.currentPage.update((p) => p - 1);
    }
  }

  onPageSizeChange(event: Event): void {
    const size = parseInt((event.target as HTMLSelectElement).value, 10);
    this.pageSize.set(size);
    this.currentPage.set(1);
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.selectedCategory.set('all');
    this.activeTabFilter.set('queue');
    this.currentPage.set(1);
  }

  selectTab(tab: ProviderTabFilter): void {
    this.activeTabFilter.set(tab);
    this.currentPage.set(1);
  }

  openDetails(id: string, triggerBtn?: HTMLElement | EventTarget | null): void {
    if (typeof window !== 'undefined') {
      this.savedScrollPosition = window.scrollY;
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    if (triggerBtn instanceof HTMLElement) {
      this.lastTriggerElement = triggerBtn;
    }
    this.selectedProviderId.set(id);
    this.isDetailView.set(true);
    const provider = this.allProviders().find(p => p.id === id);
    if (provider) this.loadIdentity(provider);


    setTimeout(() => {
      const heading = document.getElementById('evidence-review-heading');
      if (heading) {
        heading.focus();
      }
    }, 50);
  }

  backToList(): void {
    if (this.busy()) return;
    this.detailRequest?.unsubscribe(); this.documentRequest?.unsubscribe(); this.clearDocuments(); this.identity.set(null);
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
    if (this.busy()) return;
    const list = this.sortedProviders();
    const currentId = this.selectedProviderId();
    const idx = list.findIndex(p => p.id === currentId);
    if (idx > 0) {
      this.selectedProviderId.set(list[idx - 1].id);
      this.loadIdentity(list[idx - 1]);
    }
  }

  selectNext(): void {
    if (this.busy()) return;
    const list = this.sortedProviders();
    const currentId = this.selectedProviderId();
    const idx = list.findIndex(p => p.id === currentId);
    if (idx >= 0 && idx < list.length - 1) {
      this.selectedProviderId.set(list[idx + 1].id);
      this.loadIdentity(list[idx + 1]);
    }
  }

  selectProvider(id: string): void {
    this.openDetails(id);
  }



  onSearch(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery.set(value);
    this.currentPage.set(1);
  }

  onCategorySelect(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedCategory.set(value);
    this.currentPage.set(1);
  }
}
