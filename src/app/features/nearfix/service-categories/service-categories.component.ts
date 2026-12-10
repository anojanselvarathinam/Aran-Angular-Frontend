import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface ServiceCategory {
  id: string;
  name: string;
  icon: string;
  providersCount: number;
  status: 'Active';
  isZeroProviderDemo?: boolean;
}

@Component({
  selector: 'app-service-categories',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './service-categories.component.html',
  styleUrl: './service-categories.component.css',
})
export class ServiceCategoriesComponent {
  readonly categories = signal<ServiceCategory[]>([]);

  // Deletion modal state
  readonly categoryToDelete = signal<ServiceCategory | null>(null);

  // Blocked deletion modal state
  readonly blockedCategory = signal<ServiceCategory | null>(null);

  // Temporary feedback toast/banner
  readonly feedbackMessage = signal<string | null>(null);

  // Search & Sorting
  readonly searchQuery = signal<string>('');
  readonly sortColumn = signal<'name' | 'providersCount'>('name');
  readonly sortDirection = signal<'asc' | 'desc'>('asc');

  readonly filteredCategories = computed(() => {
    let list = this.categories();
    const query = this.searchQuery().trim().toLowerCase();
    if (query) {
      list = list.filter((c) => c.name.toLowerCase().includes(query));
    }

    const col = this.sortColumn();
    const dir = this.sortDirection();
    return [...list].sort((a, b) => {
      if (col === 'providersCount') {
        return dir === 'asc' ? a.providersCount - b.providersCount : b.providersCount - a.providersCount;
      }
      const cmp = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
      return dir === 'asc' ? cmp : -cmp;
    });
  });

  toggleSort(column: 'name' | 'providersCount'): void {
    if (this.sortColumn() === column) {
      this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortColumn.set(column);
      this.sortDirection.set('asc');
    }
  }

  clearSearch(): void {
    this.searchQuery.set('');
  }

  onDeleteClick(category: ServiceCategory): void {
    if (category.providersCount > 0) {
      this.blockedCategory.set(category);
      this.categoryToDelete.set(null);
    } else {
      this.categoryToDelete.set(category);
      this.blockedCategory.set(null);
    }
  }

  cancelDelete(): void {
    this.categoryToDelete.set(null);
  }

  confirmDelete(): void {
    const toDelete = this.categoryToDelete();
    if (!toDelete) {
      return;
    }
    const name = toDelete.name;
    this.categories.update((list) => list.filter((cat) => cat.id !== toDelete.id));
    this.categoryToDelete.set(null);
    this.feedbackMessage.set(`Category "${name}" was deleted from the demo list. Changes will reset on reload.`);
  }

  dismissBlocked(): void {
    this.blockedCategory.set(null);
  }

  dismissFeedback(): void {
    this.feedbackMessage.set(null);
  }
}

export { ServiceCategoriesComponent as ServiceCategoriesRatingsComponent };
