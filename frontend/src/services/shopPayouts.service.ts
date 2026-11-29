import apiService from './api';

export interface ShopPayout {
  id: number; order_id: number; gross: number; commission: number; commission_pct: number; net: number;
  status: 'held' | 'released' | 'void'; due_at?: string | null; released_at?: string | null; created_at?: string;
}
export interface ShopPayoutsResponse { hold_hours: number; payouts: ShopPayout[]; summary: { held: number; released: number } }

export const shopPayoutsService = {
  mine: (): Promise<ShopPayoutsResponse> => apiService.get<ShopPayoutsResponse>('/shop/payouts/me'),
};
