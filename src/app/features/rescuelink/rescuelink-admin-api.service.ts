import { Injectable, InjectionToken, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { API_BASE } from '../../core/config/api.config';

// The backend serialises enums as numbers (no global string-enum converter), while some
// RescueLink endpoints return names. These lists mirror the backend enum order exactly.
export const RELIEF_STATUSES = ['Submitted', 'UnderReview', 'Approved', 'PartiallyFulfilled', 'Fulfilled', 'Rejected', 'Cancelled'] as const;
export const RELIEF_URGENCIES = ['Low', 'Normal', 'High', 'Critical'] as const;
export const DONATION_STATUSES = ['Pending', 'Accepted', 'Rejected', 'Withdrawn', 'AwaitingReceipt', 'PartiallyReceived', 'Received'] as const;
export const DONATION_CATEGORIES = ['Food', 'DrinkingWater', 'MedicalSupplies', 'TemporaryShelterSupplies', 'Clothing', 'BabySupplies', 'HygieneSupplies', 'Other'] as const;
export const DONATION_DELIVERY_METHODS = ['SelfDelivery', 'VolunteerCollection'] as const;
export const SOS_REVIEW_STATUSES = ['AwaitingReview', 'UnderReview', 'Reviewed'] as const;
export const DISASTER_VERIFICATION_STATUSES = ['Pending', 'Verified', 'Rejected'] as const;
export const DISASTER_PUBLICATION_STATUSES = ['Draft', 'Scheduled', 'Published', 'Archived'] as const;

export type DisasterVerification = (typeof DISASTER_VERIFICATION_STATUSES)[number];
export type DisasterPublication = (typeof DISASTER_PUBLICATION_STATUSES)[number];

/** DisasterInformationResponseDto (English fields). The backend records no district or severity. */
export interface AdminDisaster {
  id: string;
  title: string;
  content: string;
  category: string;
  sourceAttribution: string;
  verificationStatus: DisasterVerification;
  publicationStatus: DisasterPublication;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  /** Null means no expiry was specified. */
  expiresAt: string | null;
}

/** ShelterAdminResponseDto. The backend records no district, shelter type, occupancy or stale-report state. */
export interface AdminShelter {
  id: string;
  name: string;
  address: string | null;
  latitude: number;
  longitude: number;
  contactName: string | null;
  contactPhone: string | null;
  capacity: number;
  availablePlaces: number;
  facilities: string[];
  sourceAttribution: string;
  isVerified: boolean;
  createdAt: string;
  updatedAt: string;
  /** Null when no evacuation guidance exists; otherwise its admin verification flag. */
  evacuationGuidance: { isVerified: boolean } | null;
}

/** ShelterDto accepted by POST/PUT /api/rescuelink/admin/shelters. PUT replaces every field. */
export interface ShelterWrite {
  name: string;
  address: string | null;
  latitude: number;
  longitude: number;
  contactName: string | null;
  contactPhone: string | null;
  capacity: number;
  availablePlaces: number;
  facilities: string[];
  sourceAttribution: string;
  isVerified: boolean;
}

/** ReliefHubResponse from the public hub list, which returns active hubs only. */
export interface ReliefHub {
  id: string;
  name: string;
  district: string;
  isActive: boolean;
}

/** InventoryItemResponse. availableQuantity is already net of reserved stock. */
export interface HubInventoryItem {
  id: string;
  reliefHubId: string;
  name: string;
  category: string | null;
  unit: string;
  availableQuantity: number;
  reservedQuantity: number;
  distributedQuantity: number;
  updatedAt: string;
}

/** One relief request item group. Quantities are per (category, item, unit) and are never summed across units. */
export interface ReliefItemSummary {
  category: string;
  itemName: string;
  unit: string;
  requestLines: number;
  requestedQuantity: number;
}

/** ReliefReportDto: requested quantities only; delivered quantities are not reported by the server. */
export interface ReliefReport {
  requestCount: number;
  itemSummary: ReliefItemSummary[];
  statusSummary: StatusCount[];
  notes: string;
}

export type ReliefApiStatus = (typeof RELIEF_STATUSES)[number];
export type SosApiReviewStatus = (typeof SOS_REVIEW_STATUSES)[number];

/** Status changes the backend relief workflow accepts from an administrator (ReliefWorkflow.CanTransition). */
export const RELIEF_ADMIN_TRANSITIONS: Readonly<Record<ReliefApiStatus, readonly ReliefApiStatus[]>> = {
  Submitted: ['UnderReview', 'Cancelled'],
  UnderReview: ['Approved', 'Rejected', 'Cancelled'],
  Approved: ['PartiallyFulfilled', 'Fulfilled'],
  PartiallyFulfilled: ['Fulfilled'],
  Fulfilled: [],
  Rejected: [],
  Cancelled: [],
};

/** Relief review notes may only be saved while the request is still reviewable (ReliefWorkflow.CanReview). */
export const RELIEF_REVIEWABLE: readonly ReliefApiStatus[] = ['Submitted', 'UnderReview'];

/** Largest page each endpoint accepts. */
export const RELIEF_MAX_TAKE = 200;
export const SOS_MAX_PAGE_SIZE = 100;

/** Resolves an enum value sent as a number, numeric string or name; null when it is not a known member. */
export function enumName<T extends readonly string[]>(names: T, value: unknown): T[number] | null {
  if (typeof value === 'number') return Number.isInteger(value) ? names[value] ?? null : null;
  if (typeof value !== 'string' || !value.trim()) return null;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return names[Number(trimmed)] ?? null;
  return names.find((name) => name.toLowerCase() === trimmed.toLowerCase()) ?? null;
}

/** 'PartiallyFulfilled' -> 'Partially fulfilled'. */
export function humanizeEnum(name: string): string {
  const words = name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export interface StatusCount {
  status: string;
  count: number;
}

export interface RescueLinkAdminSummary {
  reliefRequests: number;
  reliefByStatus: StatusCount[];
  sos: { total: number; byReviewStatus: StatusCount[] };
  /** Published, verified, unexpired disaster alerts; null when the server omits the count. */
  publishedDisasters: number | null;
}

/** Count for one status in a server aggregate; statuses with no records are omitted by the server, so they are zero. */
export function statusCount(counts: readonly StatusCount[], status: string): number {
  return counts.find((entry) => entry.status === status)?.count ?? 0;
}

export type VolunteerApplicationStatus = 'Pending' | 'Approved' | 'Rejected' | 'Withdrawn';
export const VOLUNTEER_TASK_STAGES = [
  'Open',
  'Accepted',
  'ArrivedAtPickup',
  'Collected',
  'OnTheWay',
  'ArrivedAtDestination',
  'Delivered',
  'Cancelled',
] as const;
export type VolunteerTaskStage = (typeof VOLUNTEER_TASK_STAGES)[number];
export type VolunteerTaskConfirmationStatus = 'NotConfirmed' | 'Confirmed' | 'PartiallyConfirmed';

export interface AdminVolunteerApplication {
  applicationId: string;
  userId: string;
  displayName: string | null;
  accountStatus: string | null;
  applicationStatus: VolunteerApplicationStatus | string;
  isLatestApplication: boolean;
  hasVolunteerRole: boolean;
  submittedAtUtc: string;
  reviewedAtUtc: string | null;
  applicantDeclared: {
    district: string | null;
    availability: string | null;
  } | null;
  isOnline: boolean;
  lastSeenAtUtc: string | null;
  activeTaskId: string | null;
  completedTaskCount: number;
}

export interface AdminVolunteersPage {
  items: AdminVolunteerApplication[];
  page: number;
  pageSize: number;
  totalCount: number;
  distinctVolunteerCount: number;
}

export interface AdminVolunteerTaskSummary {
  taskId: string;
  taskCode: string;
  stage: VolunteerTaskStage | string;
  isOpen: boolean;
  donationId: string;
  reliefRequestId: string | null;
  pickupArea: string | null;
  dropoffArea: string | null;
  volunteerUserId: string | null;
  volunteerDisplayName: string | null;
  createdAtUtc: string;
  acceptedAtUtc: string | null;
  collectByUtc: string | null;
  collectionOverdue: boolean;
  pickedUpAtUtc: string | null;
  deliveredAtUtc: string | null;
  itemCount: number;
  isPartialDelivery: boolean;
  receiverConfirmation: VolunteerTaskConfirmationStatus | string;
}

export interface AdminVolunteerTasksPage {
  items: AdminVolunteerTaskSummary[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface AdminVolunteerTaskItem {
  deliveryItemId: string;
  name: string;
  category: string;
  unit: string;
  plannedQuantity: number;
  pickedUpQuantity: number | null;
  confirmedQuantity: number | null;
  missingQuantity: number | null;
}

export interface AdminVolunteerTaskAssignment {
  assignmentId: string;
  volunteerUserId: string;
  volunteerDisplayName: string | null;
  status: string;
  isCurrent: boolean;
  assignedAtUtc: string;
  respondedAtUtc: string | null;
  endReason: string | null;
}

export interface AdminVolunteerTaskHistory {
  previousStatus: string | null;
  newStatus: string;
  reason: string | null;
  actorRole: string;
  timestampUtc: string;
}

export interface AdminVolunteerTaskDetail {
  summary: AdminVolunteerTaskSummary;
  updatedAtUtc: string;
  pickupArrivedAtUtc: string | null;
  destinationArrivedAtUtc: string | null;
  items: AdminVolunteerTaskItem[];
  assignments: AdminVolunteerTaskAssignment[];
  history: AdminVolunteerTaskHistory[];
  receiverConfirmation: {
    status: VolunteerTaskConfirmationStatus | string;
    confirmedAtUtc: string | null;
    confirmedItemCount: number;
    totalConfirmedQuantity: number;
    totalMissingQuantity: number;
  } | null;
}

export interface SosPage {
  page: number;
  pageSize: number;
  total: number;
  items: Array<Record<string, unknown>>;
}

/**
 * Test-only switch for isolated UI specs: pages render their labelled demo fixtures instead of calling the API.
 * The application never provides it, so production pages always use live data.
 */
export const RESCUELINK_DEMO_MODE = new InjectionToken<boolean>('RESCUELINK_DEMO_MODE', { factory: () => false });

@Injectable({ providedIn: 'root' })
export class RescueLinkAdminApi {
  private readonly http = inject(HttpClient, { optional: true });
  private readonly demoMode = inject(RESCUELINK_DEMO_MODE);

  /** False only in demo mode (or without HttpClient); pages then show their labelled fixtures. */
  get available(): boolean {
    return this.http !== null && !this.demoMode;
  }

  summary(): Observable<RescueLinkAdminSummary> {
    return this.client().get<unknown>(`${API_BASE}/rescuelink/admin/dashboard/summary`).pipe(map(parseSummary));
  }

  reliefRequests(status: ReliefApiStatus | null, take = RELIEF_MAX_TAKE): Observable<Array<Record<string, unknown>>> {
    let params = new HttpParams().set('take', String(take));
    if (status) params = params.set('status', status);
    return this.client()
      .get<unknown>(`${API_BASE}/rescuelink/admin/relief-requests`, { params })
      .pipe(map((rows) => asRecords(rows, 'relief request list')));
  }

  reviewRelief(id: string, adminNotes: string): Observable<unknown> {
    return this.client().patch(`${API_BASE}/rescuelink/admin/relief-requests/${encodeURIComponent(id)}/review`, { adminNotes });
  }

  updateReliefStatus(id: string, status: ReliefApiStatus, note: string | null): Observable<unknown> {
    // ReliefStatusDto.Status is a numeric enum on the server.
    return this.client().patch(`${API_BASE}/rescuelink/admin/relief-requests/${encodeURIComponent(id)}/status`, {
      status: RELIEF_STATUSES.indexOf(status),
      note,
    });
  }

  sosPage(page: number, pageSize: number, status: SosApiReviewStatus | null): Observable<SosPage> {
    let params = new HttpParams().set('page', String(page)).set('pageSize', String(pageSize));
    if (status) params = params.set('status', status);
    return this.client().get<unknown>(`${API_BASE}/admin/sos`, { params }).pipe(map(parseSosPage));
  }

  sosDetail(id: string): Observable<Record<string, unknown>> {
    return this.client()
      .get<unknown>(`${API_BASE}/admin/sos/${encodeURIComponent(id)}`)
      .pipe(map((body) => asRecord(body, 'SOS detail')));
  }

  reviewSos(id: string, status: SosApiReviewStatus, note: string | null): Observable<unknown> {
    // SosAdminReviewDto.Status is parsed by name on the server.
    return this.client().patch(`${API_BASE}/admin/sos/${encodeURIComponent(id)}/review`, { status, note });
  }

  correctSosLocation(id: string, latitude: number, longitude: number, reason: string): Observable<unknown> {
    return this.client().patch(`${API_BASE}/admin/sos/${encodeURIComponent(id)}/location`, { latitude, longitude, reason });
  }

  donations(): Observable<Array<Record<string, unknown>>> {
    return this.client()
      .get<unknown>(`${API_BASE}/rescuelink/admin/donations`)
      .pipe(map((rows) => asRecords(rows, 'donation list')));
  }

  /** Every disaster record in any publication, verification or expiry state (admin only). */
  disasters(): Observable<AdminDisaster[]> {
    return this.client()
      .get<unknown>(`${API_BASE}/rescuelink/admin/disasters`)
      .pipe(map((rows) => {
        if (!Array.isArray(rows)) throw new Error('Unexpected disaster list response.');
        return rows.map(parseDisaster);
      }));
  }

  disaster(id: string): Observable<AdminDisaster> {
    return this.client()
      .get<unknown>(`${API_BASE}/rescuelink/admin/disasters/${encodeURIComponent(id)}`)
      .pipe(map(parseDisaster));
  }

  /** Every shelter, verified or not, with or without available places (admin only). */
  shelters(): Observable<AdminShelter[]> {
    return this.client()
      .get<unknown>(`${API_BASE}/rescuelink/admin/shelters`)
      .pipe(map((rows) => {
        if (!Array.isArray(rows)) throw new Error('Unexpected shelter list response.');
        return rows.map(parseShelter);
      }));
  }

  shelter(id: string): Observable<AdminShelter> {
    return this.client()
      .get<unknown>(`${API_BASE}/rescuelink/admin/shelters/${encodeURIComponent(id)}`)
      .pipe(map(parseShelter));
  }

  createShelter(body: ShelterWrite): Observable<AdminShelter> {
    return this.client().post<unknown>(`${API_BASE}/rescuelink/admin/shelters`, body).pipe(map(parseShelter));
  }

  updateShelter(id: string, body: ShelterWrite): Observable<AdminShelter> {
    return this.client()
      .put<unknown>(`${API_BASE}/rescuelink/admin/shelters/${encodeURIComponent(id)}`, body)
      .pipe(map(parseShelter));
  }

  /** Active relief hubs (the server excludes inactive hubs). */
  reliefHubs(): Observable<ReliefHub[]> {
    return this.client()
      .get<unknown>(`${API_BASE}/rescuelink/hubs`)
      .pipe(map((rows) => {
        if (!Array.isArray(rows)) throw new Error('Unexpected relief hub list response.');
        return rows.map(parseHub);
      }));
  }

  hubInventory(hubId: string): Observable<HubInventoryItem[]> {
    return this.client()
      .get<unknown>(`${API_BASE}/rescuelink/admin/hubs/${encodeURIComponent(hubId)}/inventory`)
      .pipe(map((rows) => {
        if (!Array.isArray(rows)) throw new Error('Unexpected hub inventory response.');
        return rows.map(parseInventoryItem);
      }));
  }

  /** Relief report; `from` / `to` are ISO date-times with offset, `to` exclusive; omit both for all records. */
  reliefReport(from: string | null, to: string | null): Observable<ReliefReport> {
    let params = new HttpParams();
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);
    return this.client()
      .get<unknown>(`${API_BASE}/rescuelink/admin/reports/relief`, { params })
      .pipe(map(parseReliefReport));
  }

  /** The server currently answers 501 Not Implemented; no response contract exists for a 200. */
  sosReport(): Observable<unknown> {
    return this.client().get<unknown>(`${API_BASE}/rescuelink/admin/reports/sos`);
  }

  /** The server currently answers 501 Not Implemented; no response contract exists for a 200. */
  donationsDeliveriesReport(): Observable<unknown> {
    return this.client().get<unknown>(`${API_BASE}/rescuelink/admin/reports/donations-deliveries`);
  }

  /** Paginated volunteer applications with profile, declared district/availability, and stored online status. */
  volunteers(applicationStatus: VolunteerApplicationStatus | null, page = 1, pageSize = 20): Observable<AdminVolunteersPage> {
    let params = new HttpParams().set('page', String(page)).set('pageSize', String(pageSize));
    if (applicationStatus) params = params.set('applicationStatus', applicationStatus);
    return this.client()
      .get<unknown>(`${API_BASE}/rescuelink/admin/volunteers`, { params })
      .pipe(map(parseVolunteersPage));
  }

  /** Paginated volunteer collection tasks with optional stage filter. */
  volunteerTasks(stage: VolunteerTaskStage | null, page = 1, pageSize = 20): Observable<AdminVolunteerTasksPage> {
    let params = new HttpParams().set('page', String(page)).set('pageSize', String(pageSize));
    if (stage) params = params.set('stage', stage);
    return this.client()
      .get<unknown>(`${API_BASE}/rescuelink/admin/volunteer-tasks`, { params })
      .pipe(map(parseVolunteerTasksPage));
  }

  /** Full detail for one volunteer collection task. */
  volunteerTaskDetail(id: string): Observable<AdminVolunteerTaskDetail> {
    return this.client()
      .get<unknown>(`${API_BASE}/rescuelink/admin/volunteer-tasks/${encodeURIComponent(id)}`)
      .pipe(map(parseVolunteerTaskDetail));
  }

  private client(): HttpClient {
    if (!this.http) throw new Error('HttpClient is not available.');
    return this.http;
  }
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`Unexpected ${label} response.`);
  return value as Record<string, unknown>;
}

function asRecords(value: unknown, label: string): Array<Record<string, unknown>> {
  if (!Array.isArray(value)) throw new Error(`Unexpected ${label} response.`);
  return value.filter((row): row is Record<string, unknown> => !!row && typeof row === 'object');
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function parseCounts(value: unknown): StatusCount[] {
  if (!Array.isArray(value)) throw new Error('Unexpected status count list.');
  return value.map((entry) => {
    const record = asRecord(entry, 'status count');
    if (typeof record['status'] !== 'string' || !isCount(record['count'])) throw new Error('Unexpected status count.');
    return { status: record['status'], count: record['count'] };
  });
}

function parseSummary(body: unknown): RescueLinkAdminSummary {
  const record = asRecord(body, 'RescueLink summary');
  const sos = asRecord(record['sos'], 'SOS summary');
  if (!isCount(record['reliefRequests']) || !isCount(sos['total'])) throw new Error('Unexpected RescueLink summary totals.');
  return {
    reliefRequests: record['reliefRequests'],
    reliefByStatus: parseCounts(record['reliefByStatus']),
    sos: { total: sos['total'], byReviewStatus: parseCounts(sos['byReviewStatus']) },
    publishedDisasters: isCount(record['publishedDisasters']) ? record['publishedDisasters'] : null,
  };
}

function parseSosPage(body: unknown): SosPage {
  const record = asRecord(body, 'SOS page');
  if (!isCount(record['page']) || !isCount(record['pageSize']) || !isCount(record['total'])) {
    throw new Error('Unexpected SOS paging values.');
  }
  return { page: record['page'], pageSize: record['pageSize'], total: record['total'], items: asRecords(record['items'], 'SOS list') };
}

function requiredText(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Unexpected disaster ${key}.`);
  return value;
}

function optionalDate(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) throw new Error(`Unexpected disaster ${key}.`);
  return value;
}

export function parseDisaster(body: unknown): AdminDisaster {
  const record = asRecord(body, 'disaster');
  const verificationStatus = enumName(DISASTER_VERIFICATION_STATUSES, record['verificationStatus']);
  const publicationStatus = enumName(DISASTER_PUBLICATION_STATUSES, record['publicationStatus']);
  if (!verificationStatus || !publicationStatus) throw new Error('Unexpected disaster status.');
  return {
    id: requiredText(record, 'id'),
    title: requiredText(record, 'titleEnglish'),
    content: requiredText(record, 'contentEnglish'),
    category: requiredText(record, 'category'),
    sourceAttribution: requiredText(record, 'sourceAttribution'),
    verificationStatus,
    publicationStatus,
    createdAt: requiredText(record, 'createdAt'),
    updatedAt: requiredText(record, 'updatedAt'),
    publishedAt: optionalDate(record, 'publishedAt'),
    expiresAt: optionalDate(record, 'expiresAt'),
  };
}

function text(record: Record<string, unknown>, key: string, label: string): string {
  const value = record[key];
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Unexpected ${label} ${key}.`);
  return value;
}

function optText(record: Record<string, unknown>, key: string, label: string): string | null {
  const value = record[key];
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') throw new Error(`Unexpected ${label} ${key}.`);
  return value.trim() ? value : null;
}

function finite(record: Record<string, unknown>, key: string, label: string): number {
  const value = record[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`Unexpected ${label} ${key}.`);
  return value;
}

function quantity(record: Record<string, unknown>, key: string, label: string): number {
  const value = finite(record, key, label);
  if (value < 0) throw new Error(`Unexpected ${label} ${key}.`);
  return value;
}

function flag(record: Record<string, unknown>, key: string, label: string): boolean {
  const value = record[key];
  if (typeof value !== 'boolean') throw new Error(`Unexpected ${label} ${key}.`);
  return value;
}

export function parseShelter(body: unknown): AdminShelter {
  const record = asRecord(body, 'shelter');
  const capacity = quantity(record, 'capacity', 'shelter');
  const availablePlaces = quantity(record, 'availablePlaces', 'shelter');
  if (!Number.isInteger(capacity) || !Number.isInteger(availablePlaces)) throw new Error('Unexpected shelter capacity.');
  const facilities = record['facilities'] ?? [];
  if (!Array.isArray(facilities) || facilities.some((f) => typeof f !== 'string')) throw new Error('Unexpected shelter facilities.');
  const guidance = record['evacuationGuidance'];
  return {
    id: text(record, 'id', 'shelter'),
    name: text(record, 'name', 'shelter'),
    address: optText(record, 'address', 'shelter'),
    latitude: finite(record, 'latitude', 'shelter'),
    longitude: finite(record, 'longitude', 'shelter'),
    contactName: optText(record, 'contactName', 'shelter'),
    contactPhone: optText(record, 'contactPhone', 'shelter'),
    capacity,
    availablePlaces,
    facilities: facilities as string[],
    sourceAttribution: text(record, 'sourceAttribution', 'shelter'),
    isVerified: flag(record, 'isVerified', 'shelter'),
    createdAt: text(record, 'createdAt', 'shelter'),
    updatedAt: text(record, 'updatedAt', 'shelter'),
    evacuationGuidance: guidance === null || guidance === undefined
      ? null
      : { isVerified: flag(asRecord(guidance, 'evacuation guidance'), 'isVerified', 'evacuation guidance') },
  };
}

export function parseHub(body: unknown): ReliefHub {
  const record = asRecord(body, 'relief hub');
  return {
    id: text(record, 'id', 'relief hub'),
    name: text(record, 'name', 'relief hub'),
    district: text(record, 'district', 'relief hub'),
    isActive: flag(record, 'isActive', 'relief hub'),
  };
}

export function parseInventoryItem(body: unknown): HubInventoryItem {
  const record = asRecord(body, 'inventory item');
  const category = enumName(DONATION_CATEGORIES, record['category']);
  return {
    id: text(record, 'id', 'inventory item'),
    reliefHubId: text(record, 'reliefHubId', 'inventory item'),
    name: text(record, 'name', 'inventory item'),
    category: category ? humanizeEnum(category) : null,
    unit: text(record, 'unitOfMeasurement', 'inventory item'),
    availableQuantity: quantity(record, 'availableQuantity', 'inventory item'),
    reservedQuantity: quantity(record, 'reservedQuantity', 'inventory item'),
    distributedQuantity: quantity(record, 'distributedQuantity', 'inventory item'),
    updatedAt: text(record, 'updatedAtUtc', 'inventory item'),
  };
}

export function parseReliefReport(body: unknown): ReliefReport {
  const record = asRecord(body, 'relief report');
  if (!isCount(record['requestCount'])) throw new Error('Unexpected relief report requestCount.');
  if (!Array.isArray(record['itemSummary'])) throw new Error('Unexpected relief report itemSummary.');
  const notes = record['notes'];
  return {
    requestCount: record['requestCount'],
    itemSummary: record['itemSummary'].map((row) => {
      const item = asRecord(row, 'relief item summary');
      if (!isCount(item['requestLines'])) throw new Error('Unexpected relief item requestLines.');
      return {
        category: text(item, 'category', 'relief item'),
        itemName: text(item, 'itemName', 'relief item'),
        unit: text(item, 'unit', 'relief item'),
        requestLines: item['requestLines'],
        requestedQuantity: quantity(item, 'requestedQuantity', 'relief item'),
      };
    }),
    statusSummary: parseCounts(record['statusSummary']),
    notes: typeof notes === 'string' ? notes : '',
  };
}

function parseVolunteersPage(body: unknown): AdminVolunteersPage {
  const record = asRecord(body, 'volunteers page');
  if (
    !isCount(record['page']) ||
    !isCount(record['pageSize']) ||
    !isCount(record['totalCount']) ||
    !isCount(record['distinctVolunteerCount'])
  ) {
    throw new Error('Unexpected volunteers paging values.');
  }
  const items = asRecords(record['items'], 'volunteers list').map((row): AdminVolunteerApplication => {
    const declared = row['applicantDeclared'] && typeof row['applicantDeclared'] === 'object'
      ? (row['applicantDeclared'] as Record<string, unknown>)
      : null;
    return {
      applicationId: text(row, 'applicationId', 'volunteer'),
      userId: text(row, 'userId', 'volunteer'),
      displayName: optText(row, 'displayName', 'volunteer'),
      accountStatus: optText(row, 'accountStatus', 'volunteer'),
      applicationStatus: text(row, 'applicationStatus', 'volunteer'),
      isLatestApplication: flag(row, 'isLatestApplication', 'volunteer'),
      hasVolunteerRole: flag(row, 'hasVolunteerRole', 'volunteer'),
      submittedAtUtc: text(row, 'submittedAtUtc', 'volunteer'),
      reviewedAtUtc: optionalDate(row, 'reviewedAtUtc'),
      applicantDeclared: declared
        ? {
            district: optText(declared, 'district', 'volunteer declared'),
            availability: optText(declared, 'availability', 'volunteer declared'),
          }
        : null,
      isOnline: flag(row, 'isOnline', 'volunteer'),
      lastSeenAtUtc: optionalDate(row, 'lastSeenAtUtc'),
      activeTaskId: optText(row, 'activeTaskId', 'volunteer'),
      completedTaskCount: isCount(row['completedTaskCount']) ? row['completedTaskCount'] : 0,
    };
  });
  return {
    items,
    page: record['page'],
    pageSize: record['pageSize'],
    totalCount: record['totalCount'],
    distinctVolunteerCount: record['distinctVolunteerCount'],
  };
}

function parseVolunteerTaskSummary(body: unknown): AdminVolunteerTaskSummary {
  const row = asRecord(body, 'volunteer task');
  return {
    taskId: text(row, 'taskId', 'volunteer task'),
    taskCode: text(row, 'taskCode', 'volunteer task'),
    stage: text(row, 'stage', 'volunteer task'),
    isOpen: flag(row, 'isOpen', 'volunteer task'),
    donationId: text(row, 'donationId', 'volunteer task'),
    reliefRequestId: optText(row, 'reliefRequestId', 'volunteer task'),
    pickupArea: optText(row, 'pickupArea', 'volunteer task'),
    dropoffArea: optText(row, 'dropoffArea', 'volunteer task'),
    volunteerUserId: optText(row, 'volunteerUserId', 'volunteer task'),
    volunteerDisplayName: optText(row, 'volunteerDisplayName', 'volunteer task'),
    createdAtUtc: text(row, 'createdAtUtc', 'volunteer task'),
    acceptedAtUtc: optionalDate(row, 'acceptedAtUtc'),
    collectByUtc: optionalDate(row, 'collectByUtc'),
    collectionOverdue: flag(row, 'collectionOverdue', 'volunteer task'),
    pickedUpAtUtc: optionalDate(row, 'pickedUpAtUtc'),
    deliveredAtUtc: optionalDate(row, 'deliveredAtUtc'),
    itemCount: isCount(row['itemCount']) ? row['itemCount'] : 0,
    isPartialDelivery: flag(row, 'isPartialDelivery', 'volunteer task'),
    receiverConfirmation: text(row, 'receiverConfirmation', 'volunteer task'),
  };
}

function parseVolunteerTasksPage(body: unknown): AdminVolunteerTasksPage {
  const record = asRecord(body, 'volunteer tasks page');
  if (!isCount(record['page']) || !isCount(record['pageSize']) || !isCount(record['totalCount'])) {
    throw new Error('Unexpected volunteer tasks paging values.');
  }
  return {
    items: asRecords(record['items'], 'volunteer tasks list').map(parseVolunteerTaskSummary),
    page: record['page'],
    pageSize: record['pageSize'],
    totalCount: record['totalCount'],
  };
}

function parseVolunteerTaskDetail(body: unknown): AdminVolunteerTaskDetail {
  const record = asRecord(body, 'volunteer task detail');
  const confirmation = record['receiverConfirmation'] && typeof record['receiverConfirmation'] === 'object'
    ? (record['receiverConfirmation'] as Record<string, unknown>)
    : null;
  return {
    summary: parseVolunteerTaskSummary(record['summary']),
    updatedAtUtc: text(record, 'updatedAtUtc', 'volunteer task detail'),
    pickupArrivedAtUtc: optionalDate(record, 'pickupArrivedAtUtc'),
    destinationArrivedAtUtc: optionalDate(record, 'destinationArrivedAtUtc'),
    items: asRecords(record['items'] ?? [], 'volunteer task items').map((item) => ({
      deliveryItemId: text(item, 'deliveryItemId', 'task item'),
      name: text(item, 'name', 'task item'),
      category: text(item, 'category', 'task item'),
      unit: text(item, 'unit', 'task item'),
      plannedQuantity: quantity(item, 'plannedQuantity', 'task item'),
      pickedUpQuantity: typeof item['pickedUpQuantity'] === 'number' ? item['pickedUpQuantity'] : null,
      confirmedQuantity: typeof item['confirmedQuantity'] === 'number' ? item['confirmedQuantity'] : null,
      missingQuantity: typeof item['missingQuantity'] === 'number' ? item['missingQuantity'] : null,
    })),
    assignments: asRecords(record['assignments'] ?? [], 'volunteer task assignments').map((asg) => ({
      assignmentId: text(asg, 'assignmentId', 'task assignment'),
      volunteerUserId: text(asg, 'volunteerUserId', 'task assignment'),
      volunteerDisplayName: optText(asg, 'volunteerDisplayName', 'task assignment'),
      status: text(asg, 'status', 'task assignment'),
      isCurrent: flag(asg, 'isCurrent', 'task assignment'),
      assignedAtUtc: text(asg, 'assignedAtUtc', 'task assignment'),
      respondedAtUtc: optionalDate(asg, 'respondedAtUtc'),
      endReason: optText(asg, 'endReason', 'task assignment'),
    })),
    history: asRecords(record['history'] ?? [], 'volunteer task history').map((entry) => ({
      previousStatus: optText(entry, 'previousStatus', 'task history'),
      newStatus: text(entry, 'newStatus', 'task history'),
      reason: optText(entry, 'reason', 'task history'),
      actorRole: text(entry, 'actorRole', 'task history'),
      timestampUtc: text(entry, 'timestampUtc', 'task history'),
    })),
    receiverConfirmation: confirmation
      ? {
          status: text(confirmation, 'status', 'receiver confirmation'),
          confirmedAtUtc: optionalDate(confirmation, 'confirmedAtUtc'),
          confirmedItemCount: isCount(confirmation['confirmedItemCount']) ? confirmation['confirmedItemCount'] : 0,
          totalConfirmedQuantity: quantity(confirmation, 'totalConfirmedQuantity', 'receiver confirmation'),
          totalMissingQuantity: quantity(confirmation, 'totalMissingQuantity', 'receiver confirmation'),
        }
      : null,
  };
}
