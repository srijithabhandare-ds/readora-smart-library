import type { SeatBooking, StudySeat } from '../types/domain';
import { apiRequest } from './apiClient';
import { IS_DEMO_MODE } from './config';
import { demoEngine } from './demo/demoEngine';

export type SeatAvailabilityItem = StudySeat & {
  isAvailableForSlot: boolean;
  bookedBy?: string;
};

export const seatApi = {
  async listSeats(signal?: AbortSignal): Promise<StudySeat[]> {
    if (IS_DEMO_MODE) return demoEngine.getStudySeats();
    return apiRequest<StudySeat[]>('/study-seats', { signal });
  },

  async listAdminSeats(signal?: AbortSignal): Promise<StudySeat[]> {
    if (IS_DEMO_MODE) return demoEngine.getStudySeats();
    return apiRequest<StudySeat[]>('/admin/study-seats', { signal });
  },

  async checkAvailability(
    date: string,
    startTime: string,
    endTime: string,
    signal?: AbortSignal
  ): Promise<SeatAvailabilityItem[]> {
    if (IS_DEMO_MODE) return demoEngine.getSeatAvailability(date, startTime, endTime);
    return apiRequest<SeatAvailabilityItem[]>('/study-seats/availability', {
      params: { date, startTime, endTime },
      signal,
    });
  },

  async createSeat(payload: {
    seatCode: string;
    zone: string;
    floor: string;
    floorId?: string;
    zoneId?: string;
    seatCategory?: StudySeat['seatCategory'];
    hasPowerOutlet: boolean;
    isQuietZone: boolean;
  }): Promise<StudySeat> {
    if (IS_DEMO_MODE) return demoEngine.createStudySeat(payload);
    return apiRequest<StudySeat>('/admin/study-seats', { method: 'POST', body: payload });
  },

  async updateSeat(id: string, payload: Partial<StudySeat>): Promise<StudySeat> {
    if (IS_DEMO_MODE) return demoEngine.updateStudySeat(id, payload);
    return apiRequest<StudySeat>(`/admin/study-seats/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
    });
  },

  async listAllBookings(signal?: AbortSignal): Promise<SeatBooking[]> {
    if (IS_DEMO_MODE) return demoEngine.getAllSeatBookings();
    return apiRequest<SeatBooking[]>('/admin/study-seats/bookings', { signal });
  },

  async listMyBookings(signal?: AbortSignal): Promise<SeatBooking[]> {
    if (IS_DEMO_MODE) return demoEngine.getStudentSeatBookings();
    return apiRequest<SeatBooking[]>('/student/me/seat-bookings', { signal });
  },

  async bookSeat(payload: {
    seatId: string;
    bookingDate: string;
    startTime: string;
    endTime: string;
  }): Promise<SeatBooking> {
    if (IS_DEMO_MODE) return demoEngine.bookStudySeat(payload);
    return apiRequest<SeatBooking>('/seat-bookings', { method: 'POST', body: payload });
  },

  async checkInBooking(bookingId: string): Promise<SeatBooking> {
    if (IS_DEMO_MODE) return demoEngine.checkInSeatBooking(bookingId);
    return apiRequest<SeatBooking>(`/seat-bookings/${encodeURIComponent(bookingId)}/check-in`, {
      method: 'POST',
    });
  },

  async checkOutBooking(bookingId: string): Promise<SeatBooking> {
    if (IS_DEMO_MODE) return demoEngine.checkOutSeatBooking(bookingId);
    return apiRequest<SeatBooking>(`/seat-bookings/${encodeURIComponent(bookingId)}/check-out`, {
      method: 'POST',
    });
  },

  async cancelBooking(bookingId: string): Promise<void> {
    if (IS_DEMO_MODE) return demoEngine.cancelSeatBooking(bookingId);
    await apiRequest<void>(`/seat-bookings/${encodeURIComponent(bookingId)}`, {
      method: 'DELETE',
    });
  },
};
