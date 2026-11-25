import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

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
  status: 'Under Review' | 'Documents Pending' | 'Verified' | 'Re-Verification';
  tabGroup: 'queue' | 'verified' | 're-verification';
  evidenceChecks: EvidenceCheck[];
}

function createDefaultEvidence(status: ServiceProvider['status']): EvidenceCheck[] {
  if (status === 'Verified') {
    return [
      { id: 'nic-front', name: 'NIC (Front)', status: 'Complete', details: 'Front ID photo verified' },
      { id: 'nic-back', name: 'NIC (Back)', status: 'Complete', details: 'Back barcode & issue date verified' },
      { id: 'service-cert', name: 'Service Certificate', status: 'Complete', details: 'NVQ Level 4 certificate validated' },
      { id: 'work-sample', name: 'Work Sample', status: 'Complete', details: 'Installation portfolio approved' },
    ];
  } else if (status === 'Documents Pending') {
    return [
      { id: 'nic-front', name: 'NIC (Front)', status: 'Complete', details: 'Front ID photo submitted' },
      { id: 'nic-back', name: 'NIC (Back)', status: 'Action Needed', details: 'Reverse side missing or unreadable' },
      { id: 'service-cert', name: 'Service Certificate', status: 'Complete', details: 'Trade qualification submitted' },
      { id: 'work-sample', name: 'Work Sample', status: 'Action Needed', details: 'Clear job photograph required' },
    ];
  } else if (status === 'Re-Verification') {
    return [
      { id: 'nic-front', name: 'NIC (Front)', status: 'Complete', details: 'Identity on file' },
      { id: 'nic-back', name: 'NIC (Back)', status: 'Complete', details: 'Identity on file' },
      { id: 'service-cert', name: 'Service Certificate', status: 'Action Needed', details: 'Annual trade license renewal due' },
      { id: 'work-sample', name: 'Work Sample', status: 'Complete', details: 'Previous job history on file' },
    ];
  } else {
    // Under Review
    return [
      { id: 'nic-front', name: 'NIC (Front)', status: 'Complete', details: 'Document uploaded' },
      { id: 'nic-back', name: 'NIC (Back)', status: 'Complete', details: 'Document uploaded' },
      { id: 'service-cert', name: 'Service Certificate', status: 'Under Review', details: 'Credential validation pending' },
      { id: 'work-sample', name: 'Work Sample', status: 'Complete', details: 'Work photograph submitted' },
    ];
  }
}

function generateDemoProviders(): ServiceProvider[] {
  const primaryProviders: ServiceProvider[] = [
    // Queue items (12 in total)
    {
      id: 'SP-2031',
      name: 'Nimal Perera',
      category: 'Plumbing',
      declaredArea: 'Colombo District (Colombo 01-15)',
      availability: 'Mon - Sat (8:00 AM - 6:00 PM)',
      submittedOn: 'Today, 09:40 AM',
      status: 'Under Review',
      tabGroup: 'queue',
      evidenceChecks: createDefaultEvidence('Under Review'),
    },
    {
      id: 'SP-2032',
      name: 'Kavinda Silva',
      category: 'Electrical',
      declaredArea: 'Dehiwala-Mount Lavinia & Moratuwa',
      availability: 'Mon - Fri (9:00 AM - 5:00 PM)',
      submittedOn: 'Today, 09:15 AM',
      status: 'Documents Pending',
      tabGroup: 'queue',
      evidenceChecks: createDefaultEvidence('Documents Pending'),
    },
    {
      id: 'SP-2033',
      name: 'Sahan Fernando',
      category: 'AC Servicing',
      declaredArea: 'Kotte & Battaramulla Zone',
      availability: '24/7 Emergency Response',
      submittedOn: 'Yesterday, 05:20 PM',
      status: 'Under Review',
      tabGroup: 'queue',
      evidenceChecks: createDefaultEvidence('Under Review'),
    },
    {
      id: 'SP-2034',
      name: 'Dinesh Bandara',
      category: 'Carpentry',
      declaredArea: 'Kaduwela & Malabe Suburbs',
      availability: 'Mon - Sat (7:30 AM - 5:00 PM)',
      submittedOn: 'Yesterday, 02:10 PM',
      status: 'Under Review',
      tabGroup: 'queue',
      evidenceChecks: createDefaultEvidence('Under Review'),
    },
    {
      id: 'SP-2035',
      name: 'Ruwan Jayawardena',
      category: 'Locksmith',
      declaredArea: 'Colombo North & Kelaniya',
      availability: 'Daily (7:00 AM - 9:00 PM)',
      submittedOn: '2 days ago',
      status: 'Documents Pending',
      tabGroup: 'queue',
      evidenceChecks: createDefaultEvidence('Documents Pending'),
    },
    {
      id: 'SP-2036',
      name: 'Pradeep Kumara',
      category: 'Vehicle Repair',
      declaredArea: 'Maharagama & Nugegoda',
      availability: 'Mon - Sat (8:30 AM - 6:00 PM)',
      submittedOn: '3 days ago',
      status: 'Under Review',
      tabGroup: 'queue',
      evidenceChecks: createDefaultEvidence('Under Review'),
    },
  ];

  // Fill remainder of Verification Queue to match 12
  const queueTrades = ['Plumbing', 'Electrical', 'AC Servicing', 'Carpentry', 'Locksmith', 'Vehicle Repair'];
  const queueNames = ['Sunil Fonseka', 'Mahesh Rathnayake', 'Anura Dissanayake', 'Chathura Mendis', 'Roshan Wickrama', 'Chaminda Peiris'];
  for (let i = 0; i < 6; i++) {
    primaryProviders.push({
      id: `SP-20${37 + i}`,
      name: queueNames[i],
      category: queueTrades[i % queueTrades.length],
      declaredArea: 'Western Province Area',
      availability: 'Weekdays (8:00 AM - 6:00 PM)',
      submittedOn: `${4 + i} days ago`,
      status: i % 2 === 0 ? 'Under Review' : 'Documents Pending',
      tabGroup: 'queue',
      evidenceChecks: createDefaultEvidence(i % 2 === 0 ? 'Under Review' : 'Documents Pending'),
    });
  }

  // Add 49 Verified Providers (matching reference verified count)
  const verifiedNames = [
    'Suneth Jayasinghe', 'Kasun Alwis', 'Lakshan Gunasekara', 'Tharaka Senanayake',
    'Nuwan Abeyratne', 'Gayan Rajapaksha', 'Buddhika Samaranayake', 'Asanka Wijesinghe',
  ];
  for (let i = 0; i < 49; i++) {
    const trade = queueTrades[i % queueTrades.length];
    const name = verifiedNames[i % verifiedNames.length] + (i >= 8 ? ` (${i + 1})` : '');
    primaryProviders.push({
      id: `SP-10${(i + 1).toString().padStart(2, '0')}`,
      name,
      category: trade,
      declaredArea: 'Colombo & Greater Suburbs',
      availability: 'Mon - Sat (8:00 AM - 6:00 PM)',
      submittedOn: 'Verified',
      status: 'Verified',
      tabGroup: 'verified',
      evidenceChecks: createDefaultEvidence('Verified'),
    });
  }

  // Add 7 Re-Verification Providers (matching reference re-verification count)
  const reVerifyNames = [
    'Rohan Gunawardena', 'Malith Perera', 'Isuru Dananjaya', 'Suranga Liyanage',
    'Janaka Ekanayake', 'Nalaka Wickramasinghe', 'Sujith Chamara'
  ];
  for (let i = 0; i < 7; i++) {
    primaryProviders.push({
      id: `SP-30${(i + 1).toString().padStart(2, '0')}`,
      name: reVerifyNames[i],
      category: queueTrades[i % queueTrades.length],
      declaredArea: 'Gampaha & Colombo North',
      availability: 'Mon - Sun (8:00 AM - 7:00 PM)',
      submittedOn: 'Renewal Pending',
      status: 'Re-Verification',
      tabGroup: 're-verification',
      evidenceChecks: createDefaultEvidence('Re-Verification'),
    });
  }

  return primaryProviders;
}

@Component({
  selector: 'app-service-providers',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './service-providers.component.html',
  styleUrl: './service-providers.component.css',
})
export class ServiceProvidersComponent {
  readonly providers = signal<ServiceProvider[]>(generateDemoProviders());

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
  readonly selectedProviderId = signal<string>('SP-2031');

  // Derived KPI Counts
  readonly totalProvidersCount = computed(() => this.providers().length);
  readonly queueCount = computed(() => this.providers().filter((p) => p.tabGroup === 'queue').length);
  readonly verifiedCount = computed(() => this.providers().filter((p) => p.tabGroup === 'verified').length);
  readonly reVerificationCount = computed(() => this.providers().filter((p) => p.tabGroup === 're-verification').length);

  // Filtered providers list
  readonly filteredProviders = computed(() => {
    const tab = this.activeTabFilter();
    const query = this.searchQuery().trim().toLowerCase();
    const cat = this.selectedCategory();

    return this.providers().filter((provider) => {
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
        const numA = parseInt(valA.replace(/\D/g, ''), 10) || 0;
        const numB = parseInt(valB.replace(/\D/g, ''), 10) || 0;
        return dir === 'asc' ? numA - numB : numB - numA;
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
    const match = this.providers().find((p) => p.id === id);
    if (match) {
      return match;
    }
    // Fallback to first sorted or first overall
    const sorted = this.sortedProviders();
    return sorted.length > 0 ? sorted[0] : this.providers()[0];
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


    setTimeout(() => {
      const heading = document.getElementById('evidence-review-heading');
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
    const list = this.filteredProviders();
    const currentId = this.selectedProviderId();
    const idx = list.findIndex(p => p.id === currentId);
    if (idx > 0) {
      this.selectedProviderId.set(list[idx - 1].id);
    }
  }

  selectNext(): void {
    const list = this.filteredProviders();
    const currentId = this.selectedProviderId();
    const idx = list.findIndex(p => p.id === currentId);
    if (idx >= 0 && idx < list.length - 1) {
      this.selectedProviderId.set(list[idx + 1].id);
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
