import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ServiceCategoriesComponent } from './service-categories.component';

describe('ServiceCategoriesComponent', () => {
  let component: ServiceCategoriesComponent;
  let fixture: ComponentFixture<ServiceCategoriesComponent>;
  let compiled: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ServiceCategoriesComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ServiceCategoriesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    compiled = fixture.nativeElement as HTMLElement;
  });

  it('should create the categories component', () => {
    expect(component).toBeTruthy();
  });

  it('should render Demo Data badge and category header', () => {
    expect(compiled.querySelector('h1')?.textContent).toContain('Service Categories');
    expect(compiled.textContent).toContain('Demo Data');
  });

  it('should display the 6 standard categories plus the zero-provider demo delete category', () => {
    expect(component.categories().length).toBe(7);
    const zeroProviderCat = component.categories().find((c) => c.providersCount === 0);
    expect(zeroProviderCat).toBeDefined();
    expect(zeroProviderCat?.name).toBe('Appliance Repair');

    const rows = compiled.querySelectorAll('tbody tr');
    expect(rows.length).toBe(7);
    expect(compiled.textContent).toContain('Plumbing');
    expect(compiled.textContent).toContain('Electrical');
    expect(compiled.textContent).toContain('AC Servicing');
    expect(compiled.textContent).toContain('Carpentry');
    expect(compiled.textContent).toContain('Vehicle Repair');
    expect(compiled.textContent).toContain('Locksmith');
    expect(compiled.textContent).toContain('Appliance Repair');
    expect(compiled.textContent).toContain('0 Providers · Test Delete');
  });

  it('should have disabled Add Category button with preview title and note', () => {
    const addBtn = compiled.querySelector('button[disabled]') as HTMLButtonElement;
    expect(addBtn).not.toBeNull();
    expect(addBtn.textContent?.trim()).toBe('Add Category');
    expect(addBtn.disabled).toBe(true);
    expect(addBtn.getAttribute('aria-disabled')).toBe('true');
    expect(compiled.textContent).toContain('Category modifications and new additions are disabled');
  });

  it('should have disabled edit buttons for all categories', () => {
    const editButtons = compiled.querySelectorAll('tbody button[disabled]');
    expect(editButtons.length).toBe(7);
    editButtons.forEach((btn) => {
      expect((btn as HTMLButtonElement).disabled).toBe(true);
      expect(btn.getAttribute('aria-disabled')).toBe('true');
    });
  });

  it('should block deletion of a category with linked providers and show why', () => {
    const linkedCat = component.categories().find((c) => c.name === 'Plumbing')!;
    expect(linkedCat.providersCount).toBe(12);

    // Trigger delete on linked category
    component.onDeleteClick(linkedCat);
    fixture.detectChanges();

    // Must block deletion: blockedCategory is set, categoryToDelete remains null
    expect(component.blockedCategory()).toBe(linkedCat);
    expect(component.categoryToDelete()).toBeNull();
    expect(component.categories().length).toBe(7);

    // Blocked dialog is displayed explaining why
    const blockedDialog = compiled.querySelector('[role="alertdialog"]');
    expect(blockedDialog).not.toBeNull();
    expect(blockedDialog?.textContent).toContain('Deletion Blocked');
    expect(blockedDialog?.textContent).toContain('Plumbing');
    expect(blockedDialog?.textContent).toContain('12 active service providers');

    // Dismissing blocked dialog
    component.dismissBlocked();
    fixture.detectChanges();
    expect(component.blockedCategory()).toBeNull();
    expect(compiled.querySelector('[role="alertdialog"]')).toBeNull();
  });

  it('should open confirmation dialog when deleting an unlinked (0-provider) category', () => {
    const zeroCat = component.categories().find((c) => c.providersCount === 0)!;
    expect(zeroCat).toBeDefined();

    // Trigger delete on 0-provider category
    component.onDeleteClick(zeroCat);
    fixture.detectChanges();

    // Confirmation dialog state
    expect(component.categoryToDelete()).toBe(zeroCat);
    expect(component.blockedCategory()).toBeNull();

    // Dialog is visible in DOM
    const dialog = compiled.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain('Delete Category');
    expect(dialog?.textContent).toContain('Appliance Repair');
    expect(dialog?.textContent).toContain('Cancel');
    expect(dialog?.textContent).toContain('Delete category');
  });

  it('should cancel deletion and leave list unchanged when Cancel is selected', () => {
    const zeroCat = component.categories().find((c) => c.providersCount === 0)!;
    component.onDeleteClick(zeroCat);
    fixture.detectChanges();

    expect(component.categoryToDelete()).toBe(zeroCat);
    expect(component.categories().length).toBe(7);

    // User cancels
    component.cancelDelete();
    fixture.detectChanges();

    expect(component.categoryToDelete()).toBeNull();
    expect(component.categories().length).toBe(7);
    expect(component.categories().some((c) => c.id === zeroCat.id)).toBe(true);
    expect(compiled.querySelector('[role="dialog"]')).toBeNull();
  });

  it('should remove row from in-memory list when deletion is confirmed', () => {
    const zeroCat = component.categories().find((c) => c.providersCount === 0)!;
    component.onDeleteClick(zeroCat);
    fixture.detectChanges();

    // User confirms delete
    component.confirmDelete();
    fixture.detectChanges();

    expect(component.categoryToDelete()).toBeNull();
    expect(component.categories().length).toBe(6);
    expect(component.categories().some((c) => c.id === zeroCat.id)).toBe(false);

    // Feedback status banner is displayed
    const feedbackBanner = compiled.querySelector('[role="status"]');
    expect(feedbackBanner).not.toBeNull();
    expect(feedbackBanner?.textContent).toContain('Appliance Repair');
    expect(feedbackBanner?.textContent).toContain('deleted');
  });

  it('should display note that demo changes reset on reload', () => {
    expect(compiled.textContent).toContain('reset on page reload');
  });

  it('should ensure page root has w-full min-w-0 without max-w-* or mx-auto', () => {
    const root = compiled.firstElementChild as HTMLElement;
    expect(root.classList.contains('w-full')).toBe(true);
    expect(root.classList.contains('min-w-0')).toBe(true);
    expect(root.className).not.toMatch(/max-w-/);
    expect(root.className).not.toMatch(/\bmx-auto\b/);
  });
});
