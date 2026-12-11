import React from 'react';
import { Armchair, CheckCircle2, Clock, Percent, ShieldAlert } from 'lucide-react';
import type { OccupancyOverview } from '../../types/domain';
import { KpiCard } from '../cards/KpiCard';
import { formatIndianNumber } from '../../utils/libraryRules';

interface OccupancySummaryProps {
  overview: OccupancyOverview;
}

export function OccupancySummary({ overview }: OccupancySummaryProps) {
  const operationalSeats = overview.totalSeats - overview.unavailableSeats;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <KpiCard
        label="Verified Occupancy"
        value={`${overview.overallOccupancyPercentage}%`}
        helper={`${formatIndianNumber(overview.occupiedSeats)} of ${formatIndianNumber(operationalSeats)} operational seats`}
        accent={overview.overallOccupancyPercentage >= 75 ? 'amber' : 'navy'}
        icon={<Percent className="h-4 w-4" />}
      />
      <KpiCard
        label="Available Now"
        value={formatIndianNumber(overview.availableSeats)}
        helper="Open for walk-in or slot booking"
        accent="sage"
        icon={<CheckCircle2 className="h-4 w-4" />}
      />
      <KpiCard
        label="Checked-In Occupied"
        value={formatIndianNumber(overview.occupiedSeats)}
        helper="Verified active study sessions"
        icon={<Armchair className="h-4 w-4" />}
      />
      <KpiCard
        label="Reserved (Awaiting Check-In)"
        value={formatIndianNumber(overview.reservedSeats)}
        helper="Confirmed bookings not yet checked in"
        accent="amber"
        icon={<Clock className="h-4 w-4" />}
      />
      <KpiCard
        label="Unavailable Seats"
        value={formatIndianNumber(overview.unavailableSeats)}
        helper="Out of service or under maintenance"
        accent={overview.unavailableSeats > 0 ? 'red' : 'navy'}
        icon={<ShieldAlert className="h-4 w-4" />}
      />
    </div>
  );
}
