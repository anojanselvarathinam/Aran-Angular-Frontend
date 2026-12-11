import { describe, expect, it } from 'vitest';
import { humanizeNearFixEnum, parseBooking, parseCase, parseJob, parsePage } from './nearfix-admin-api.service';

const booking = (extra: Record<string, unknown> = {}) => ({
  bookingId: 'b1', customerUserId: 'c1', providerId: 'p1', serviceId: 's1', categoryId: 'k1', status: 'Accepted',
  bookingType: 'Advance', createdAtUtc: '2026-12-09T10:00:00Z', preferredAtUtc: '2026-12-10T09:00:00Z',
  cancelledAtUtc: null, cancelledByUserId: null, reason: null, jobId: null, transportChargeEligible: false,
  agreedTransportRateLkrPerKm: null, agreedDistanceKm: null, agreedTransportChargeLkr: null, agreedLabourChargeLkr: 8000,
  ...extra,
});

const jobCase = (extra: Record<string, unknown> = {}) => ({
  jobStatus: 'Completed', bookingStatus: 'Accepted', workCompletedAtUtc: null, completionResponseDueAtUtc: null,
  arrival: null, reviews: [], issues: [], resolutions: [], ...extra,
});

describe('NearFix admin response parsing', () => {
  it('maps null optional fields to null, never to zero or false', () => {
    const b = parseBooking(booking({ agreedLabourChargeLkr: null }));
    expect(b.agreedLabourChargeLkr).toBeNull();
    expect(b.jobId).toBeNull();
    const j = parseJob({ jobId: 'j1', bookingId: 'b1', customerUserId: 'c1', providerId: 'p1', status: 'Pending', createdAtUtc: 'x' });
    expect(j.labourChargeLkr).toBeNull();
    expect(j.paymentStatus).toBeNull();
  });

  it('rejects malformed optional values instead of hiding them as "not recorded"', () => {
    expect(() => parseBooking(booking({ agreedLabourChargeLkr: '8000' }))).toThrow();
    expect(() => parseBooking(booking({ jobId: 42 }))).toThrow();
    expect(() => parseBooking(booking({ transportChargeEligible: undefined }))).toThrow();
    expect(() => parseBooking(booking({ transportChargeEligible: 'true' }))).toThrow();
  });

  it('requires every AdminPage field and consistent counts', () => {
    const ok = parsePage({ items: [booking()], page: 1, pageSize: 25, totalCount: 1 }, parseBooking);
    expect(ok.totalCount).toBe(1);
    expect(() => parsePage({ items: [], page: 1, totalCount: 0 }, parseBooking)).toThrow(); // pageSize missing
    expect(() => parsePage({ items: [booking()], page: 1, pageSize: 25, totalCount: 0 }, parseBooking)).toThrow();
    expect(() => parsePage({ items: [], page: 0, pageSize: 25, totalCount: 0 }, parseBooking)).toThrow();
    expect(() => parsePage({ items: [], page: 1, pageSize: 25, totalCount: -1 }, parseBooking)).toThrow();
    expect(() => parsePage({ items: null, page: 1, pageSize: 25, totalCount: 0 }, parseBooking)).toThrow();
  });

  it('treats missing or malformed case arrays as errors, and empty arrays as confirmed absence', () => {
    const empty = parseCase(jobCase());
    expect(empty.reviews).toEqual([]);
    expect(empty.issueCount).toBe(0);
    expect(empty.resolutions).toEqual([]);
    expect(empty.arrival).toBeNull();

    expect(() => parseCase(jobCase({ reviews: undefined }))).toThrow();
    expect(() => parseCase(jobCase({ issues: null }))).toThrow();
    expect(() => parseCase(jobCase({ resolutions: {} }))).toThrow();
    expect(() => parseCase(jobCase({ issues: [{ description: 'no id' }] }))).toThrow();
    expect(() => parseCase(jobCase({ reviews: [{ reviewId: 'r1' }] }))).toThrow();
    expect(() => parseCase(jobCase({ arrival: 'yes' }))).toThrow();

    const counted = parseCase(jobCase({ issues: [{ issueId: 'i1' }, { issueId: 'i2' }] }));
    expect(counted.issueCount).toBe(2);
  });

  it('humanizes backend enum names locally', () => {
    expect(humanizeNearFixEnum('AwaitingConfirmation')).toBe('Awaiting confirmation');
    expect(humanizeNearFixEnum('Paid')).toBe('Paid');
  });
});
