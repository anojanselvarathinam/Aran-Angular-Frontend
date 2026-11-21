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

  // --- NearFix Platform Ratings (Synthetic provider service reviews) ---
  readonly nearfixRawDistribution = [
    { stars: 5, count: 72 },
    { stars: 4, count: 38 },
    { stars: 3, count: 12 },
    { stars: 2, count: 4 },
    { stars: 1, count: 2 },
  ];

  readonly nearfixReviews: ReviewItem[] = [
    {
      id: 'nf-rev-1',
      authorName: 'Dilshan M.',
      rating: 5,
      date: 'Today',
      comment: 'Quick and professional service. Highly recommend!',
      appBadge: 'Plumbing Repair',
    },
    {
      id: 'nf-rev-2',
      authorName: 'Tharushi K.',
      rating: 4,
      date: 'Yesterday',
      comment: 'Good work and on time.',
      appBadge: 'Electrical Service',
    },
  ];

  // --- RescueLink LK App Ratings (Synthetic mobile app usability & alert clarity reviews) ---
  // Note: Disaster triage, SOS urgency, aid eligibility, and rescue outcomes are NEVER rated.
  readonly rescuelinkRawDistribution = [
    { stars: 5, count: 48 },
    { stars: 4, count: 12 },
    { stars: 3, count: 3 },
    { stars: 2, count: 1 },
    { stars: 1, count: 0 },
  ];

  readonly rescuelinkReviews: ReviewItem[] = [
    {
      id: 'rl-rev-1',
      authorName: 'Kavinda P.',
      rating: 5,
      date: '2 days ago',
      comment: 'Disaster alert push notifications were clear, and the offline evacuation map loaded quickly without mobile data.',
      appBadge: 'Disaster Alert Clarity',
    },
    {
      id: 'rl-rev-2',
      authorName: 'Nirosha S.',
      rating: 4,
      date: 'Last week',
      comment: 'Clean user interface and high-contrast text made checking neighborhood flood advisory zones simple and fast.',
      appBadge: 'UI Navigation & Accessibility',
    },
    {
      id: 'rl-rev-3',
      authorName: 'Mohamed A.',
      rating: 5,
      date: '3 weeks ago',
      comment: 'Bilingual Sinhala and Tamil emergency notices were easy to read and shelter capacity indicators updated smoothly.',
      appBadge: 'Bilingual Notice Clarity',
    },
  ];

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
    return Number((this.nearfixTotalPoints / this.nearfixTotalReviews).toFixed(2));
  }

  get nearfixFormattedAverage(): string {
    return (this.nearfixTotalPoints / this.nearfixTotalReviews).toFixed(1);
  }

  get nearfixDistribution(): RatingDistribution[] {
    const total = this.nearfixTotalReviews;
    return this.nearfixRawDistribution.map((item) => ({
      stars: item.stars,
      count: item.count,
      percentage: Number(((item.count / total) * 100).toFixed(1)),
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
    return Number((this.rescuelinkTotalPoints / this.rescuelinkTotalReviews).toFixed(2));
  }

  get rescuelinkFormattedAverage(): string {
    return (this.rescuelinkTotalPoints / this.rescuelinkTotalReviews).toFixed(1);
  }

  get rescuelinkDistribution(): RatingDistribution[] {
    const total = this.rescuelinkTotalReviews;
    return this.rescuelinkRawDistribution.map((item) => ({
      stars: item.stars,
      count: item.count,
      percentage: Number(((item.count / total) * 100).toFixed(1)),
    }));
  }
}
