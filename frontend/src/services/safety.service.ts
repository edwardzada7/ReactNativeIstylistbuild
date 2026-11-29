import apiService from './api';

export interface SafetyState {
  checkins: { kind: string; role: string }[];
  has_contact: boolean;
  emergency_number: string;
  home_service: boolean;
}

export const safetyService = {
  getBooking: (bookingId: string | number): Promise<SafetyState> => apiService.get(`/safety/booking/${bookingId}`),
  sos: (body: any): Promise<any> => apiService.post('/safety/sos', body),
  checkin: (body: any): Promise<any> => apiService.post('/safety/checkin', body),
  getContact: (): Promise<any> => apiService.get('/safety/emergency-contact'),
  saveContact: (body: { name: string; phone: string; email?: string }): Promise<any> => apiService.put('/safety/emergency-contact', body),
};
