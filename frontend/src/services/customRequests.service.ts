import apiService from './api';

export type CRMedia = { url: string; kind: 'image' | 'video' };
export type CustomRequest = {
  id: number; customer_auth_id?: string; expires_at?: string | null; expired?: boolean; customer_name?: string | null; category_id?: string | null; service_id: string; service_name?: string | null;
  title: string; details?: string | null; area?: string | null; budget?: number | null; needed_by?: string | null;
  media: CRMedia[]; status: 'open' | 'closed' | 'cancelled'; created_at: string;
  applicant_count?: number; accepted_count?: number; unread?: number;
  my_application?: { id: number; status: string; price: number; unread: number } | null;
};
export type CRApplication = {
  id: number; request_id: number; provider_auth_id: string; provider_user_id?: number | null; provider_name?: string | null;
  price: number; message?: string | null; media: CRMedia[]; status: 'applied' | 'accepted' | 'declined' | 'withdrawn'; unread?: number; quote_id?: number | null;
  request?: CustomRequest;
};
export type CRMessage = { id: number; sender_auth_id: string; body: string; created_at: string };
export type NewRequest = { service_id: string; service_ids?: string[]; sub_service_ids?: string[]; service_name: string; category_id: string; title: string; details?: string; area?: string; budget?: number | null; needed_by?: string | null; media: CRMedia[] };

export const customRequestsService = {
  create: (b: NewRequest) => apiService.post<CustomRequest & { matched: number }>('/custom-requests', b),
  mine: () => apiService.get<CustomRequest[]>('/custom-requests/mine'),
  inbox: () => apiService.get<{ requests: CustomRequest[]; services: string[]; has_payout_account: boolean }>('/custom-requests/inbox'),
  applied: () => apiService.get<CRApplication[]>('/custom-requests/applied'),
  unreadCount: () => apiService.get<{ count: number }>('/custom-requests/unread-count'),
  detail: (id: number) => apiService.get<{ role: 'customer' | 'provider'; request: CustomRequest; applications: CRApplication[]; can_apply?: boolean; has_payout_account?: boolean }>(`/custom-requests/${id}`),
  apply: (id: number, b: { price: number; message?: string; media: CRMedia[] }) => apiService.post<CRApplication>(`/custom-requests/${id}/apply`, b),
  withdraw: (id: number) => apiService.post(`/custom-requests/${id}/withdraw`, {}),
  accept: (id: number, aid: number) => apiService.post(`/custom-requests/${id}/applications/${aid}/accept`, {}),
  decline: (id: number, aid: number) => apiService.post(`/custom-requests/${id}/applications/${aid}/decline`, {}),
  close: (id: number) => apiService.post(`/custom-requests/${id}/close`, {}),
  extend: (id: number) => apiService.post(`/custom-requests/${id}/extend`, {}),
  /** Turns an accepted offer into a normal booking for the request's date and time (same rules as every other booking). */
  book: (aid: number) => apiService.post<{ booking_id: number }>(`/custom-requests/applications/${aid}/book`, {}),
  messages: (aid: number) => apiService.get<{ messages: CRMessage[]; open: boolean; me: string }>(`/custom-requests/applications/${aid}/messages`),
  send: (aid: number, body: string) => apiService.post(`/custom-requests/applications/${aid}/messages`, { body }),
};

export const errText = (e: any, fallback = 'Please try again.') => {
  const d = e?.response?.data?.detail;
  return e?.friendlyMessage || (typeof d === 'string' ? d : fallback);
};
