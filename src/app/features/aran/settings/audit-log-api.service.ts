import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE } from '../../../core/config/api.config';

/** Enum values as AuditLogDtos.cs serialises them (JsonStringEnumConverter). */
export const AUDIT_MODULES = ['Shared', 'NearFix', 'RescueLink'] as const;
export const AUDIT_ACTIONS = ['Created', 'Updated', 'Deleted', 'StatusChanged', 'RoleAssigned', 'RoleRemoved'] as const;
export const AUDIT_ENTITY_TYPES = [
  'User', 'Role', 'UserRole', 'UserProfile', 'Provider', 'ServiceCategory', 'TransportSetting', 'JobResolution',
  'CommissionSetting', 'NearFixComplaint', 'ServiceLabourCharge', 'SosRequest', 'EmergencyContact',
  'BookingCancellationRequest',
] as const;
/** AuditLogQuery: PageSize is 1–100. */
export const AUDIT_MAX_PAGE_SIZE = 100;

export type AuditModule = (typeof AUDIT_MODULES)[number];
export type AuditAction = (typeof AUDIT_ACTIONS)[number];
export type AuditEntityType = (typeof AUDIT_ENTITY_TYPES)[number];

/**
 * Change fields the backend's AuditChangeProtection allows. Anything else is withheld here as well, so an
 * unexpected field can never reach the screen or a downloaded report.
 */
export const DISPLAYABLE_CHANGE_FIELDS: readonly string[] = [
  'isActive', 'isAvailable', 'isVerified', 'experienceYears', 'rateLkrPerKm', 'fixedLabourChargeLkr', 'status',
  'adminSessionRevoked', 'adminSessionCreated', 'roleCode', 'scope', 'providerIdentityEvent', 'provisioned',
];

export interface AuditChange {
  field: string;
  value: string;
}

export interface AuditChanges {
  fields: AuditChange[];
  /** Fields present in the response but not displayed. */
  withheld: number;
}

/** AuditLogResponse. Actor and entity identifiers are kept only as short references, never in full. */
export interface AuditLogEntry {
  auditId: string;
  actorRef: string | null;
  module: AuditModule;
  action: AuditAction;
  entityType: AuditEntityType;
  entityRef: string | null;
  oldValues: AuditChanges | null;
  newValues: AuditChanges | null;
  createdAt: string;
}

export interface AuditLogPage {
  items: AuditLogEntry[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface AuditLogFilter {
  module?: AuditModule | null;
  action?: AuditAction | null;
  /** ISO date-times; both inclusive on the server. */
  from?: string | null;
  to?: string | null;
}

@Injectable({ providedIn: 'root' })
export class AuditLogApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${API_BASE}/admin/audit-logs`;

  /** Newest first; the server offers no other order. */
  list(page: number, pageSize: number, filter: AuditLogFilter = {}): Observable<AuditLogPage> {
    let params = new HttpParams().set('page', page).set('pageSize', Math.min(pageSize, AUDIT_MAX_PAGE_SIZE));
    for (const [key, value] of Object.entries(filter)) {
      if (value) params = params.set(key, value);
    }
    return this.http.get<unknown>(this.base, { params }).pipe(map(parseAuditPage));
  }

  get(auditId: string): Observable<AuditLogEntry> {
    return this.http.get<unknown>(`${this.base}/${encodeURIComponent(auditId)}`).pipe(map(parseAuditEntry));
  }
}

function fail(): never {
  throw new Error('Unexpected audit log response.');
}

function obj(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : fail();
}

function text(value: unknown): string {
  return typeof value === 'string' && value.trim() !== '' ? value : fail();
}

function whole(value: unknown, min: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min ? value : fail();
}

function member<T extends string>(values: readonly T[], value: unknown): T {
  return values.find((v) => v === value) ?? fail();
}

/** Last 8 characters of an identifier: enough to tell records apart without exposing the identifier. */
export function shortRef(id: string): string {
  return `…${id.replace(/-/g, '').slice(-8)}`;
}

function optRef(value: unknown): string | null {
  return value === null || value === undefined ? null : shortRef(text(value));
}

function changes(value: unknown): AuditChanges | null {
  if (value === null || value === undefined) return null;
  const fields: AuditChange[] = [];
  let withheld = 0;
  for (const [field, raw] of Object.entries(obj(value))) {
    const shown = DISPLAYABLE_CHANGE_FIELDS.includes(field)
      && (typeof raw === 'string' || typeof raw === 'number' || typeof raw === 'boolean');
    if (shown) fields.push({ field, value: String(raw) });
    else withheld++;
  }
  return { fields, withheld };
}

export function parseAuditEntry(body: unknown): AuditLogEntry {
  const row = obj(body);
  const createdAt = text(row['createdAt']);
  // DateTime values are UTC; add the zone if the server omitted it.
  const utc = /[zZ]|[+-]\d\d:\d\d$/.test(createdAt) ? createdAt : `${createdAt}Z`;
  if (Number.isNaN(Date.parse(utc))) fail();
  return {
    auditId: text(row['auditId']),
    actorRef: optRef(row['actorUserId']),
    module: member(AUDIT_MODULES, row['module']),
    action: member(AUDIT_ACTIONS, row['action']),
    entityType: member(AUDIT_ENTITY_TYPES, row['entityType']),
    entityRef: optRef(row['entityId']),
    oldValues: changes(row['oldValues']),
    newValues: changes(row['newValues']),
    createdAt: utc,
  };
}

export function parseAuditPage(body: unknown): AuditLogPage {
  const row = obj(body);
  const items = row['items'];
  if (!Array.isArray(items)) fail();
  return {
    items: items.map(parseAuditEntry),
    page: whole(row['page'], 1),
    pageSize: whole(row['pageSize'], 1),
    totalCount: whole(row['totalCount'], 0),
  };
}
