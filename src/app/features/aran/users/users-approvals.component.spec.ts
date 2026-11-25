import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UsersApprovalsComponent } from './users-approvals.component';

describe('UsersApprovalsComponent', () => {
  let component: UsersApprovalsComponent;
  let fixture: ComponentFixture<UsersApprovalsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UsersApprovalsComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(UsersApprovalsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  it('should display the read-only demo notice badge prominently', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const badge = compiled.querySelector('span.bg-\\[\\#1976d2\\]');
    expect(badge).not.toBeNull();
    expect(badge?.textContent).toContain('Demo data · Read-only preview');
  });

  it('should derive accurate KPI counts from synthetic accounts', () => {
    expect(component.totalAccountsCount()).toBe(6);
    expect(component.pendingApprovalsCount()).toBe(2);
    expect(component.underReviewCount()).toBe(1);
    expect(component.roleChangeRequestsCount()).toBe(3);

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('[data-testid="kpi-total-accounts"]')?.textContent?.trim()).toBe('6');
    expect(compiled.querySelector('[data-testid="kpi-pending-approvals"]')?.textContent?.trim()).toBe('2');
    expect(compiled.querySelector('[data-testid="kpi-under-review"]')?.textContent?.trim()).toBe('1');
    expect(compiled.querySelector('[data-testid="kpi-role-requests"]')?.textContent?.trim()).toBe('3');
  });

  it('should filter accounts by workflow and keep NearFix and RescueLink LK visibly distinct', () => {
    component.workflowFilter.set('NearFix');
    fixture.detectChanges();

    const filtered = component.filteredAccounts();
    expect(filtered.length).toBe(3);
    expect(filtered.every((a) => a.workflow === 'NearFix')).toBe(true);

    component.workflowFilter.set('RescueLink LK');
    fixture.detectChanges();

    const rescueFiltered = component.filteredAccounts();
    expect(rescueFiltered.length).toBe(3);
    expect(rescueFiltered.every((a) => a.workflow === 'RescueLink LK')).toBe(true);
  });

  it('should filter accounts by review status', () => {
    component.reviewStatusFilter.set('Pending');
    fixture.detectChanges();

    const filtered = component.filteredAccounts();
    expect(filtered.length).toBe(2);
    expect(filtered.map((a) => a.id)).toEqual(['ACC-1021', 'ACC-1023']);
  });

  it('should search accounts by account ID', () => {
    component.searchAccountId.set('1022');
    fixture.detectChanges();

    const filtered = component.filteredAccounts();
    expect(filtered.length).toBe(1);
    expect(filtered[0].id).toBe('ACC-1022');
  });

  it('should display empty state when search or filter returns no accounts', () => {
    component.searchAccountId.set('NONEXISTENT-ID');
    fixture.detectChanges();

    expect(component.filteredAccounts().length).toBe(0);

    const compiled = fixture.nativeElement as HTMLElement;
    const emptyState = compiled.querySelector('[data-testid="empty-state"]');
    expect(emptyState).not.toBeNull();
    expect(emptyState?.textContent).toContain('No accounts match your search or filter criteria');
  });

  it('should update selected account and display current role, requested role, and review status', () => {
    component.selectAccount('ACC-1024');
    fixture.detectChanges();

    expect(component.selectedAccount()?.id).toBe('ACC-1024');

    const compiled = fixture.nativeElement as HTMLElement;
    const currentRole = compiled.querySelector('[data-testid="detail-current-role"]');
    const requestedRole = compiled.querySelector('[data-testid="detail-requested-role"]');
    const reviewStatus = compiled.querySelector('[data-testid="detail-review-status"]');

    expect(currentRole?.textContent?.trim()).toBe('Customer');
    expect(requestedRole?.textContent?.trim()).toBe('None');
    expect(reviewStatus?.textContent?.trim()).toBe('No Pending Change');
  });

  it('should clearly warn that a pending request does not grant access when requested role differs from current role', () => {
    component.selectAccount('ACC-1021');
    fixture.detectChanges();

    const selected = component.selectedAccount()!;
    expect(selected.currentRole).toBe('Volunteer');
    expect(selected.requestedRole).toBe('Disaster Relief Coordinator');
    expect(selected.reviewStatus).toBe('Pending');

    const compiled = fixture.nativeElement as HTMLElement;
    const accessWarning = compiled.querySelector('[data-testid="pending-access-warning"]');
    expect(accessWarning).not.toBeNull();
    expect(accessWarning?.textContent).toContain('Pending Request Does Not Grant Access');
    expect(accessWarning?.textContent).toContain(
      'This account retains only the permissions granted to its Current Role (Volunteer)'
    );
    expect(accessWarning?.textContent).toContain(
      'Requested role permissions (Disaster Relief Coordinator) remain strictly ungranted'
    );
  });

  it('should render synthetic review history with reviewer ID, timestamp, and action note', () => {
    component.selectAccount('ACC-1022');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const historyList = compiled.querySelector('[data-testid="review-history-list"]');
    expect(historyList).not.toBeNull();
    expect(historyList?.textContent).toContain('Reviewer: ADM-04');
    expect(historyList?.textContent).toContain('Today, 08:00 AM');
    expect(historyList?.textContent).toContain('Service Providers verification pipeline');
  });

  it('should display the professional credentials notice pointing to the Service Providers screen', () => {
    component.selectAccount('ACC-1021');
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Professional Credentials Notice');
    expect(compiled.textContent).toContain('Service Providers');
  });

  it('should support multi-column sorting and direction toggling', () => {
    expect(component.sortColumn()).toBe('id');
    expect(component.sortDirection()).toBe('asc');

    component.toggleSort('id');
    fixture.detectChanges();
    expect(component.sortDirection()).toBe('desc');
    expect(component.sortedAccounts()[0].id).toBe('ACC-1026');

    component.toggleSort('currentRole');
    fixture.detectChanges();
    expect(component.sortColumn()).toBe('currentRole');
    expect(component.sortDirection()).toBe('asc');
  });

  it('should maintain full width (w-full min-w-0) on the root without centered max-width caps', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const rootDiv = compiled.firstElementChild as HTMLElement;
    expect(rootDiv).not.toBeNull();
    expect(rootDiv.classList.contains('w-full')).toBe(true);
    expect(rootDiv.classList.contains('min-w-0')).toBe(true);
    expect(rootDiv.className).not.toMatch(/max-w-[a-z0-9]+/);
    expect(rootDiv.classList.contains('mx-auto')).toBe(false);
  });

  it('should open details only via View Details button and not when clicking a table row', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const firstRow = compiled.querySelector('tbody tr') as HTMLTableRowElement;
    expect(firstRow).not.toBeNull();
    firstRow.click();
    fixture.detectChanges();
    expect(component.isDetailView()).toBe(false);

    const viewBtn = compiled.querySelector('[data-testid^="view-details-"]') as HTMLButtonElement;
    expect(viewBtn).not.toBeNull();
    viewBtn.click();
    fixture.detectChanges();
    expect(component.isDetailView()).toBe(true);
  });
});
