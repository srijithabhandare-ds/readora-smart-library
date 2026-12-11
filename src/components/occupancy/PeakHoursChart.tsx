import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { PeakHourMetric } from '../../types/domain';

interface PeakHoursChartProps {
  data: PeakHourMetric[];
}

export function PeakHoursChart({ data }: PeakHoursChartProps) {
  return (
    <div className="rounded-md border border-[#E5E3DC] bg-white p-5">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-[#172B3A]">
          Peak Library Occupancy Hours (IST)
        </h3>
        <p className="mt-0.5 text-xs text-[#828782]">
          Verified seat check-ins vs advance reservations across daily Indian Standard Time slots.
        </p>
      </div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E5E3DC" vertical={false} />
            <XAxis
              dataKey="hourLabel"
              tick={{ fontSize: 11, fill: '#5C615D' }}
              axisLine={{ stroke: '#E5E3DC' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#5C615D' }}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
            />
            <Tooltip
              contentStyle={{
                borderRadius: 6,
                border: '1px solid #E5E3DC',
                fontSize: 12,
                backgroundColor: '#FFFFFF',
              }}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar
              dataKey="verifiedOccupied"
              name="Verified Check-Ins"
              fill="#172B3A"
              radius={[3, 3, 0, 0]}
            />
            <Bar
              dataKey="reservedBookings"
              name="Reserved Bookings"
              fill="#C18A53"
              radius={[3, 3, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
