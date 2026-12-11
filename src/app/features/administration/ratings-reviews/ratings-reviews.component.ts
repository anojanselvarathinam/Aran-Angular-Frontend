import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AdminLoadState, describeAdminHttpError } from '../../../core/services/admin-http-error';
import { AdminPage, AdminReview, NearFixAdminApi } from '../../nearfix/nearfix-admin-api.service';

export type RatingTab = 'nearfix' | 'rescuelink';

/** Latest reviews shown on this page; the server total comes from the page's totalCount. */
export const REVIEW_PAGE_SIZE = 20;

@Component({
  selector: 'app-ratings-reviews',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './ratings-reviews.component.html',
  styleUrl: './ratings-reviews.component.css',
})
export class RatingsReviewsComponent implements OnInit {
  private readonly api = inject(NearFixAdminApi);

  readonly activeTab = signal<RatingTab>('nearfix');

  readonly state = signal<AdminLoadState>('loading');
  readonly error = signal<string | null>(null);
  readonly page = signal<AdminPage<AdminReview> | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.state.set('loading');
    this.error.set(null);
    this.api.reviews(1, REVIEW_PAGE_SIZE).subscribe({
      next: (page) => {
        this.page.set(page);
        this.state.set('loaded');
      },
      error: (error: unknown) => {
        this.page.set(null);
        this.error.set(describeAdminHttpError(error, 'load NearFix reviews'));
        this.state.set('error');
      },
    });
  }

  selectTab(tab: RatingTab): void {
    this.activeTab.set(tab);
  }

  /** Server total across all pages and moderation states; never the length of the loaded page. */
  totalLabel(): string {
    const page = this.page();
    if (this.state() === 'loading') return '…';
    return this.state() === 'loaded' && page ? String(page.totalCount) : 'N/A';
  }

  /** Identity-free label: who wrote the rating, never which person. */
  reviewerLabel(review: AdminReview): string {
    return review.direction === 'CustomerToProvider' ? 'Customer review of provider' : 'Provider review of customer';
  }

  statusLabel(review: AdminReview): string {
    const moderation = review.moderationStatus === 'Clear' ? 'Not flagged' : review.moderationStatus;
    return review.publishedAtUtc ? moderation : `${moderation} · Unpublished`;
  }
}
