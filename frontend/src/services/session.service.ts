import apiService from './api';

export interface BookingQueue {
  booking_id: number; state: string; is_today: boolean;
  position?: number; ahead?: number; estimated_wait_minutes?: number; someone_in_session?: boolean;
}
export interface QueueItem {
  id: number; time: string; state: 'confirmed' | 'checked_in' | 'in_session' | 'completed'; minutes: number;
  customer_name: string; staff_name?: string | null;
}
export interface ProviderQueueData { date: string; in_session: QueueItem[]; up_next: QueueItem[]; completed: QueueItem[] }

export const sessionService = {
  checkIn: (bookingId: string | number): Promise<any> => apiService.post(`/bookings/${bookingId}/check-in`),
  start: (bookingId: string | number): Promise<any> => apiService.post(`/bookings/${bookingId}/start-session`),
  queue: (bookingId: string | number): Promise<BookingQueue> => apiService.get<BookingQueue>(`/bookings/${bookingId}/queue`),
  providerQueue: (): Promise<ProviderQueueData> => apiService.get<ProviderQueueData>('/provider/queue'),
};
