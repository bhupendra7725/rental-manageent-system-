import { localStore } from './localApiAdapter';
import { generateLeasePdfBlob, generateReceiptPdfBlob, triggerBlobDownload } from '../utils/pdfClient';
import type {
  AllowedCollection,
  AnalyticsSummary,
  DbExplorerResponse,
  LeaseDoc,
  MaintenanceTicketDoc,
  Pagination,
  PaymentDoc,
  PropertyDoc,
  PropertySearchParams,
  ReportDoc,
  UserDoc,
  UserRole,
} from './types';

// Keep auth token strictly in JS memory (never localStorage/sessionStorage)
let memoryToken: string | null = null;
let liveApiDetected: boolean | null = null;

export function getAuthToken(): string | null {
  return memoryToken;
}

export function setAuthToken(token: string | null) {
  memoryToken = token;
}

export async function probeBackendMode(): Promise<'live' | 'preview'> {
  if (liveApiDetected !== null) return liveApiDetected ? 'live' : 'preview';
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 900);
    const res = await fetch('/api/health', { signal: controller.signal });
    window.clearTimeout(timer);
    if (res.ok) {
      const json = await res.json().catch(() => null);
      if (json?.service === 'ledgerrent-api') {
        liveApiDetected = true;
        return 'live';
      }
    }
  } catch {
    // Express API not attached in current container; use preview adapter
  }
  liveApiDetected = false;
  return 'preview';
}

export function isLiveApiMode(): boolean {
  return liveApiDetected === true;
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (memoryToken) {
    headers.Authorization = `Bearer ${memoryToken}`;
  }
  const res = await fetch(`/api${path}`, { ...options, headers });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ message: `Request failed (${res.status})` }));
    throw new Error(errBody.message || `Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  async login(email: string, password: string): Promise<UserDoc> {
    const mode = await probeBackendMode();
    if (mode === 'live') {
      const res = await apiRequest<{ token: string; user: UserDoc }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAuthToken(res.token);
      return res.user;
    }
    const user = localStore.login(email, password);
    setAuthToken(`preview-${user._id}`);
    return user;
  },

  async register(payload: { name: string; email: string; password: string; role: UserRole; phone?: string }): Promise<UserDoc> {
    const mode = await probeBackendMode();
    if (mode === 'live') {
      const res = await apiRequest<{ token: string; user: UserDoc }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthToken(res.token);
      return res.user;
    }
    const user = localStore.register(payload);
    setAuthToken(`preview-${user._id}`);
    return user;
  },

  logout() {
    setAuthToken(null);
    localStore.currentUser = null;
  },

  async getAnalytics(): Promise<AnalyticsSummary> {
    if (isLiveApiMode()) {
      const res = await apiRequest<{ data: AnalyticsSummary }>('/analytics/summary');
      return res.data;
    }
    return localStore.getAnalytics();
  },

  async searchProperties(params: PropertySearchParams): Promise<{ data: PropertyDoc[]; pagination: Pagination }> {
    if (isLiveApiMode()) {
      const qs = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v === undefined || v === '' || v === null) return;
        if (Array.isArray(v)) {
          if (v.length) qs.set(k, v.join(','));
        } else {
          qs.set(k, String(v));
        }
      });
      const res = await apiRequest<{ data: PropertyDoc[]; pagination: Pagination }>(`/properties/search?${qs.toString()}`);
      return { data: res.data, pagination: res.pagination };
    }
    return localStore.searchProperties(params);
  },

  async getMyProperties(): Promise<PropertyDoc[]> {
    if (isLiveApiMode()) {
      const res = await apiRequest<{ data: PropertyDoc[] }>('/properties/mine');
      return res.data;
    }
    return localStore.getMyProperties();
  },

  async createProperty(input: Parameters<typeof localStore.createProperty>[0]): Promise<PropertyDoc> {
    if (isLiveApiMode()) {
      const res = await apiRequest<{ data: PropertyDoc }>('/properties', {
        method: 'POST',
        body: JSON.stringify({
          title: input.title,
          description: input.description,
          address: {
            street: input.street,
            neighborhood: input.neighborhood,
            city: input.city,
            state: input.state,
            postalCode: input.postalCode,
          },
          location: { type: 'Point', coordinates: [input.lng, input.lat] },
          propertyType: input.propertyType,
          furnishing: input.furnishing,
          rent: input.rent,
          deposit: input.deposit,
          bedrooms: input.bedrooms,
          bathrooms: input.bathrooms,
          areaSqFt: input.areaSqFt,
          amenities: input.amenities,
        }),
      });
      return res.data;
    }
    return localStore.createProperty(input);
  },

  async togglePropertyAvailability(id: string, current: boolean): Promise<PropertyDoc> {
    if (isLiveApiMode()) {
      const res = await apiRequest<{ data: PropertyDoc }>(`/properties/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isAvailable: !current }),
      });
      return res.data;
    }
    return localStore.togglePropertyAvailability(id);
  },

  async deleteProperty(id: string): Promise<void> {
    if (isLiveApiMode()) {
      await apiRequest(`/properties/${id}`, { method: 'DELETE' });
      return;
    }
    localStore.deleteProperty(id);
  },

  async getAdminProperties(status = 'pending'): Promise<PropertyDoc[]> {
    if (isLiveApiMode()) {
      const res = await apiRequest<{ data: PropertyDoc[] }>(`/admin/properties?status=${encodeURIComponent(status)}`);
      return res.data;
    }
    return localStore.getAdminProperties(status);
  },

  async verifyProperty(id: string, status: 'verified' | 'rejected', note: string): Promise<PropertyDoc> {
    if (isLiveApiMode()) {
      const res = await apiRequest<{ data: PropertyDoc }>(`/admin/properties/${id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ status, note }),
      });
      return res.data;
    }
    return localStore.verifyProperty(id, status, note);
  },

  async getUsers(): Promise<UserDoc[]> {
    if (isLiveApiMode()) {
      const res = await apiRequest<{ data: UserDoc[] }>('/admin/users');
      return res.data;
    }
    return localStore.getUsers();
  },

  async updateUserAccess(id: string, updates: { role?: UserRole; isActive?: boolean }): Promise<UserDoc> {
    if (isLiveApiMode()) {
      const res = await apiRequest<{ data: UserDoc }>(`/admin/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      return res.data;
    }
    return localStore.updateUserAccess(id, updates);
  },

  async getLeases(): Promise<LeaseDoc[]> {
    if (isLiveApiMode()) {
      const res = await apiRequest<{ data: LeaseDoc[] }>('/leases');
      return res.data;
    }
    return localStore.getLeases();
  },

  async createLease(input: Parameters<typeof localStore.createLease>[0]): Promise<LeaseDoc> {
    if (isLiveApiMode()) {
      const res = await apiRequest<{ data: LeaseDoc }>('/leases', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      return res.data;
    }
    return localStore.createLease(input);
  },

  async updateLeaseStatus(id: string, status: LeaseDoc['status']): Promise<void> {
    if (isLiveApiMode()) {
      await apiRequest(`/leases/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      return;
    }
    localStore.updateLeaseStatus(id, status);
  },

  async downloadLeasePdf(lease: LeaseDoc): Promise<void> {
    if (isLiveApiMode()) {
      const res = await fetch(`/api/leases/${lease._id}/pdf`, {
        headers: memoryToken ? { Authorization: `Bearer ${memoryToken}` } : {},
      });
      if (!res.ok) throw new Error('Failed to generate lease PDF');
      const blob = await res.blob();
      triggerBlobDownload(blob, `LEASE-${lease._id.slice(-8).toUpperCase()}.pdf`);
      return;
    }
    triggerBlobDownload(generateLeasePdfBlob(lease), `LEASE-${lease._id.slice(-8).toUpperCase()}.pdf`);
  },

  async getPayments(): Promise<PaymentDoc[]> {
    if (isLiveApiMode()) {
      const res = await apiRequest<{ data: PaymentDoc[] }>('/payments');
      return res.data;
    }
    return localStore.getPayments();
  },

  async createPayment(input: Parameters<typeof localStore.createPayment>[0]): Promise<void> {
    if (isLiveApiMode()) {
      await apiRequest('/payments', { method: 'POST', body: JSON.stringify(input) });
      return;
    }
    localStore.createPayment(input);
  },

  async markPaymentPaid(id: string): Promise<void> {
    if (isLiveApiMode()) {
      await apiRequest(`/payments/${id}/pay`, { method: 'PATCH', body: JSON.stringify({}) });
      return;
    }
    localStore.markPaymentPaid(id);
  },

  async runOverdueScan(): Promise<{ markedOverdue: number; remindersFlagged: number }> {
    if (isLiveApiMode()) {
      const res = await apiRequest<{ data: { markedOverdue: number; remindersFlagged: number } }>('/admin/jobs/overdue-scan', {
        method: 'POST',
      });
      return res.data;
    }
    return localStore.runOverdueScan();
  },

  async downloadReceiptPdf(payment: PaymentDoc): Promise<void> {
    const filename = `${payment.receiptNumber || `RCT-${payment._id.slice(-8).toUpperCase()}`}.pdf`;
    if (isLiveApiMode()) {
      const res = await fetch(`/api/payments/${payment._id}/receipt`, {
        headers: memoryToken ? { Authorization: `Bearer ${memoryToken}` } : {},
      });
      if (!res.ok) throw new Error('Failed to generate receipt PDF');
      const blob = await res.blob();
      triggerBlobDownload(blob, filename);
      return;
    }
    triggerBlobDownload(generateReceiptPdfBlob(payment), filename);
  },

  async getTickets(): Promise<MaintenanceTicketDoc[]> {
    if (isLiveApiMode()) {
      const res = await apiRequest<{ data: MaintenanceTicketDoc[] }>('/maintenance');
      return res.data;
    }
    return localStore.getTickets();
  },

  async createTicket(input: Parameters<typeof localStore.createTicket>[0]): Promise<void> {
    if (isLiveApiMode()) {
      await apiRequest('/maintenance', { method: 'POST', body: JSON.stringify(input) });
      return;
    }
    localStore.createTicket(input);
  },

  async updateTicket(id: string, updates: Parameters<typeof localStore.updateTicket>[1]): Promise<void> {
    if (isLiveApiMode()) {
      await apiRequest(`/maintenance/${id}`, { method: 'PATCH', body: JSON.stringify(updates) });
      return;
    }
    localStore.updateTicket(id, updates);
  },

  async getReports(): Promise<ReportDoc[]> {
    if (isLiveApiMode()) {
      const res = await apiRequest<{ data: ReportDoc[] }>('/reports');
      return res.data;
    }
    return localStore.getReports();
  },

  async createReport(input: Parameters<typeof localStore.createReport>[0]): Promise<void> {
    if (isLiveApiMode()) {
      await apiRequest('/reports', { method: 'POST', body: JSON.stringify(input) });
      return;
    }
    localStore.createReport(input);
  },

  async resolveReport(id: string, status: ReportDoc['status'], resolutionNote: string): Promise<void> {
    if (isLiveApiMode()) {
      await apiRequest(`/admin/reports/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, resolutionNote }),
      });
      return;
    }
    localStore.resolveReport(id, status, resolutionNote);
  },

  async exploreCollection(
    collection: AllowedCollection,
    opts: { q?: string; from?: string; to?: string; page?: number; limit?: number }
  ): Promise<DbExplorerResponse> {
    if (isLiveApiMode()) {
      const qs = new URLSearchParams();
      if (opts.q) qs.set('q', opts.q);
      if (opts.from) qs.set('from', opts.from);
      if (opts.to) qs.set('to', opts.to);
      if (opts.page) qs.set('page', String(opts.page));
      if (opts.limit) qs.set('limit', String(opts.limit));
      return apiRequest<DbExplorerResponse>(`/admin/db-explorer/${collection}?${qs.toString()}`);
    }
    return localStore.exploreCollection(collection, opts);
  },

  async exportCollection(collection: AllowedCollection, format: 'csv' | 'json'): Promise<void> {
    if (isLiveApiMode()) {
      const res = await fetch(`/api/admin/db-explorer/${collection}?export=${format}`, {
        headers: memoryToken ? { Authorization: `Bearer ${memoryToken}` } : {},
      });
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      triggerBlobDownload(blob, `${collection}-export.${format}`);
      return;
    }
    const { content, mime, filename } = localStore.exportCollection(collection, format);
    triggerBlobDownload(new Blob([content], { type: mime }), filename);
  },
};
