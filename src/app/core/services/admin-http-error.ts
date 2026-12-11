import { HttpErrorResponse } from '@angular/common/http';

/** Lifecycle of a live admin data request, so pages never present missing data as zero or as demo records. */
export type AdminLoadState = 'loading' | 'loaded' | 'error';

/**
 * Converts an HTTP failure into a message an administrator can act on.
 * Server text is shown only for validation and conflict responses, which carry business messages;
 * other server errors are summarised by status code so internal details are never displayed.
 */
export function describeAdminHttpError(error: unknown, action: string): string {
  if (!(error instanceof HttpErrorResponse)) return `Could not ${action}. Please try again.`;
  switch (error.status) {
    case 0:
      return `Could not ${action}: the ARAN server could not be reached.`;
    case 401:
      return `Could not ${action}: your admin session has expired. Please sign in again.`;
    case 403:
      return `Could not ${action}: your account is not authorized for this action.`;
    case 404:
      return `Could not ${action}: the record was not found.`;
  }
  if (error.status === 400 || error.status === 409) {
    const detail = serverMessage(error.error);
    return detail ? `Could not ${action}: ${detail}` : `Could not ${action}: the server rejected the request.`;
  }
  return `Could not ${action} (server error ${error.status}).`;
}

function serverMessage(body: unknown): string | null {
  if (typeof body === 'string') return body.trim().slice(0, 300) || null;
  if (body && typeof body === 'object') {
    const record = body as Record<string, unknown>;
    for (const key of ['detail', 'title', 'message']) {
      const value = record[key];
      if (typeof value === 'string' && value.trim()) return value.trim().slice(0, 300);
    }
  }
  return null;
}
