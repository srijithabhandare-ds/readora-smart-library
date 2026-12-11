import React from 'react';
import type { SeatOccupancyStatus } from '../../types/domain';

const STATUS_META: Record<
  SeatOccupancyStatus,
  { label: string; dotClass: string; bgClass: string; borderClass: string; textClass: string }
> = {
  AVAILABLE: {
    label: 'Available',
    dotClass: 'bg-[#55796F]',
    bgClass: 'bg-[#E8EFEA]',
    borderClass: 'border-[#55796F]/35',
    textClass: 'text-[#2D4F46]',
  },
  RESERVED: {
    label: 'Reserved (Booked)',
    dotClass: 'bg-[#C18A53]',
    bgClass: 'bg-[#FBF3E8]',
    borderClass: 'border-[#C18A53]/40',
    textClass: 'text-[#7C5225]',
  },
  OCCUPIED: {
    label: 'Occupied (Checked In)',
    dotClass: 'bg-[#172B3A]',
    bgClass: 'bg-[#E8EDF1]',
    borderClass: 'border-[#172B3A]/40',
    textClass: 'text-[#172B3A]',
  },
  UNAVAILABLE: {
    label: 'Unavailable',
    dotClass: 'bg-[#828782]',
    bgClass: 'bg-[#F1F0EB]',
    borderClass: 'border-[#D5D3CA]',
    textClass: 'text-[#5C615D]',
  },
};

interface SeatStatusIndicatorProps {
  status: SeatOccupancyStatus;
  compact?: boolean;
}

export function SeatStatusIndicator({ status, compact = false }: SeatStatusIndicatorProps) {
  const meta = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${meta.bgClass} ${meta.borderClass} ${meta.textClass}`}
    >
      <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} aria-hidden="true" />
      <span>{compact ? status.charAt(0) + status.slice(1).toLowerCase() : meta.label}</span>
    </span>
  );
}
