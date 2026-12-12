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

/** Filters accepted by GET payments and commissions (AdminQuery). */
export interface PaymentFilter {
  status?: string | null;
  method?: string | null;
  isSimulated?: 'true' | 'false' | null;
  jobId?: string | null;
  fromUtc?: string | null;
  toUtc?: string | null;
}

/** Payment statuses and methods the backend accepts as filters; anything else is rejected with 400. */
export const PAYMENT_STATUSES = ['Paid', 'Pending', 'AwaitingCashConfirmation', 'Failed'] as const;
export const PAYMENT_METHODS = ['Cash', 'Card'] as const;

/** AdminPayment. Amounts are non-null decimals in the backend, so a 0 here is a recorded zero. */
export interface AdminPayment {
  paymentId: string;
  jobId: string;
  providerId: string;
  customerUserId: string;
  method: string;
  status: string;
  isSimulated: boolean;
  labourLkr: number;
  transportLkr: number;
  totalLkr: number;
  /** Set by the backend only when the payment becomes Paid. */
  commissionLkr: number;
  previousCommissionDeductedLkr: number;
  netCardEarningsLkr: number;
  commissionVersionId: string;
  createdAtUtc: string;
  paidAtUtc: string | null;
}

/** AdminCommission: one row per Paid payment. */
export interface AdminCommission {
  paymentId: string;
  jobId: string;
  providerId: string;
  rateVersionId: string;
  paidAtUtc: string;
  calculatedLkr: number;
  dueLkr: number;
  collectedLkr: number;
  realOutstandingLkr: number;
  simulatedDeductedLkr: number;
}

export interface AdminFinance {
  realPaidLabourLkr: number;
  realPaidTransportLkr: number;
  realCommissionCalculatedLkr: number;
  realCommissionCollectedLkr: number;
  realOutstandingCommissionLkr: number;
  simulatedCardPaymentsLkr: number;
  simulatedCommissionDeductionsLkr: number;
  simulatedProviderEarningsLkr: number;
}

export interface ProviderFinance {
  providerId: string;
  finance: AdminFinance;
  realNetEarningsLkr: number;
  paidCashReceipts: number;
  paidSimulatedCards: number;
}

export interface CommissionRates {
  firstRatePercent: number;
  secondRatePercent: number;
  remainingRatePercent: number;
  versionId: string;
  effectiveAtUtc: string;
}

const SERVICE_CATEGORIES_URL = `${API_BASE}/nearfix/service-categories`;
/** SaveServiceCategoryRequest: Name is required, at most 150 characters (trimmed by the server). */
export const SERVICE_CATEGORY_NAME_MAX = 150;

/** ServiceCategoryResponse. The backend reports no provider or service counts. */
export interface AdminServiceCategory {
  categoryId: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Complaint statuses, categories and complainant roles the backend accepts as filters. */
export const COMPLAINT_STATUSES = ['Pending', 'UnderReview', 'Resolved', 'Rejected'] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];
export const COMPLAINT_CATEGORIES = [
  'PaymentIssue', 'CommissionIssue', 'UserBehaviour', 'FraudReport', 'TechnicalIssue', 'AccountIssue', 'WorkStartExpiry', 'Other',
] as const;
export const COMPLAINANT_ROLES = ['Customer', 'Provider'] as const;
/** Backend limits for decision text (trimmed). */
export const COMPLAINT_TEXT_MIN = 3;
export const COMPLAINT_TEXT_MAX = 2000;

export interface ComplaintFilter {
  status?: string | null;
  category?: string | null;
  complainantRole?: string | null;
}

export interface ComplaintHistoryEntry {
  previousStatus: string | null;
  newStatus: string;
  /** Internal administrator reason; never shown to the complainant. */
  adminReason: string | null;
  /** Response sent to the complainant. */
  userResponse: string | null;
  createdAtUtc: string;
}

/**
 * ComplaintAdminDetail. The complainant's user id and history actor ids are deliberately not mapped.
 * The description is the complainant's own allegation, not a finding.
 */
export interface AdminComplaint {
  complaintId: string;
  complainantRole: string;
  category: string;
  description: string;
  jobId: string | null;
  relatedJobIssueId: string | null;
  relatedRatingId: string | null;
  status: string;
  finalResponse: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  history: ComplaintHistoryEntry[];
  relatedJobStatus: string | null;
  relatedJobIssueCategory: string | null;
  relatedRatingModerationStatus: string | null;
}

export const REVIEW_MODERATION_STATUSES = ['Clear', 'Reported', 'Hidden'] as const;
export const REVIEW_DIRECTIONS = ['CustomerToProvider', 'ProviderToCustomer'] as const;

/**
 * One rating from GET /api/admin/nearfix/reviews. Reviewer, reviewed-user and reporter identifiers in the
 * server response are deliberately not mapped, so they can never be displayed.
 */
export interface AdminReview {
  ratingId: string;
  jobId: string;
  direction: (typeof REVIEW_DIRECTIONS)[number];
  stars: number;
  reviewText: string | null;
  submittedAtUtc: string;
  /** Null until the rating is published. */
  publishedAtUtc: string | null;
  moderationStatus: (typeof REVIEW_MODERATION_STATUSES)[number];
}

export type NearFixReportKind ='bookings' | 'jobs' | 'finance';

/** One month of a report series, grouped by Sri Lanka calendar month on the server. */
export interface NearFixMonthly {
  year: number;
  month: number;
  count: number;
  amountLkr: number;
}

/**
 * AdminReport. Series keys: bookings = createdAtUtc, cancelledAtUtc; jobs = confirmedAtUtc, terminatedAtUtc,
 * complaintCreatedAtUtc; finance = realPaidAtUtc, realCommissionCalculatedAtPaidUtc, realCommissionCollectedAtUtc,
 * simulatedPaidAtUtc, simulatedProviderEarningsAtPaidUtc. Missing keys are malformed, never empty.
 */
export interface NearFixReport {
  from: string;
  toExclusive: string;
  series: Record<string, NearFixMonthly[]>;
  /** Finance only: current real outstanding commission (a stock, not a flow for the period). */
  currentRealOutstandingCommissionLkr: number | null;
}

export const NEARFIX_REPORT_SERIES: Readonly<Record<NearFixReportKind, readonly string[]>> = {
  bookings: ['createdAtUtc', 'cancelledAtUtc'],
  jobs: ['confirmedAtUtc', 'terminatedAtUtc', 'complaintCreatedAtUtc'],
  finance: ['realPaidAtUtc', 'realCommissionCalculatedAtPaidUtc', 'realCommissionCollectedAtUtc', 'simulatedPaidAtUtc', 'simulatedProviderEarningsAtPaidUtc'],
};

/** Approved progressive model: 10% of the first LKR 10,000, 15% of the next 40,000, 20% above 50,000. */
export const APPROVED_COMMISSION = { firstLimit: 10000, secondLimit: 50000, rates: [10, 15, 20] } as const;

/** Commission under the approved model, rounded to cents half away from zero (as the backend rounds). */
export function approvedCommissionLkr(labourLkr: number): number {
  const { firstLimit, secondLimit, rates } = APPROVED_COMMISSION;
  const cents =
    Math.min(labourLkr, firstLimit) * rates[0] +
    Math.min(Math.max(labourLkr - firstLimit, 0), secondLimit - firstLimit) * rates[1] +
    Math.max(labourLkr - secondLimit, 0) * rates[2];
  return Math.round(cents + Number.EPSILON) / 100;
}

export function ratesMatchApproved(rates: CommissionRates): boolean {
  const [a, b, c] = APPROVED_COMMISSION.rates;
  return rates.firstRatePercent === a && rates.secondRatePercent === b && rates.remainingRatePercent === c;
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

  /** Admin cancels a Pending or Accepted booking; the reason (3–1000 characters) is shared with both parties. */
  cancelBooking(id: string, reason: string): Observable<unknown> {
    return this.http.patch<unknown>(`${this.base}/bookings/${id}/cancel`, { reason: reason.trim() });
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

  payments(page: number, pageSize: number, filter: PaymentFilter = {}): Observable<AdminPage<AdminPayment>> {
    return this.http
      .get<unknown>(`${this.base}/payments`, { params: pageParams(page, pageSize, filter) })
      .pipe(map((body) => parsePage(body, parsePayment)));
  }

  /** Commission rows exist only for Paid payments; the status filter is not offered. */
  commissions(page: number, pageSize: number, filter: PaymentFilter = {}): Observable<AdminPage<AdminCommission>> {
    return this.http
      .get<unknown>(`${this.base}/commissions`, { params: pageParams(page, pageSize, { ...filter, status: null }) })
      .pipe(map((body) => parsePage(body, parseCommission)));
  }

  outstanding(page: number, pageSize: number): Observable<AdminPage<ProviderFinance>> {
    return this.http
      .get<unknown>(`${this.base}/commissions/outstanding`, { params: pageParams(page, pageSize, {}) })
      .pipe(map((body) => parsePage(body, parseProviderFinance)));
  }

  commissionRates(): Observable<CommissionRates> {
    return this.http.get<unknown>(`${this.base}/settings/commission`).pipe(map(parseRates));
  }

  complaints(page: number, pageSize: number, filter: ComplaintFilter = {}): Observable<AdminPage<AdminComplaint>> {
    return this.http
      .get<unknown>(`${this.base}/complaints`, { params: pageParams(page, pageSize, filter) })
      .pipe(map((body) => parsePage(body, parseComplaint)));
  }

  complaint(id: string): Observable<AdminComplaint> {
    return this.http.get<unknown>(`${this.base}/complaints/${id}`).pipe(map(parseComplaint));
  }

  /** Server-side complaint counts per status from the NearFix dashboard summary. */
  complaintCounts(): Observable<Record<ComplaintStatus, number>> {
    return this.http.get<unknown>(`${this.base}/dashboard/summary`).pipe(
      map((body) => {
        const counts = record(record(body)['complaintsByStatus']);
        return Object.fromEntries(COMPLAINT_STATUSES.map((s) => [s, count(counts[s], 0)])) as Record<ComplaintStatus, number>;
      })
    );
  }

  /** Pending → UnderReview. Notifies the complainant. */
  startComplaintReview(id: string): Observable<AdminComplaint> {
    return this.http.patch<unknown>(`${this.base}/complaints/${id}/start-review`, null).pipe(map(parseComplaint));
  }

  /** UnderReview → Resolved or Rejected, with an internal reason and a response shown to the complainant. */
  decideComplaint(id: string, decision: 'resolve' | 'reject', reason: string, userResponse: string): Observable<AdminComplaint> {
    return this.http
      .patch<unknown>(`${this.base}/complaints/${id}/${decision}`, { reason: reason.trim(), userResponse: userResponse.trim() })
      .pipe(map(parseComplaint));
  }

  /** All categories, inactive included (the backend requires the SharedAdmin policy for inactive ones). */
  serviceCategories(): Observable<AdminServiceCategory[]> {
    return this.http
      .get<unknown>(SERVICE_CATEGORIES_URL, { params: new HttpParams().set('includeInactive', true) })
      .pipe(map((body) => list(body).map(parseServiceCategory)));
  }

  createServiceCategory(name: string, description: string): Observable<AdminServiceCategory> {
    return this.http.post<unknown>(SERVICE_CATEGORIES_URL, categoryBody(name, description)).pipe(map(parseServiceCategory));
  }

  updateServiceCategory(id: string, name: string, description: string): Observable<AdminServiceCategory> {
    return this.http.put<unknown>(`${SERVICE_CATEGORIES_URL}/${id}`, categoryBody(name, description)).pipe(map(parseServiceCategory));
  }

  /** Ratings of every moderation state, newest submission first. */
  reviews(page: number, pageSize: number, status: string | null = null): Observable<AdminPage<AdminReview>> {
    return this.http
      .get<unknown>(`${this.base}/reviews`, { params: pageParams(page, pageSize, { status }) })
      .pipe(map((body) => parsePage(body, parseReview)));
  }

  /** Monthly report for Sri Lanka calendar dates [from, toExclusive), both `YYYY-MM-DD`. */
  report(kind: NearFixReportKind, from: string, toExclusive: string): Observable<NearFixReport> {
    return this.http
      .get<unknown>(`${this.base}/reports/${kind}`, { params: new HttpParams().set('from', from).set('toExclusive', toExclusive) })
      .pipe(map((body) => parseReport(body, kind)));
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

function pageParams(page: number, pageSize: number, filter: BookingFilter | PaymentFilter | ComplaintFilter): HttpParams {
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

/** A required amount or count: absent, null or non-numeric is malformed, so a 0 is always a recorded zero. */
function num(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('Unexpected NearFix admin response.');
  return value;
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

export function parsePayment(body: unknown): AdminPayment {
  const r = record(body);
  return {
    paymentId: str(r['paymentId']),
    jobId: str(r['jobId']),
    providerId: str(r['providerId']),
    customerUserId: str(r['customerUserId']),
    method: str(r['method']),
    status: str(r['status']),
    isSimulated: bool(r['isSimulated']),
    labourLkr: num(r['labourLkr']),
    transportLkr: num(r['transportLkr']),
    totalLkr: num(r['totalLkr']),
    commissionLkr: num(r['commissionLkr']),
    previousCommissionDeductedLkr: num(r['previousCommissionDeductedLkr']),
    netCardEarningsLkr: num(r['netCardEarningsLkr']),
    commissionVersionId: str(r['commissionVersionId']),
    createdAtUtc: str(r['createdAtUtc']),
    paidAtUtc: optString(r['paidAtUtc']),
  };
}

export function parseCommission(body: unknown): AdminCommission {
  const r = record(body);
  return {
    paymentId: str(r['paymentId']),
    jobId: str(r['jobId']),
    providerId: str(r['providerId']),
    rateVersionId: str(r['rateVersionId']),
    paidAtUtc: str(r['paidAtUtc']),
    calculatedLkr: num(r['calculatedLkr']),
    dueLkr: num(r['dueLkr']),
    collectedLkr: num(r['collectedLkr']),
    realOutstandingLkr: num(r['realOutstandingLkr']),
    simulatedDeductedLkr: num(r['simulatedDeductedLkr']),
  };
}

function parseFinance(body: unknown): AdminFinance {
  const r = record(body);
  return {
    realPaidLabourLkr: num(r['realPaidLabourLkr']),
    realPaidTransportLkr: num(r['realPaidTransportLkr']),
    realCommissionCalculatedLkr: num(r['realCommissionCalculatedLkr']),
    realCommissionCollectedLkr: num(r['realCommissionCollectedLkr']),
    realOutstandingCommissionLkr: num(r['realOutstandingCommissionLkr']),
    simulatedCardPaymentsLkr: num(r['simulatedCardPaymentsLkr']),
    simulatedCommissionDeductionsLkr: num(r['simulatedCommissionDeductionsLkr']),
    simulatedProviderEarningsLkr: num(r['simulatedProviderEarningsLkr']),
  };
}

export function parseProviderFinance(body: unknown): ProviderFinance {
  const r = record(body);
  return {
    providerId: str(r['providerId']),
    finance: parseFinance(r['finance']),
    realNetEarningsLkr: num(r['realNetEarningsLkr']),
    paidCashReceipts: count(r['paidCashReceipts'], 0),
    paidSimulatedCards: count(r['paidSimulatedCards'], 0),
  };
}

export function parseRates(body: unknown): CommissionRates {
  const r = record(body);
  return {
    firstRatePercent: num(r['firstRatePercent']),
    secondRatePercent: num(r['secondRatePercent']),
    remainingRatePercent: num(r['remainingRatePercent']),
    versionId: str(r['versionId']),
    effectiveAtUtc: str(r['effectiveAtUtc']),
  };
}
export function parseComplaint(body: unknown): AdminComplaint {
  const r = record(body);
  const c = record(r['complaint']);
  return {
    complaintId: str(c['complaintId']),
    complainantRole: str(c['complainantRole']),
    category: str(c['category']),
    description: str(c['description']),
    jobId: optString(c['jobId']),
    relatedJobIssueId: optString(c['relatedJobIssueId']),
    relatedRatingId: optString(c['relatedRatingId']),
    status: str(c['status']),
    finalResponse: optString(c['finalResponse']),
    createdAtUtc: str(c['createdAtUtc']),
    updatedAtUtc: str(c['updatedAtUtc']),
    history: list(r['history']).map((row) => {
      const h = record(row);
      return {
        previousStatus: optString(h['previousStatus']),
        newStatus: str(h['newStatus']),
        adminReason: optString(h['adminReason']),
        userResponse: optString(h['userResponse']),
        createdAtUtc: str(h['createdAtUtc']),
      };
    }),
    relatedJobStatus: optString(r['relatedJobStatus']),
    relatedJobIssueCategory: optString(r['relatedJobIssueCategory']),
    relatedRatingModerationStatus: optString(r['relatedRatingModerationStatus']),
  };
}
export function parseServiceCategory(body: unknown): AdminServiceCategory {
  const r = record(body);
  return {
    categoryId: str(r['categoryId']),
    name: str(r['name']),
    description: optString(r['description']),
    isActive: bool(r['isActive']),
    createdAt: str(r['createdAt']),
    updatedAt: str(r['updatedAt']),
  };
}

function categoryBody(name: string, description: string): { name: string; description: string | null } {
  return { name: name.trim(), description: description.trim() || null };
}

export function parseReport(body: unknown, kind: NearFixReportKind): NearFixReport {
  const report = record(body);
  const seriesRecord = record(report['series']);
  const series: Record<string, NearFixMonthly[]> = {};
  for (const key of NEARFIX_REPORT_SERIES[kind]) {
    series[key] = list(seriesRecord[key]).map((row) => {
      const point = record(row);
      return { year: count(point['year'], 1), month: count(point['month'], 1), count: count(point['count'], 0), amountLkr: num(point['amountLkr']) };
    });
  }
  return {
    from: str(report['from']),
    toExclusive: str(report['toExclusive']),
    series,
    currentRealOutstandingCommissionLkr: kind === 'finance' ? num(report['currentRealOutstandingCommissionLkr']) : null,
  };
}

export function parseReview(body: unknown): AdminReview {
  const row = record(body);
  const stars = count(row['stars'], 1);
  const direction = REVIEW_DIRECTIONS.find((d) => d === row['direction']);
  const moderationStatus = REVIEW_MODERATION_STATUSES.find((s) => s === row['moderationStatus']);
  if (stars > 5 || !direction || !moderationStatus) throw new Error('Unexpected NearFix admin response.');
  return {
    ratingId: str(row['ratingId']),
    jobId: str(row['jobId']),
    direction,
    stars,
    reviewText: optString(row['reviewText']),
    submittedAtUtc: str(row['submittedAtUtc']),
    publishedAtUtc: optString(row['publishedAtUtc']),
    moderationStatus,
  };
}
