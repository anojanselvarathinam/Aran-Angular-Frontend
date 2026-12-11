import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { ServiceCategoriesComponent } from './service-categories.component';

const URL = '/api/nearfix/service-categories';

// Shape of ServiceCategoryResponse as serialised by ServiceCategoriesController.
const category = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
  categoryId: id, name, description: null, isActive: true,
  createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z', ...extra,
});

describe('ServiceCategoriesComponent (live NearFix category API)', () => {
  let fixture: ComponentFixture<ServiceCategoriesComponent>;
  let component: ServiceCategoriesComponent;
  let http: HttpTestingController;
  let compiled: HTMLElement;

  const byTestId = (id: string): HTMLElement | null => compiled.querySelector(`[data-testid="${id}"]`);
  const expectList = (): TestRequest =>
    http.expectOne((r) => r.method === 'GET' && r.url === URL && r.params.get('includeInactive') === 'true');
  const start = (items: unknown[] = [
    category('c-1', 'Plumbing', { description: 'Pipes and leaks' }),
    category('c-2', 'Electrical', { isActive: false }),
  ]) => {
    expectList().flush(items);
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ServiceCategoriesComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ServiceCategoriesComponent);
    component = fixture.componentInstance;
    compiled = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('shows a loading state, then the categories returned by the server with real status', () => {
    expect(byTestId('list-loading')).not.toBeNull();
    start();
    expect(byTestId('live-badge')?.textContent).toContain('Live data');
    expect(compiled.textContent).not.toContain('Demo');
    expect(compiled.querySelectorAll('tbody tr[data-testid^="category-row-"]').length).toBe(2);
    const electrical = byTestId('category-row-c-2')!;
    expect(electrical.textContent).toContain('Inactive');
    expect(byTestId('category-row-c-1')?.textContent).toContain('Active');
    expect(byTestId('category-row-c-1')?.textContent).toContain('Pipes and leaks');
  });

  it('never invents provider counts', () => {
    start();
    const row = byTestId('category-row-c-1')!;
    expect(row.textContent).toContain('Not reported');
    expect(row.querySelectorAll('td')[1].textContent?.trim()).not.toMatch(/^\d+$/);
  });

  it('shows an error with Retry, not an empty list, when the request fails', () => {
    expectList().flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(byTestId('list-error')?.textContent).toContain('not authorized');
    expect(byTestId('empty-state')).toBeNull();
    expect((byTestId('add-category-btn') as HTMLButtonElement).disabled).toBe(true);
    (byTestId('list-error')!.querySelector('button') as HTMLButtonElement).click();
    start();
    expect(byTestId('list-error')).toBeNull();
  });

  it('treats a malformed response as an error', () => {
    expectList().flush([{ categoryId: 'x', name: 'X' }]);
    fixture.detectChanges();
    expect(byTestId('list-error')).not.toBeNull();
  });

  it('shows the server empty state, and a search empty state that can be cleared', () => {
    start([]);
    expect(byTestId('empty-state')?.textContent).toContain('The server returned no service categories.');

    component.categories.set([]);
    component.load();
    start();
    component.searchQuery.set('zzz');
    fixture.detectChanges();
    expect(byTestId('empty-state')?.textContent).toContain('No service categories match your search');
    component.clearSearch();
    fixture.detectChanges();
    expect(compiled.querySelectorAll('tbody tr[data-testid^="category-row-"]').length).toBe(2);
  });

  it('sorts by name and filters by search', () => {
    start();
    const names = () => Array.from(compiled.querySelectorAll('tbody tr[data-testid^="category-row-"]')).map((r) => r.querySelector('.font-bold')?.textContent?.trim());
    expect(names()).toEqual(['Electrical', 'Plumbing']);
    component.toggleSort();
    fixture.detectChanges();
    expect(names()).toEqual(['Plumbing', 'Electrical']);
    component.searchQuery.set('plum');
    fixture.detectChanges();
    expect(names()).toEqual(['Plumbing']);
  });

  it('keeps Delete disabled because the backend has no delete route', () => {
    start();
    const del = byTestId('delete-c-1') as HTMLButtonElement;
    expect(del.disabled).toBe(true);
    expect(del.getAttribute('aria-disabled')).toBe('true');
    expect(del.getAttribute('title')).toContain('not supported');
    del.click();
    http.expectNone((r) => r.method === 'DELETE');
  });

  it('creates a category only after confirmation, with trimmed values, then reloads', () => {
    start();
    (byTestId('add-category-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(byTestId('category-dialog')?.textContent).toContain('Add Category');
    const save = byTestId('category-save-btn') as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    component.formName.set('   ');
    fixture.detectChanges();
    expect(save.disabled).toBe(true);
    component.formName.set('  Masonry ');
    component.formDescription.set('  ');
    fixture.detectChanges();
    http.expectNone((r) => r.method === 'POST');
    save.click();
    const post = http.expectOne((r) => r.method === 'POST' && r.url === URL);
    expect(post.request.body).toEqual({ name: 'Masonry', description: null });
    post.flush(category('c-3', 'Masonry'));
    start([category('c-1', 'Plumbing'), category('c-3', 'Masonry')]);
    expect(byTestId('category-dialog')).toBeNull();
    expect(compiled.querySelector('[role="status"]')?.textContent).toContain('Masonry');
    expect(byTestId('category-row-c-3')).not.toBeNull();
  });

  it('edits through PUT and keeps the dialog open with the server message on a duplicate name', () => {
    start();
    (byTestId('edit-c-1') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect((byTestId('category-name-input') as HTMLInputElement).value).toBe('Plumbing');
    component.formName.set('Electrical');
    fixture.detectChanges();
    (byTestId('category-save-btn') as HTMLButtonElement).click();
    const put = http.expectOne((r) => r.method === 'PUT' && r.url === `${URL}/c-1`);
    expect(put.request.body).toEqual({ name: 'Electrical', description: 'Pipes and leaks' });
    put.flush({ title: 'A service category with this name already exists.' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(byTestId('category-form-error')?.textContent).toContain('already exists');
    expect(byTestId('category-dialog')).not.toBeNull();
  });

  it('cancelling the dialog sends nothing', () => {
    start();
    (byTestId('edit-c-1') as HTMLButtonElement).click();
    fixture.detectChanges();
    (byTestId('category-cancel-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(byTestId('category-dialog')).toBeNull();
    http.expectNone((r) => r.method === 'PUT' || r.method === 'POST');
  });

  it('should ensure page root has w-full min-w-0 without max-w-* or mx-auto', () => {
    start();
    const root = compiled.firstElementChild as HTMLElement;
    expect(root.classList.contains('w-full')).toBe(true);
    expect(root.classList.contains('min-w-0')).toBe(true);
    expect(root.className).not.toMatch(/max-w-/);
    expect(root.className).not.toMatch(/\bmx-auto\b/);
  });
});
