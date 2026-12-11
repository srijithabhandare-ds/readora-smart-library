import React from 'react';
import { VolumeX, Users } from 'lucide-react';
import type { ZoneOccupancyMetric } from '../../types/domain';

interface ZoneOccupancyProps {
  zones: ZoneOccupancyMetric[];
  selectedZoneId?: string;
  onSelectZone?: (zoneId: string) => void;
}

export function ZoneOccupancy({ zones, selectedZoneId, onSelectZone }: ZoneOccupancyProps) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {zones.map((zone) => {
        const isSelected = selectedZoneId === zone.zoneId;
        const barColor =
          zone.occupancyPercentage >= 75
            ? 'bg-[#B6534C]'
            : zone.occupancyPercentage >= 45
              ? 'bg-[#C18A53]'
              : 'bg-[#55796F]';

        return (
          <button
            key={zone.zoneId}
            type="button"
            onClick={() => onSelectZone?.(isSelected ? '' : zone.zoneId)}
            className={`w-full rounded-md border p-4 text-left transition-colors ${
              isSelected
                ? 'border-[#172B3A] bg-[#F5F4EF]'
                : 'border-[#E5E3DC] bg-white hover:bg-[#FAF9F6]'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-[#172B3A]">{zone.zoneName}</p>
                <p className="mt-0.5 text-xs text-[#828782]">{zone.floorName}</p>
              </div>
              <span className="inline-flex items-center gap-1 rounded bg-[#F5F4EF] px-2 py-0.5 text-[11px] font-medium text-[#5C615D]">
                {zone.isQuietZone ? (
                  <>
                    <VolumeX className="h-3 w-3 text-[#55796F]" aria-hidden="true" />
                    Quiet Zone
                  </>
                ) : (
                  <>
                    <Users className="h-3 w-3 text-[#172B3A]" aria-hidden="true" />
                    Collaborative
                  </>
                )}
              </span>
            </div>

            <div className="mt-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#5C615D]">Verified occupancy</span>
                <span className="font-semibold text-[#172B3A] tabular-nums">
                  {zone.occupancyPercentage}%
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-sm bg-[#E5E3DC]">
                <div
                  className={`h-full transition-all ${barColor}`}
                  style={{ width: `${Math.min(100, zone.occupancyPercentage)}%` }}
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5C615D] tabular-nums">
              <span className="text-[#2D4F46] font-medium">{zone.availableSeats} Available</span>
              <span>·</span>
              <span>{zone.reservedSeats} Reserved</span>
              <span>·</span>
              <span className="font-medium text-[#172B3A]">{zone.occupiedSeats} Occupied</span>
              {zone.unavailableSeats > 0 && (
                <>
                  <span>·</span>
                  <span>{zone.unavailableSeats} Unavailable</span>
                </>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
