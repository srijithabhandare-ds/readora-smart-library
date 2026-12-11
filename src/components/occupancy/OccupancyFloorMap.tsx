import React from 'react';
import { Plug, VolumeX } from 'lucide-react';
import type { StudySeat } from '../../types/domain';
import { SeatStatusIndicator } from './SeatStatusIndicator';

interface OccupancyFloorMapProps {
  seats: StudySeat[];
  onSelectSeat?: (seat: StudySeat) => void;
  selectedSeatId?: string | null;
  showOccupantName?: boolean;
}

const SEAT_CARD_CLASSES: Record<StudySeat['status'], string> = {
  AVAILABLE: 'border-[#55796F]/40 bg-[#F4F8F5] hover:border-[#55796F]',
  RESERVED: 'border-[#C18A53]/45 bg-[#FDF8F1] hover:border-[#C18A53]',
  OCCUPIED: 'border-[#172B3A]/45 bg-[#EEF2F5] hover:border-[#172B3A]',
  UNAVAILABLE: 'border-[#D5D3CA] bg-[#F5F4EF] opacity-75',
};

export function OccupancyFloorMap({
  seats,
  onSelectSeat,
  selectedSeatId,
  showOccupantName = false,
}: OccupancyFloorMapProps) {
  // Group seats by zone for architectural clarity
  const zonesMap = new Map<string, StudySeat[]>();
  for (const s of seats) {
    const arr = zonesMap.get(s.zone) ?? [];
    arr.push(s);
    zonesMap.set(s.zone, arr);
  }

  return (
    <div className="space-y-5">
      {Array.from(zonesMap.entries()).map(([zoneName, zoneSeats]) => (
        <div key={zoneName} className="rounded-md border border-[#E5E3DC] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E3DC] pb-3">
            <div>
              <h4 className="text-sm font-semibold text-[#172B3A]">{zoneName}</h4>
              <p className="text-xs text-[#828782]">
                {zoneSeats.length} desks · {zoneSeats.filter((s) => s.status === 'AVAILABLE').length}{' '}
                available right now
              </p>
            </div>
            {zoneSeats[0]?.isQuietZone && (
              <span className="inline-flex items-center gap-1 rounded bg-[#E8EFEA] px-2 py-0.5 text-[11px] font-medium text-[#2D4F46]">
                <VolumeX className="h-3 w-3" aria-hidden="true" />
                Silent / Quiet Zone
              </span>
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
            {zoneSeats.map((seat) => {
              const isSelected = selectedSeatId === seat.id;
              return (
                <button
                  key={seat.id}
                  type="button"
                  onClick={() => onSelectSeat?.(seat)}
                  className={`flex flex-col justify-between rounded-md border p-3 text-left transition-all ${
                    SEAT_CARD_CLASSES[seat.status]
                  } ${isSelected ? 'ring-2 ring-[#172B3A]' : ''}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-xs font-bold text-[#172B3A]">
                      {seat.seatCode}
                    </span>
                    <div className="flex items-center gap-1 text-[#5C615D]">
                      {seat.hasPowerOutlet && (
                        <Plug className="h-3 w-3" aria-label="Power outlet available" />
                      )}
                      {seat.isQuietZone && (
                        <VolumeX className="h-3 w-3" aria-label="Quiet zone" />
                      )}
                    </div>
                  </div>

                  <p className="mt-1.5 text-[11px] text-[#5C615D]">
                    {seat.seatCategory.replace(/_/g, ' ')}
                  </p>

                  {showOccupantName && seat.currentOccupantName && (
                    <p className="mt-1 truncate text-[11px] font-medium text-[#172B3A]">
                      {seat.currentOccupantName}
                    </p>
                  )}

                  <div className="mt-2.5">
                    <SeatStatusIndicator status={seat.status} compact />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
