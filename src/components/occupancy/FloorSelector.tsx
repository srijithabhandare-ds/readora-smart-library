import React from 'react';
import { Building2 } from 'lucide-react';
import type { FloorOccupancyMetric } from '../../types/domain';

interface FloorSelectorProps {
  floors: FloorOccupancyMetric[];
  selectedFloorId: string;
  onSelectFloor: (floorId: string) => void;
}

export function FloorSelector({ floors, selectedFloorId, onSelectFloor }: FloorSelectorProps) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Library floors">
      {floors.map((floor) => {
        const isActive = floor.floorId === selectedFloorId;
        return (
          <button
            key={floor.floorId}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectFloor(floor.floorId)}
            className={`flex items-center gap-2.5 rounded-md border px-3.5 py-2 text-left transition-colors ${
              isActive
                ? 'border-[#172B3A] bg-[#172B3A] text-white'
                : 'border-[#E5E3DC] bg-white text-[#262B2D] hover:bg-[#F5F4EF]'
            }`}
          >
            <Building2
              className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#A3C1B7]' : 'text-[#55796F]'}`}
              aria-hidden="true"
            />
            <div>
              <p className="text-xs font-semibold whitespace-nowrap">{floor.floorName}</p>
              <p
                className={`text-[11px] tabular-nums ${
                  isActive ? 'text-[#F5F4EF]/80' : 'text-[#828782]'
                }`}
              >
                {floor.availableSeats} free · {floor.occupiedSeats} occupied · {floor.occupancyPercentage}%
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
