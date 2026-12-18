import apiService from './api';

export type TipInfo = {
  eligible: boolean; reason?: string | null; already?: { amount: number; note?: string | null; staff_name?: string | null } | null;
  provider_name?: string; staff?: { id: number; name: string; role?: string | null }[]; assigned_staff_id?: number | null; min?: number; max?: number;
};
export type Tip = {
  id: number; amount: number; note?: string | null; staff_name?: string | null; customer_name?: string | null; created_at: string; booking_id?: number | null; quote_id?: number | null;
};

export const tipsService = {
  info: (t: { booking_id?: number; quote_id?: number }) => {
    const q = t.booking_id ? `booking_id=${t.booking_id}` : `quote_id=${t.quote_id}`;
    return apiService.get<TipInfo>(`/tips/info?${q}`);
  },
  send: (b: { booking_id?: number; quote_id?: number; amount: number; note?: string; staff_id?: number | null }) => apiService.post<Tip>('/tips', b),
  received: () => apiService.get<{ total: number; tips: Tip[] }>('/tips/received'),
  sent: () => apiService.get<Tip[]>('/tips/sent'),
};

export const tipErrText = (e: any): string => {
  const d = e?.response?.data?.detail;
  return typeof d === 'string' ? d : e?.message || 'Could not send the tip';
};
