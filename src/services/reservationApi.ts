import type { Loan, QueryParams, Reservation } from '../types/domain';
import { apiRequest } from './apiClient';
import { IS_DEMO_MODE } from './config';
import { demoEngine } from './demo/demoEngine';

export const reservationApi = {
  async listAdmin(params: QueryParams = {}, signal?: AbortSignal): Promise<Reservation[]> {
    if (IS_DEMO_MODE) return demoEngine.getAdminReservations(params);
    return apiRequest<Reservation[]>('/admin/reservations', { params, signal });
  },

  async listMine(signal?: AbortSignal): Promise<Reservation[]> {
    if (IS_DEMO_MODE) return demoEngine.getStudentReservations();
    return apiRequest<Reservation[]>('/student/me/reservations', { signal });
  },

  async joinQueue(bookId: string): Promise<Reservation> {
    if (IS_DEMO_MODE) return demoEngine.createReservation(bookId);
    return apiRequest<Reservation>('/reservations', { method: 'POST', body: { bookId } });
  },

  async cancel(reservationId: string): Promise<void> {
    if (IS_DEMO_MODE) return demoEngine.cancelReservation(reservationId);
    await apiRequest<void>(`/reservations/${encodeURIComponent(reservationId)}`, {
      method: 'DELETE',
    });
  },

  async fulfillPickup(reservationId: string): Promise<Loan> {
    if (IS_DEMO_MODE) return demoEngine.fulfillReservation(reservationId);
    return apiRequest<Loan>(
      `/admin/reservations/${encodeURIComponent(reservationId)}/fulfill`,
      { method: 'POST' }
    );
  },

  async markExpired(reservationId: string): Promise<void> {
    if (IS_DEMO_MODE) return demoEngine.expireReservation(reservationId);
    await apiRequest<void>(`/admin/reservations/${encodeURIComponent(reservationId)}/expire`, {
      method: 'POST',
    });
  },
};
