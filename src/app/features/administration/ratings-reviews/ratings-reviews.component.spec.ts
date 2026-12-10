import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RatingsReviewsComponent } from './ratings-reviews.component';

describe('RatingsReviewsComponent', () => {
  let component: RatingsReviewsComponent;
  let fixture: ComponentFixture<RatingsReviewsComponent>;
  let compiled: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RatingsReviewsComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(RatingsReviewsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    compiled = fixture.nativeElement as HTMLElement;
  });

  it('should create the ratings & reviews component', () => {
    expect(component).toBeTruthy();
  });

  it('should render page title and Demo Data badge', () => {
    expect(compiled.querySelector('h1')?.textContent).toContain('Ratings & Reviews');
    const badge = compiled.querySelector('span.bg-\\[\\#1976d2\\]');
    expect(badge?.textContent).toContain('Demo Data');
  });

  it('should default to NearFix tab and allow tab switching', () => {
    // Initial state: NearFix
    expect(component.activeTab()).toBe('nearfix');
    expect(compiled.querySelector('#panel-nearfix')).not.toBeNull();
    expect(compiled.querySelector('#panel-rescuelink')).toBeNull();

    // Click RescueLink tab button
    const rescuelinkTabBtn = compiled.querySelector('#tab-rescuelink') as HTMLButtonElement;
    rescuelinkTabBtn.click();
    fixture.detectChanges();

    expect(component.activeTab()).toBe('rescuelink');
    expect(compiled.querySelector('#panel-rescuelink')).not.toBeNull();
    expect(compiled.querySelector('#panel-nearfix')).toBeNull();

    // Click NearFix tab button to switch back
    const nearfixTabBtn = compiled.querySelector('#tab-nearfix') as HTMLButtonElement;
    nearfixTabBtn.click();
    fixture.detectChanges();

    expect(component.activeTab()).toBe('nearfix');
    expect(compiled.querySelector('#panel-nearfix')).not.toBeNull();
    expect(compiled.querySelector('#panel-rescuelink')).toBeNull();
  });

  it('should display NearFix metrics and customer reviews accurately', () => {
    expect(component.nearfixTotalReviews).toBe(128);
    expect(component.nearfixFormattedAverage).toBe('4.4');
    expect(component.nearfixAverageRating).toBe(4.36);

    expect(compiled.textContent).toContain('4.4');
    expect(compiled.textContent).toContain('(128 reviews)');

    // Distribution breakdown
    expect(component.nearfixDistribution.map((d) => d.count)).toEqual([72, 38, 12, 4, 2]);

    // NearFix reviews
    expect(compiled.textContent).toContain('Dilshan M.');
    expect(compiled.textContent).toContain('Quick and professional service');
    expect(compiled.textContent).toContain('Tharushi K.');
    expect(compiled.textContent).toContain('Good work and on time');
  });

  it('should label RescueLink LK tab as Proposed · Demo only and show app experience reviews', () => {
    component.selectTab('rescuelink');
    fixture.detectChanges();

    // Check tab button and badge
    const rescuelinkTabBtn = compiled.querySelector('#tab-rescuelink');
    expect(rescuelinkTabBtn?.textContent).toContain('RescueLink LK');
    expect(rescuelinkTabBtn?.textContent).toContain('Proposed · Demo only');

    // Check separate score
    expect(component.rescuelinkTotalReviews).toBe(64);
    expect(component.rescuelinkFormattedAverage).toBe('4.7');
    expect(component.rescuelinkAverageRating).toBe(4.67);
    expect(compiled.textContent).toContain('4.7');
    expect(compiled.textContent).toContain('(64 reviews)');

    // Check policy statement prohibiting rating of emergency operations
    expect(compiled.textContent).toContain('Emergency SOS response urgency');
    expect(compiled.textContent).toContain('never subject to public ratings');

    // Check synthetic app reviews
    expect(compiled.textContent).toContain('Kavinda P.');
    expect(compiled.textContent).toContain('Disaster alert push notifications were clear');
    expect(compiled.textContent).toContain('Nirosha S.');
    expect(compiled.textContent).toContain('flood advisory zones simple');
  });

  it('should keep NearFix and RescueLink LK ratings separate without blending', () => {
    expect(component.nearfixTotalReviews).not.toEqual(component.rescuelinkTotalReviews);
    expect(component.nearfixAverageRating).not.toEqual(component.rescuelinkAverageRating);
    expect(component.nearfixReviews.length).toBe(2);
    expect(component.rescuelinkReviews.length).toBe(3);
  });

  it('should ensure page root has w-full min-w-0 without max-w-* or mx-auto', () => {
    const root = compiled.firstElementChild as HTMLElement;
    expect(root.classList.contains('w-full')).toBe(true);
    expect(root.classList.contains('min-w-0')).toBe(true);
    expect(root.className).not.toMatch(/max-w-/);
    expect(root.className).not.toMatch(/\bmx-auto\b/);
  });
});
