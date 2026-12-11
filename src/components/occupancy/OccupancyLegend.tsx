import React from 'react';
import { Info } from 'lucide-react';
import { SeatStatusIndicator } from './SeatStatusIndicator';

export function OccupancyLegend() {
  return (
    <div className="rounded-md border border-[#E5E3DC] bg-white px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <SeatStatusIndicator status="AVAILABLE" />
          <SeatStatusIndicator status="RESERVED" />
          <SeatStatusIndicator status="OCCUPIED" />
          <SeatStatusIndicator status="UNAVAILABLE" />
        </div>
        <p className="inline-flex items-center gap-1.5 text-xs text-[#5C615D]">
          <Info className="h-3.5 w-3.5 shrink-0 text-[#55796F]" aria-hidden="true" />
          <span>
            Occupancy reflects verified check-ins and active seat bookings — not hardware sensors.
          </span>
        </p>
      </div>
    </div>
  );
}
