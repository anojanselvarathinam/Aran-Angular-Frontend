import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

export type RatingTab = 'nearfix' | 'rescuelink';

export interface RatingDistribution {
  stars: number;
  count: number;
  percentage: number;
}

export interface ReviewItem {
  id: string;
  authorName: string;
  rating: number;
  date: string;
  comment: string;
  appBadge?: string;
}

@Component({
  selector: 'app-ratings-reviews',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './ratings-reviews.component.html',
  styleUrl: './ratings-reviews.component.css',
})
export class RatingsReviewsComponent {
  readonly activeTab = signal<RatingTab>('nearfix');

  readonly nearfixRawDistribution = [
    { stars: 5, count: 0 },
    { stars: 4, count: 0 },
    { stars: 3, count: 0 },
    { stars: 2, count: 0 },
    { stars: 1, count: 0 },
  ];

  readonly nearfixReviews: ReviewItem[] = [];

  // Note: Disaster triage, SOS urgency, aid eligibility, and rescue outcomes are NEVER rated.
  readonly rescuelinkRawDistribution = [
    { stars: 5, count: 0 },
    { stars: 4, count: 0 },
    { stars: 3, count: 0 },
    { stars: 2, count: 0 },
    { stars: 1, count: 0 },
  ];

  readonly rescuelinkReviews: ReviewItem[] = [];

  selectTab(tab: RatingTab): void {
    this.activeTab.set(tab);
  }

  // NearFix Derived Metrics
  get nearfixTotalReviews(): number {
    return this.nearfixRawDistribution.reduce((acc, curr) => acc + curr.count, 0);
  }

  get nearfixTotalPoints(): number {
    return this.nearfixRawDistribution.reduce((acc, curr) => acc + curr.stars * curr.count, 0);
  }

  get nearfixAverageRating(): number {
    const total = this.nearfixTotalReviews;
    return total === 0 ? 0 : Number((this.nearfixTotalPoints / total).toFixed(2));
  }

  get nearfixFormattedAverage(): string {
    const total = this.nearfixTotalReviews;
    return total === 0 ? '0.0' : (this.nearfixTotalPoints / total).toFixed(1);
  }

  get nearfixDistribution(): RatingDistribution[] {
    const total = this.nearfixTotalReviews;
    return this.nearfixRawDistribution.map((item) => ({
      stars: item.stars,
      count: item.count,
      percentage: total === 0 ? 0 : Number(((item.count / total) * 100).toFixed(1)),
    }));
  }

  // RescueLink LK Derived Metrics
  get rescuelinkTotalReviews(): number {
    return this.rescuelinkRawDistribution.reduce((acc, curr) => acc + curr.count, 0);
  }

  get rescuelinkTotalPoints(): number {
    return this.rescuelinkRawDistribution.reduce((acc, curr) => acc + curr.stars * curr.count, 0);
  }

  get rescuelinkAverageRating(): number {
    const total = this.rescuelinkTotalReviews;
    return total === 0 ? 0 : Number((this.rescuelinkTotalPoints / total).toFixed(2));
  }

  get rescuelinkFormattedAverage(): string {
    const total = this.rescuelinkTotalReviews;
    return total === 0 ? '0.0' : (this.rescuelinkTotalPoints / total).toFixed(1);
  }

  get rescuelinkDistribution(): RatingDistribution[] {
    const total = this.rescuelinkTotalReviews;
    return this.rescuelinkRawDistribution.map((item) => ({
      stars: item.stars,
      count: item.count,
      percentage: total === 0 ? 0 : Number(((item.count / total) * 100).toFixed(1)),
    }));
  }
}
