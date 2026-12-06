import apiService from './api';
import { Booking, CreateBookingRequest } from '../types';
import { normalizeBooking } from '../utils/normalize';

const asList = (raw: any): any[] => {
  if (Array.isArray(raw)) return raw;
  return raw?.data || raw?.bookings || raw?.results || [];
};

const normalizeBookingStatus = (status: string): string => {
  const value = String(status ?? '').trim();
  if (!value) return '';

  const normalized = value
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/-/g, '_')
    .replace(/[^a-z0-9_]/g, '');

  if (!normalized) return '';
  if (['no_show', 'noshow', 'no-show'].includes(normalized)) return 'no_show';
  if (['provider_no_show', 'user_no_show'].includes(normalized)) return normalized;
  if (['cancelled', 'canceled'].includes(normalized)) return 'canceled';
  return normalized;
};

export const bookingService = {
  // Create booking. GROUND TRUTH (Phase 6 - verified against production
  // web app source, frontend/src/screens/ProviderProfileScreen.jsx
  // handleConfirmBooking): the real payload is provider_id (int),
  // customer_id, customer_auth_id, booking_date ("YYYY-MM-DD"),
  // booking_time (raw slot string), service_ids (array, even for a single
  // service), service_duration_minutes, notes, status ("pending_payment"),
  // and an optional staff_id - NOT { provider_id, service_id,
  // scheduled_at } as previously assumed.
  async rescheduleState(bookingId: string | number): Promise<any> {
    return apiService.get<any>(`/bookings/${bookingId}/reschedule`);
  },

  async rescheduleSlots(bookingId: string | number, date: string): Promise<string[]> {
    const res = await apiService.get<any>(`/bookings/${bookingId}/reschedule/slots?date=${date}`);
    return res?.slots || [];
  },

  async reschedulePropose(bookingId: string | number, data: { new_date: string; new_time: string; reason?: string }): Promise<any> {
    return apiService.post<any>(`/bookings/${bookingId}/reschedule`, data);
  },

  async rescheduleRespond(bookingId: string | number, action: 'accept' | 'decline' | 'cancel'): Promise<any> {
    return apiService.post<any>(`/bookings/${bookingId}/reschedule/respond`, { action });
  },

  async homeQuote(providerId: number, latitude: number, longitude: number): Promise<{
    available: boolean; in_range?: boolean; distance_km?: number; radius_km?: number; travel_fee?: number; reason?: string | null;
  }> {
    return apiService.post<any>('/bookings/home-quote', { provider_id: providerId, latitude, longitude });
  },

  // Typed address -> coordinates, so a home visit can be booked to any address (home, office, elsewhere).
  async geocodeAddress(address: string): Promise<{ found: boolean; latitude?: number; longitude?: number; label?: string; message?: string }> {
    return apiService.post<any>('/geocode/address', { address });
  },

  async createBooking(data: CreateBookingRequest): Promise<Booking> {
    const scheduledDate = data.scheduledAt ? new Date(data.scheduledAt) : null;
    const providerId = data.provider_id ?? data.providerId;
    const serviceId = data.service_id ?? data.serviceId;
    const serviceIds = data.service_ids?.length ? data.service_ids : serviceId != null ? [Number(serviceId)] : [];
    const bookingDate = data.booking_date || (scheduledDate && !Number.isNaN(scheduledDate.getTime()) ? scheduledDate.toISOString().slice(0, 10) : '');
    const bookingTime = data.booking_time || (scheduledDate && !Number.isNaN(scheduledDate.getTime()) ? scheduledDate.toISOString().slice(11, 16) : '');

    const amount = Number(data.totalAmount ?? (data as any).amount);
    if (!providerId || !serviceIds.length || !bookingDate || !bookingTime || !Number.isFinite(amount) || amount <= 0 || !data.paymentMethod) {
      throw new Error('Provider, service, scheduled time, total amount, and payment method are required.');
    }

    const raw = await apiService.post<any>('/bookings', {
      ...data,
      provider_id: Number(providerId),
      service_ids: serviceIds.map((id) => Number(id)),
      booking_date: bookingDate,
      booking_time: bookingTime,
    });
    return normalizeBooking(raw);
  },

  // List bookings for the current user (customer sees their bookings,
  // provider sees bookings made against them - the production API scopes
  // this server-side based on the authenticated user).
  async getBookings(params?: { status?: string; role?: 'customer' | 'provider' }): Promise<Booking[]> {
    const raw = await apiService.get<any>('/bookings', { params });
    return asList(raw).map(normalizeBooking);
  },

  async getBooking(id: string, role?: 'customer' | 'provider'): Promise<Booking> {
    const raw = await apiService.get<any>(`/bookings/${id}`, { params: role ? { role } : undefined });
    return normalizeBooking(raw);
  },

  // GROUND TRUTH (Phase 6.1 - verified against production web app source,
  // frontend/src/services/api.js `bookingsAPI.updateStatus` +
  // frontend/src/screens/BookingDetailsScreen.jsx handleStatusUpdate):
  //   PUT /bookings/{id}?status={status}&role={role}&auth_id={authId}
  // NO request body at all - status/role/auth_id are all query params.
  // Sending `{status}` as a JSON body (as this previously did) is exactly
  // why the backend replied "field required" - it never received the
  // query params it actually requires.
  // Real status values (confirmed from web's STATUS_CONFIG): pending_payment,
  // pending, confirmed, completed, canceled, declined, no_show_pending,
  // user_no_show, provider_no_show, disputed. NOT "cancelled"/"rejected".
  async updateBookingStatus(
    id: string,
    status: string,
    role: 'customer' | 'provider',
    authId: string
  ): Promise<Booking> {
    const bookingId = String(id ?? '').trim();
    const safeStatus = normalizeBookingStatus(status);

    if (!bookingId) throw new Error('Booking id is required.');
    if (!safeStatus) throw new Error('A valid booking status is required.');

    const raw = await apiService.put<any>(`/bookings/${bookingId}`, undefined, {
      params: { status: safeStatus, role, auth_id: authId || undefined },
    });
    return normalizeBooking(raw);
  },

  // Customer or provider cancel - both use status "canceled" (single L,
  // matching the real backend value) via the same updateStatus contract.
  async cancelBooking(id: string, role: 'customer' | 'provider', authId: string): Promise<Booking> {
    return this.updateBookingStatus(id, 'canceled', role, authId);
  },

  // ---- Booking lifecycle (auto-cancel, late-cancel fee, completion prompts) ----
  async cancelPolicy(id: string | number, authId: string): Promise<any> {
    return apiService.get<any>(`/bookings/${id}/cancel-policy`, { params: { auth_id: authId } });
  },

  async remindConfirmation(id: string | number, authId: string): Promise<any> {
    return apiService.post<any>(`/bookings/${id}/remind-confirmation`, { auth_id: authId });
  },

  async customerConfirm(id: string | number, authId: string, completed: boolean, reason?: string): Promise<any> {
    return apiService.post<any>(`/bookings/${id}/customer-confirm`, { auth_id: authId, completed, reason: reason || null });
  },

  async dismissReviewPrompt(authId: string, bookingId: number): Promise<void> {
    await apiService.post<any>('/booking-actions/dismiss-review', { auth_id: authId, booking_id: bookingId });
  },

  async pendingActions(authId: string, role: 'customer' | 'provider'): Promise<any[]> {
    const res = await apiService.get<any>('/booking-actions/pending', { params: { auth_id: authId, role } });
    return Array.isArray(res?.items) ? res.items : [];
  },

  async reportNoShow(id: string | number, authId: string, reason?: string): Promise<any> {
    return apiService.post<any>(`/bookings/${id}/no-show/report`, { auth_id: authId, ...(reason ? { reason } : {}) });
  },

  // Provider accepts a pending booking.
  async acceptBooking(id: string, authId: string): Promise<Booking> {
    return this.updateBookingStatus(id, 'confirmed', 'provider', authId);
  },

  // Provider rejects a pending booking - real status value is "declined",
  // not "rejected".
  async declineBooking(id: string, authId: string): Promise<Booking> {
    return this.updateBookingStatus(id, 'declined', 'provider', authId);
  },

  // Provider marks an accepted booking as done.
  async completeBooking(id: string, authId: string): Promise<Booking> {
    return this.updateBookingStatus(id, 'completed', 'provider', authId);
  },

  async rescheduleBooking(id: string, scheduledAt: string): Promise<Booking> {
    const raw = await apiService.put<any>(`/bookings/${id}`, { scheduled_at: scheduledAt });
    return normalizeBooking(raw);
  },

  // GROUND TRUTH (Phase 6 - verified against production web app source,
  // frontend/src/services/api.js `paymentsAPI.payWithWallet`):
  //   POST /bookings/{bookingId}/pay-with-wallet?auth_id={customerAuthId}
  // No request body - only the customer's Supabase auth_id as a query
  // param. (Phase 5D had guessed `amount` as a query param, matching the
  // sibling `topup` endpoint - that guess is now corrected to match the
  // real web app contract exactly.)
  async payWithWallet(id: string, authId: string): Promise<Booking> {
    const raw = await apiService.post<any>(`/bookings/${id}/pay-with-wallet`, undefined, {
      params: { auth_id: authId },
    });
    return normalizeBooking(raw);
  },

  async getBookingChat(id: string): Promise<any[]> {
    const raw = await apiService.get<any>(`/bookings/${id}/chat`);
    return asList(raw);
  },

  async sendBookingChatMessage(id: string, message: string): Promise<any> {
    return apiService.post(`/bookings/${id}/chat`, { message });
  },
};