import apiService from './api';
import { supabase } from '../lib/supabase';

export interface DayHours { day: number | string; name?: string; open: boolean; start?: string | null; end?: string | null }
export interface WorkPhoto { id: number; url: string; caption?: string | null }
export interface ProviderLocation { latitude: number; longitude: number; address?: string | null; name?: string | null }
export interface ProfileExtras { hours: DayHours[]; open_now: boolean | null; work_photos: WorkPhoto[]; location: ProviderLocation | null; max_photos: number }
export interface ReturnPolicy { policy: string; window_days: number; is_default: boolean; shipping_note: string; shipping_is_default: boolean }
export interface DashboardLayout { order: string[]; hidden: string[] }
export interface ProviderPrefs { show_location: boolean | null; dashboard_layout: DashboardLayout }

export const profileExtrasService = {
  forProvider: (authId: string): Promise<ProfileExtras> => apiService.get<ProfileExtras>(`/providers/${authId}/extras`),
  returnPolicy: (authId: string): Promise<ReturnPolicy> => apiService.get<ReturnPolicy>(`/providers/${authId}/return-policy`),
  myReturnPolicy: (): Promise<ReturnPolicy> => apiService.get<ReturnPolicy>('/me/return-policy'),
  setReturnPolicy: (body: { policy: string; window_days: number; shipping_note?: string }): Promise<any> => apiService.put('/me/return-policy', body),
  getPrefs: (): Promise<ProviderPrefs> => apiService.get<ProviderPrefs>('/provider/prefs'),
  setPrefs: (body: { show_location?: boolean; dashboard_layout?: DashboardLayout }): Promise<any> => apiService.put('/provider/prefs', body),
  addPhoto: (url: string, caption?: string): Promise<WorkPhoto> => apiService.post<WorkPhoto>('/provider/work-photos', { url, caption: caption || null }),
  deletePhoto: (id: number): Promise<any> => apiService.delete(`/provider/work-photos/${id}`),

  /** Uploads one local image to the `media` bucket under `<auth_id>/work/` and returns its public URL. */
  async uploadPhoto(uri: string, authId: string): Promise<string> {
    const path = `${authId}/work/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const bytes = await (await fetch(uri)).arrayBuffer();
    const { error } = await supabase.storage.from('media').upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
    if (error) throw new Error(error.message || 'Upload failed');
    return supabase.storage.from('media').getPublicUrl(path).data.publicUrl;
  },
};
