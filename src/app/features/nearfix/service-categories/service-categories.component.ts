import { Component, signal } from '@angular/core';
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
  readonly categories = signal<ServiceCategory[]>([
    {
      id: 'cat-1',
      name: 'Plumbing',
      icon: 'plumbing',
      providersCount: 12,
      status: 'Active',
    },
    {
      id: 'cat-2',
      name: 'Electrical',
      icon: 'electrical',
      providersCount: 10,
      status: 'Active',
    },
    {
      id: 'cat-3',
      name: 'AC Servicing',
      icon: 'ac-servicing',
      providersCount: 8,
      status: 'Active',
    },
    {
      id: 'cat-4',
      name: 'Carpentry',
      icon: 'carpentry',
      providersCount: 6,
      status: 'Active',
    },
    {
      id: 'cat-5',
      name: 'Vehicle Repair',
      icon: 'vehicle-repair',
      providersCount: 9,
      status: 'Active',
    },
    {
      id: 'cat-6',
      name: 'Locksmith',
      icon: 'locksmith',
      providersCount: 5,
      status: 'Active',
    },
    {
      id: 'cat-7',
      name: 'Appliance Repair',
      icon: 'appliance-repair',
      providersCount: 0,
      status: 'Active',
      isZeroProviderDemo: true,
    },
  ]);

  // Deletion modal state
  readonly categoryToDelete = signal<ServiceCategory | null>(null);

  // Blocked deletion modal state
  readonly blockedCategory = signal<ServiceCategory | null>(null);

  // Temporary feedback toast/banner
  readonly feedbackMessage = signal<string | null>(null);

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
