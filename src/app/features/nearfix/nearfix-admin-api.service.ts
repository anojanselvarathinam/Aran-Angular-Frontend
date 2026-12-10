import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE } from '../../core/config/api.config';

/**
 * Read-only NearFix administrator API (AdminNearFixReadController and AdminJobReviewController,
 * SharedAdmin policy). Responses are validated so a malformed body becomes an error, never empty data.
 */

/** Statuses the backend accepts as filters; anything else is rejected with 400. */
export const BOOKING_STATUSES = ['Pending', 'Accepted', 'Rejected', 'Cancelled', 'Expired', 'Terminated'] as const;
export const BOOKING_TYPES = ['Advance', 'SameDay', 'Instant', 'Legacy'] as const;
export const JOB_STATUSES = [
  'Pending', 'InProgress', 'AwaitingConfirmation', 'Disputed', 'Completed', 'Cancelled', 'Terminated',
] as const;
export const REVIEW_QUEUE_STATUSES = ['AwaitingConfirmation', 'Disputed'] as const;
export const NEARFIX_MAX_PAGE_SIZE = 100;

/** Turns a backend enum name such as "AwaitingConfirmation" into "Awaiting confirmation". */
export function humanizeNearFixEnum(name: string): string {
  const words = name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export interface AdminPage<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface AdminBooking {
  bookingId: string;
  customerUserId: string;
  providerId: string;
  serviceId: string;
  categoryId: string;
  status: string;
  bookingType: string;
  createdAtUtc: string;
  preferredAtUtc: string;
  cancelledAtUtc: string | null;
  cancelledByUserId: string | null;
  reason: string | null;
  jobId: string | null;
  transportChargeEligible: boolean;
  agreedTransportRateLkrPerKm: number | null;
  agreedDistanceKm: number | null;
  agreedTransportChargeLkr: number | null;
  agreedLabourChargeLkr: number | null;
}

export interface AdminJob {
  jobId: string;
  bookingId: string;
  customerUserId: string;
  providerId: string;
  status: string;
  createdAtUtc: string;
  startedAtUtc: string | null;
  workCompletedAtUtc: string | null;
  confirmedAtUtc: string | null;
  terminatedAtUtc: string | null;
  arrivalStatus: string | null;
  startWorkStatus: string | null;
  completionReviewStatus: string | null;
  paymentId: string | null;
  paymentStatus: string | null;
  labourChargeLkr: number | null;
}

export interface StatusHistoryEntry {
  previousStatus: string | null;
  newStatus: string;
  reason: string | null;
  createdAtUtc: string;
}

export interface CompletionReviewQueueItem {
  jobId: string;
  bookingId: string;
  jobStatus: string;
  workCompletedAtUtc: string | null;
  reviewId: string | null;
  reviewStatus: string | null;
}

export interface CompletionReview {
  reviewId: string;
  source: string;
  status: string;
  customerReason: string | null;
  createdAtUtc: string;
  reviewedAtUtc: string | null;
  adminNote: string | null;
}

/** Completion case for one job. Arrival coordinates are deliberately not mapped. */
export interface JobCase {
  jobStatus: string;
  bookingStatus: string;
  workCompletedAtUtc: string | null;
  completionResponseDueAtUtc: string | null;
  arrival: { status: string; reportedAtUtc: string; decidedAtUtc: string | null; disputeReason: string | null } | null;
  reviews: CompletionReview[];
  issueCount: number;
  resolutions: { outcome: string; reason: string; createdAtUtc: string }[];
}

export interface BookingFilter {
  status?: string | null;
  type?: string | null;
  fromUtc?: string | null;
  toUtc?: string | null;
}

@Injectable({ providedIn: 'root' })
export class NearFixAdminApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${API_BASE}/admin/nearfix`;

  bookings(page: number, pageSize: number, filter: BookingFilter = {}): Observable<AdminPage<AdminBooking>> {
    return this.http
      .get<unknown>(`${this.base}/bookings`, { params: pageParams(page, pageSize, filter) })
      .pipe(map((body) => parsePage(body, parseBooking)));
  }

  booking(id: string): Observable<AdminBooking> {
    return this.http.get<unknown>(`${this.base}/bookings/${id}`).pipe(map(parseBooking));
  }

  bookingHistory(id: string): Observable<StatusHistoryEntry[]> {
    return this.http.get<unknown>(`${this.base}/bookings/${id}/history`).pipe(map((body) => parseList(body, parseHistory)));
  }

  jobs(page: number, pageSize: number, filter: BookingFilter = {}): Observable<AdminPage<AdminJob>> {
    return this.http
      .get<unknown>(`${this.base}/jobs`, { params: pageParams(page, pageSize, filter) })
      .pipe(map((body) => parsePage(body, parseJob)));
  }

  job(id: string): Observable<AdminJob> {
    return this.http.get<unknown>(`${this.base}/jobs/${id}`).pipe(map(parseJob));
  }

  jobHistory(id: string): Observable<StatusHistoryEntry[]> {
    return this.http.get<unknown>(`${this.base}/jobs/${id}/history`).pipe(map((body) => parseList(body, parseHistory)));
  }

  reviewQueue(page: number, pageSize: number, status: string | null): Observable<AdminPage<CompletionReviewQueueItem>> {
    return this.http
      .get<unknown>(`${this.base}/jobs/completion-review`, { params: pageParams(page, pageSize, { status }) })
      .pipe(map((body) => parsePage(body, parseQueueItem)));
  }

  jobCase(jobId: string): Observable<JobCase> {
    return this.http.get<unknown>(`${this.base}/jobs/completion-review/${jobId}/case`).pipe(map(parseCase));
  }

  /** Display name only; the customer's login identifier is never mapped. */
  customerName(userId: string): Observable<string | null> {
    return this.http.get<unknown>(`${this.base}/customers/${userId}`).pipe(map((body) => optString(record(body)['displayName'])));
  }

  /** Provider display name and the name of one of its services. */
  providerAndService(providerId: string, serviceId: string): Observable<{ providerName: string | null; serviceName: string | null }> {
    return this.http.get<unknown>(`${this.base}/providers/${providerId}`).pipe(
      map((body) => {
        const detail = record(body);
        const services = list(detail['services']).map(record);
        return {
          providerName: optString(record(detail['provider'])['displayName']),
          serviceName: optString(services.find((s) => s['serviceId'] === serviceId)?.['name']),
        };
      })
    );
  }
}

function pageParams(page: number, pageSize: number, filter: BookingFilter): HttpParams {
  let params = new HttpParams().set('page', page).set('pageSize', Math.min(pageSize, NEARFIX_MAX_PAGE_SIZE));
  for (const [key, value] of Object.entries(filter)) {
    if (value) params = params.set(key, value);
  }
  return params;
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Unexpected NearFix admin response.');
  return value as Record<string, unknown>;
}

/** A required array; a missing or non-array value is malformed, never an empty list. */
function list(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new Error('Unexpected NearFix admin response.');
  return value;
}

function bool(value: unknown): boolean {
  if (typeof value !== 'boolean') throw new Error('Unexpected NearFix admin response.');
  return value;
}

function count(value: unknown, min: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min) throw new Error('Unexpected NearFix admin page.');
  return value;
}

function str(value: unknown): string {
  if (typeof value !== 'string' || !value) throw new Error('Unexpected NearFix admin response.');
  return value;
}

/** Null or absent means not recorded; any other non-string is malformed. */
function optString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') throw new Error('Unexpected NearFix admin response.');
  return value.trim() ? value : null;
}

/** Null or absent means not recorded; any other non-number is malformed, never shown as zero. */
function optNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('Unexpected NearFix admin response.');
  return value;
}

/** AdminPage<T>: every field is required; counts must be consistent with the returned items. */
export function parsePage<T>(body: unknown, item: (row: unknown) => T): AdminPage<T> {
  const page = record(body);
  const result = {
    items: list(page['items']).map(item),
    page: count(page['page'], 1),
    pageSize: count(page['pageSize'], 1),
    totalCount: count(page['totalCount'], 0),
  };
  if (result.items.length > result.pageSize || result.items.length > result.totalCount)
    throw new Error('Unexpected NearFix admin page.');
  return result;
}

function parseList<T>(body: unknown, item: (row: unknown) => T): T[] {
  return list(body).map(item);
}

export function parseBooking(body: unknown): AdminBooking {
  const r = record(body);
  return {
    bookingId: str(r['bookingId']),
    customerUserId: str(r['customerUserId']),
    providerId: str(r['providerId']),
    serviceId: str(r['serviceId']),
    categoryId: str(r['categoryId']),
    status: str(r['status']),
    bookingType: str(r['bookingType']),
    createdAtUtc: str(r['createdAtUtc']),
    preferredAtUtc: str(r['preferredAtUtc']),
    cancelledAtUtc: optString(r['cancelledAtUtc']),
    cancelledByUserId: optString(r['cancelledByUserId']),
    reason: optString(r['reason']),
    jobId: optString(r['jobId']),
    transportChargeEligible: bool(r['transportChargeEligible']),
    agreedTransportRateLkrPerKm: optNumber(r['agreedTransportRateLkrPerKm']),
    agreedDistanceKm: optNumber(r['agreedDistanceKm']),
    agreedTransportChargeLkr: optNumber(r['agreedTransportChargeLkr']),
    agreedLabourChargeLkr: optNumber(r['agreedLabourChargeLkr']),
  };
}

export function parseJob(body: unknown): AdminJob {
  const r = record(body);
  return {
    jobId: str(r['jobId']),
    bookingId: str(r['bookingId']),
    customerUserId: str(r['customerUserId']),
    providerId: str(r['providerId']),
    status: str(r['status']),
    createdAtUtc: str(r['createdAtUtc']),
    startedAtUtc: optString(r['startedAtUtc']),
    workCompletedAtUtc: optString(r['workCompletedAtUtc']),
    confirmedAtUtc: optString(r['confirmedAtUtc']),
    terminatedAtUtc: optString(r['terminatedAtUtc']),
    arrivalStatus: optString(r['arrivalStatus']),
    startWorkStatus: optString(r['startWorkStatus']),
    completionReviewStatus: optString(r['completionReviewStatus']),
    paymentId: optString(r['paymentId']),
    paymentStatus: optString(r['paymentStatus']),
    labourChargeLkr: optNumber(r['labourChargeLkr']),
  };
}

function parseHistory(body: unknown): StatusHistoryEntry {
  const r = record(body);
  return {
    previousStatus: optString(r['previousStatus']),
    newStatus: str(r['newStatus']),
    reason: optString(r['reason']),
    createdAtUtc: str(r['createdAtUtc']),
  };
}

function parseQueueItem(body: unknown): CompletionReviewQueueItem {
  const r = record(body);
  return {
    jobId: str(r['jobId']),
    bookingId: str(r['bookingId']),
    jobStatus: str(r['jobStatus']),
    workCompletedAtUtc: optString(r['workCompletedAtUtc']),
    reviewId: optString(r['reviewId']),
    reviewStatus: optString(r['reviewStatus']),
  };
}

/** AdminJobCaseResponse: Reviews, Issues and Resolutions are non-null arrays in the backend contract. */
export function parseCase(body: unknown): JobCase {
  const r = record(body);
  const arrival = r['arrival'] === null || r['arrival'] === undefined ? null : record(r['arrival']);
  return {
    jobStatus: str(r['jobStatus']),
    bookingStatus: str(r['bookingStatus']),
    workCompletedAtUtc: optString(r['workCompletedAtUtc']),
    completionResponseDueAtUtc: optString(r['completionResponseDueAtUtc']),
    arrival: arrival && {
      status: str(arrival['status']),
      reportedAtUtc: str(arrival['reportedAtUtc']),
      decidedAtUtc: optString(arrival['decidedAtUtc']),
      disputeReason: optString(arrival['disputeReason']),
    },
    reviews: list(r['reviews']).map((row) => {
      const v = record(row);
      return {
        reviewId: str(v['reviewId']),
        source: str(v['source']),
        status: str(v['status']),
        customerReason: optString(v['customerReason']),
        createdAtUtc: str(v['createdAtUtc']),
        reviewedAtUtc: optString(v['reviewedAtUtc']),
        adminNote: optString(v['adminNote']),
      };
    }),
    // Issue text is not displayed, but each entry is checked so a malformed list is never counted.
    issueCount: list(r['issues']).map((row) => str(record(row)['issueId'])).length,
    resolutions: list(r['resolutions']).map((row) => {
      const v = record(row);
      return { outcome: str(v['outcome']), reason: str(v['reason']), createdAtUtc: str(v['createdAtUtc']) };
    }),
  };
}
