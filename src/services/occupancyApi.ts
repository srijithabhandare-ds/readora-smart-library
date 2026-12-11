import type {
  BuildingFloor,
  LibraryZone,
  OccupancyOverview,
  PeakHourMetric,
  SeatBooking,
  StudySeat,
  ZoneOccupancyMetric,
} from '../types/domain';
import { apiRequest } from './apiClient';
import { IS_DEMO_MODE } from './config';
import { demoEngine } from './demo/demoEngine';

export const occupancyApi = {
  async getOverview(signal?: AbortSignal): Promise<OccupancyOverview> {
    if (IS_DEMO_MODE) return demoEngine.getOccupancyOverview();
    return apiRequest<OccupancyOverview>('/occupancy/overview', { signal });
  },

  async getFloors(signal?: AbortSignal): Promise<BuildingFloor[]> {
    if (IS_DEMO_MODE) return demoEngine.getFloors();
    return apiRequest<BuildingFloor[]>('/occupancy/floors', { signal });
  },

  async getFloorZones(floorId: string, signal?: AbortSignal): Promise<ZoneOccupancyMetric[]> {
    if (IS_DEMO_MODE) return demoEngine.getFloorZones(floorId);
    return apiRequest<ZoneOccupancyMetric[]>(
      `/occupancy/floors/${encodeURIComponent(floorId)}/zones`,
      { signal }
    );
  },

  async getFloorSeats(floorId: string, signal?: AbortSignal): Promise<StudySeat[]> {
    if (IS_DEMO_MODE) return demoEngine.getFloorSeats(floorId);
    return apiRequest<StudySeat[]>(
      `/occupancy/floors/${encodeURIComponent(floorId)}/seats`,
      { signal }
    );
  },

  async getPeakHours(signal?: AbortSignal): Promise<PeakHourMetric[]> {
    if (IS_DEMO_MODE) return demoEngine.getPeakHours();
    return apiRequest<PeakHourMetric[]>('/occupancy/peak-hours', { signal });
  },

  async checkIn(bookingId: string): Promise<SeatBooking> {
    if (IS_DEMO_MODE) return demoEngine.checkInSeatBooking(bookingId);
    return apiRequest<SeatBooking>(
      `/seat-bookings/${encodeURIComponent(bookingId)}/check-in`,
      { method: 'POST' }
    );
  },

  async checkOut(bookingId: string): Promise<SeatBooking> {
    if (IS_DEMO_MODE) return demoEngine.checkOutSeatBooking(bookingId);
    return apiRequest<SeatBooking>(
      `/seat-bookings/${encodeURIComponent(bookingId)}/check-out`,
      { method: 'POST' }
    );
  },

  async createFloor(payload: {
    buildingName?: string;
    floorName: string;
    levelNumber: number;
    description: string;
  }): Promise<BuildingFloor> {
    if (IS_DEMO_MODE) return demoEngine.createFloor(payload);
    return apiRequest<BuildingFloor>('/admin/occupancy/floors', {
      method: 'POST',
      body: payload,
    });
  },

  async createZone(payload: {
    floorId: string;
    name: string;
    category: LibraryZone['category'];
    isQuietZone: boolean;
  }): Promise<LibraryZone> {
    if (IS_DEMO_MODE) return demoEngine.createZone(payload);
    return apiRequest<LibraryZone>(
      `/admin/occupancy/floors/${encodeURIComponent(payload.floorId)}/zones`,
      { method: 'POST', body: payload }
    );
  },
};
