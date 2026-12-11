import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { RatingsReviewsComponent } from './ratings-reviews.component';

const URL = '/api/admin/nearfix/reviews';

// JobRating as the admin endpoint serialises it, including identifiers the page must never show.
function rating(id: string, extra: Record<string, unknown> = {}) {
  return {
    ratingId: id, jobId: `job-${id}`,
    reviewerUserId: 'reviewer-secret-id', reviewedUserId: 'reviewed-secret-id', providerId: 'provider-secret-id',
    direction: 'CustomerToProvider', stars: 4, reviewText: `Text ${id}`,
    submittedAtUtc: '2026-12-10T08:00:00Z', publishedAtUtc: '2026-12-10T09:00:00Z',
    moderationStatus: 'Clear', reportedAtUtc: null, reportedByUserId: 'reporter-secret-id', reportReason: 'private reason',
    job: null,
    ...extra,
  };
}

describe('RatingsReviewsComponent (live NearFix admin reviews)', () => {
  let fixture: ComponentFixture<RatingsReviewsComponent>;
  let component: RatingsReviewsComponent;
  let http: HttpTestingController;
  let compiled: HTMLElement;

  const byTestId = (id: string): HTMLElement | null => compiled.querySelector(`[data-testid="${id}"]`);
  const text = (id: string) => byTestId(id)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const expectList = (): TestRequest => http.expectOne((r) => r.method === 'GET' && r.url === URL);
  const render = () => fixture.detectChanges();

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RatingsReviewsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RatingsReviewsComponent);
    component = fixture.componentInstance;
    compiled = fixture.nativeElement as HTMLElement;
    render();
  });

  afterEach(() => http.verify());

  it('requests the first server page without a status filter and shows loading first', () => {
    expect(byTestId('reviews-loading')).not.toBeNull();
    expect(text('nearfix-total')).toContain('…');
    const req = expectList();
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('pageSize')).toBe('20');
    expect(req.request.params.has('status')).toBe(false);
    req.flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
  });

  it('shows reviews in every moderation state with the server total, not the page length', () => {
    expectList().flush({
      items: [
        rating('a'),
        rating('b', { moderationStatus: 'Hidden', stars: 1, direction: 'ProviderToCustomer' }),
        rating('c', { moderationStatus: 'Reported', publishedAtUtc: null, reviewText: null }),
      ],
      page: 1, pageSize: 20, totalCount: 57,
    });
    render();

    expect(text('nearfix-total')).toContain('57 reviews');
    expect(text('nearfix-showing')).toContain('latest 3 of 57');
    expect(text('review-a')).toContain('Customer review of provider');
    expect(text('review-a')).toContain('Not flagged');
    expect(text('review-a')).toContain('Text a');
    expect(text('review-b')).toContain('Provider review of customer');
    expect(text('review-b')).toContain('Hidden');
    expect(text('review-c')).toContain('Reported · Unpublished');
    expect(text('review-c')).toContain('No written review.');
    expect(compiled.querySelector('[data-testid="review-a"] [aria-label="4 out of 5 stars"]')).not.toBeNull();
  });

  it('never shows identifiers or report details', () => {
    expectList().flush({ items: [rating('a', { moderationStatus: 'Reported' })], page: 1, pageSize: 20, totalCount: 1 });
    render();
    const content = compiled.textContent ?? '';
    for (const secret of ['reviewer-secret-id', 'reviewed-secret-id', 'provider-secret-id', 'reporter-secret-id', 'private reason']) {
      expect(content).not.toContain(secret);
    }
  });

  it('does not compute an average or distribution from one page', () => {
    expectList().flush({ items: [rating('a', { stars: 5 }), rating('b', { stars: 1 })], page: 1, pageSize: 20, totalCount: 40 });
    render();
    expect(text('nearfix-average')).toBe('Not available');
    expect(text('nearfix-distribution')).toContain('Not available');
    expect(compiled.textContent).not.toContain('3.0');
  });

  it('shows an empty state when there are no ratings', () => {
    expectList().flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
    render();
    expect(byTestId('reviews-empty')).not.toBeNull();
    expect(text('nearfix-total')).toContain('0 reviews');
  });

  it('shows an error with retry instead of an empty list when loading fails', () => {
    expectList().flush({}, { status: 403, statusText: 'Forbidden' });
    render();
    expect(text('reviews-error')).toContain('not authorized');
    expect(text('nearfix-total')).toContain('N/A');
    expect(byTestId('reviews-empty')).toBeNull();

    (compiled.querySelector('[data-testid="reviews-error"] button') as HTMLButtonElement).click();
    expectList().flush({ items: [rating('a')], page: 1, pageSize: 20, totalCount: 1 });
    render();
    expect(byTestId('review-a')).not.toBeNull();
  });

  it('treats a malformed rating as an error, not as data', () => {
    expectList().flush({ items: [rating('a', { stars: 9 })], page: 1, pageSize: 20, totalCount: 1 });
    render();
    expect(byTestId('reviews-error')).not.toBeNull();
  });

  it('shows RescueLink ratings as Not available', () => {
    expectList().flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
    component.selectTab('rescuelink');
    render();
    expect(text('rescuelink-not-available')).toContain('Not available');
    expect(compiled.textContent).not.toContain('Demo');
  });
});
