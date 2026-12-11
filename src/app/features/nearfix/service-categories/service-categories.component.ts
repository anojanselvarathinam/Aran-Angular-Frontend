import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AdminLoadState, describeAdminHttpError } from '../../../core/services/admin-http-error';
import { AdminServiceCategory, NearFixAdminApi, SERVICE_CATEGORY_NAME_MAX } from '../nearfix-admin-api.service';

/** Icon keys the existing template knows; anything else uses the default icon. Display only. */
const ICONS = ['plumbing', 'electrical', 'ac-servicing', 'carpentry', 'vehicle-repair', 'locksmith', 'appliance-repair'];

/**
 * NearFix service categories from GET /api/nearfix/service-categories (inactive included, admin only).
 * The backend supports create and edit; it has no delete route and reports no provider counts.
 */
@Component({
  selector: 'app-service-categories',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './service-categories.component.html',
  styleUrl: './service-categories.component.css',
})
export class ServiceCategoriesComponent implements OnInit {
  private readonly api = inject(NearFixAdminApi);

  readonly nameMax = SERVICE_CATEGORY_NAME_MAX;
  readonly categories = signal<AdminServiceCategory[]>([]);
  readonly state = signal<AdminLoadState>('loading');
  readonly error = signal<string | null>(null);

  // Add / edit dialog (editing === null means a new category)
  readonly formOpen = signal(false);
  readonly editing = signal<AdminServiceCategory | null>(null);
  readonly formName = signal('');
  readonly formDescription = signal('');
  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);
  readonly formValid = computed(() => {
    const length = this.formName().trim().length;
    return length > 0 && length <= SERVICE_CATEGORY_NAME_MAX;
  });

  readonly feedbackMessage = signal<string | null>(null);

  // Search & sorting over the complete list returned by the server (the endpoint is not paged)
  readonly searchQuery = signal<string>('');
  readonly sortDirection = signal<'asc' | 'desc'>('asc');

  readonly filteredCategories = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const list = query ? this.categories().filter((c) => c.name.toLowerCase().includes(query)) : this.categories();
    const dir = this.sortDirection() === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => dir * a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.state.set('loading');
    this.error.set(null);
    this.api.serviceCategories().subscribe({
      next: (categories) => {
        this.categories.set(categories);
        this.state.set('loaded');
      },
      error: (error: unknown) => {
        this.categories.set([]);
        this.error.set(describeAdminHttpError(error, 'load service categories'));
        this.state.set('error');
      },
    });
  }

  icon(category: AdminServiceCategory): string {
    const key = category.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return ICONS.includes(key) ? key : 'default';
  }

  toggleSort(): void {
    this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
  }

  clearSearch(): void {
    this.searchQuery.set('');
  }

  openAdd(): void {
    this.openForm(null);
  }

  openEdit(category: AdminServiceCategory): void {
    this.openForm(category);
  }

  cancelForm(): void {
    if (this.saving()) return;
    this.formOpen.set(false);
    this.editing.set(null);
  }

  /** Sends only after the administrator confirms in the dialog; the server re-validates and rejects duplicates. */
  saveForm(): void {
    if (!this.formValid() || this.saving()) return;
    const editing = this.editing();
    this.saving.set(true);
    this.formError.set(null);
    const request = editing
      ? this.api.updateServiceCategory(editing.categoryId, this.formName(), this.formDescription())
      : this.api.createServiceCategory(this.formName(), this.formDescription());
    request.subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.formOpen.set(false);
        this.editing.set(null);
        this.feedbackMessage.set(`Category "${saved.name}" was ${editing ? 'updated' : 'created'}.`);
        this.load();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.formError.set(describeAdminHttpError(error, editing ? 'update this category' : 'create this category'));
      },
    });
  }

  dismissFeedback(): void {
    this.feedbackMessage.set(null);
  }

  private openForm(category: AdminServiceCategory | null): void {
    this.editing.set(category);
    this.formName.set(category?.name ?? '');
    this.formDescription.set(category?.description ?? '');
    this.formError.set(null);
    this.feedbackMessage.set(null);
    this.formOpen.set(true);
  }
}

export { ServiceCategoriesComponent as ServiceCategoriesRatingsComponent };
