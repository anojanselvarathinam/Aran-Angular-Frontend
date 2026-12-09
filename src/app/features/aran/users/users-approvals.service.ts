import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { API_BASE } from '../../../core/config/api.config';

@Injectable({ providedIn: 'root' })
export class UsersApprovalsService {
  private readonly http = inject(HttpClient);
  summary() { return this.http.get<{ totalUsers: number }>(`${API_BASE}/admin/dashboard/summary`); }
  applications<T>(page: number, pageSize: number, status?: string) {
    const params: Record<string, string> = { page: String(page), pageSize: String(pageSize) };
    if (status) params['status'] = status;
    return this.http.get<T>(`${API_BASE}/admin/role-applications`, { params });
  }
  accounts<T>(page: number, pageSize: number) {
    return this.http.get<T>(`${API_BASE}/admin/accounts`, { params: { page: String(page), pageSize: String(pageSize) } });
  }
  guests<T>(page: number, pageSize: number) {
    return this.http.get<T>(`${API_BASE}/admin/guests`, { params: { page: String(page), pageSize: String(pageSize) } });
  }
  approveApplication(id: string, reviewNotes?: string) {
    return this.http.patch(`${API_BASE}/admin/role-applications/${id}/approve`, {
      reviewNotes: reviewNotes ?? null,
    });
  }
  rejectApplication(id: string, reviewNotes: string) {
    return this.http.patch(`${API_BASE}/admin/role-applications/${id}/reject`, {
      reviewNotes,
    });
  }
}
