import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Armchair, CheckCircle2, LogOut, RefreshCw } from 'lucide-react';
import type { OccupancyOverview, SeatBooking, StudySeat } from '../../types/domain';
import { occupancyApi } from '../../services/occupancyApi';
import { seatApi } from '../../services/seatApi';
import { OccupancySummary } from '../../components/occupancy/OccupancySummary';
import { OccupancyLegend } from '../../components/occupancy/OccupancyLegend';
import { FloorSelector } from '../../components/occupancy/FloorSelector';
import { ZoneOccupancy } from '../../components/occupancy/ZoneOccupancy';
import { OccupancyFloorMap } from '../../components/occupancy/OccupancyFloorMap';
import { PeakHoursChart } from '../../components/occupancy/PeakHoursChart';
import { LoadingSkeleton } from '../../components/feedback/LoadingSkeleton';
import { ErrorState } from '../../components/feedback/ErrorState';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { useToast } from '../../components/feedback/ToastProvider';
import { formatDate, formatDateTime, formatTime12h } from '../../utils/libraryRules';

export function StudentOccupancyPage() {
  const { notify } = useToast();
  const [overview, setOverview] = useState<OccupancyOverview | null>(null);
  const [selectedFloorId, setSelectedFloorId] = useState<string>('');
  const [selectedZoneId, setSelectedZoneId] = useState<string>('');
  const [floorSeats, setFloorSeats] = useState<StudySeat[]>([]);
  const [myBookings, setMyBookings] = useState<SeatBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, bks] = await Promise.all([
        occupancyApi.getOverview(),
        seatApi.listMyBookings(),
      ]);
      setOverview(ov);
      setMyBookings(bks);
      const flId = selectedFloorId || ov.floors[0]?.floorId || '';
      setSelectedFloorId(flId);
      if (flId) {
        const seats = await occupancyApi.getFloorSeats(flId);
        setFloorSeats(seats);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load live occupancy.');
    } finally {
      setLoading(false);
    }
  }, [selectedFloorId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleFloorChange = async (floorId: string) => {
    setSelectedFloorId(floorId);
    setSelectedZoneId('');
    const seats = await occupancyApi.getFloorSeats(floorId);
    setFloorSeats(seats);
  };

  const handleSelfCheckIn = async (bookingId: string) => {
    setBusyId(bookingId);
    try {
      await occupancyApi.checkIn(bookingId);
      notify({
        title: 'Checked in successfully',
        description: 'Your study seat is now marked OCCUPIED.',
        variant: 'success',
      });
      await load();
    } catch (err) {
      notify({
        title: 'Check-in failed',
        description: err instanceof Error ? err.message : 'Unable to check in.',
        variant: 'error',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSelfCheckOut = async (bookingId: string) => {
    setBusyId(bookingId);
    try {
      await occupancyApi.checkOut(bookingId);
      notify({
        title: 'Checked out',
        description: 'Thank you for releasing your study seat for other students.',
        variant: 'info',
      });
      await load();
    } catch (err) {
      notify({
        title: 'Check-out failed',
        description: err instanceof Error ? err.message : 'Unable to check out.',
        variant: 'error',
      });
    } finally {
      setBusyId(null);
    }
  };

  if (loading && !overview) return <LoadingSkeleton variant="dashboard" />;
  if (error || !overview) return <ErrorState message={error || 'Occupancy unavailable.'} onRetry={load} />;

  const floorZones = overview.zones.filter((z) => z.floorId === selectedFloorId);
  const displayedSeats = selectedZoneId
    ? floorSeats.filter((s) => s.zoneId === selectedZoneId)
    : floorSeats;
  const activeMyBookings = myBookings.filter(
    (b) => b.status === 'CONFIRMED' || b.status === 'CHECKED_IN'
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#55796F]">
            {overview.buildingName} · As of {formatDateTime(overview.asOfTimestamp)}
          </p>
          <h2 className="mt-1 text-xl font-bold text-[#172B3A]">Live Library Occupancy Map</h2>
          <p className="mt-0.5 text-sm text-[#828782]">
            Find quiet study zones with open desks before heading to the library, or check in to
            your reserved seat.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DC] bg-white px-3.5 py-2 text-xs font-medium text-[#262B2D] hover:bg-[#F5F4EF]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <Link
            to="/student/study-spaces"
            className="inline-flex items-center gap-1.5 rounded-md bg-[#55796F] px-4 py-2 text-xs font-medium text-white hover:bg-[#46665D]"
          >
            <Armchair className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Book a Study Seat</span>
          </Link>
        </div>
      </div>

      <OccupancySummary overview={overview} />
      <OccupancyLegend />

      {activeMyBookings.length > 0 && (
        <section className="rounded-md border border-[#E5E3DC] bg-white p-5">
          <h3 className="text-sm font-semibold text-[#172B3A]">My Active Seat Sessions</h3>
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {activeMyBookings.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#E5E3DC] bg-[#FAF9F6] px-4 py-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-[#172B3A]">{b.seatCode}</span>
                    <StatusBadge status={b.status} />
                  </div>
                  <p className="mt-1 text-xs text-[#5C615D]">
                    {b.zone} · {b.floor}
                  </p>
                  <p className="text-xs text-[#828782] tabular-nums">
                    {formatDate(b.bookingDate)} · {formatTime12h(b.startTime)} –{' '}
                    {formatTime12h(b.endTime)} IST
                  </p>
                </div>

                {b.status === 'CONFIRMED' ? (
                  <button
                    type="button"
                    disabled={busyId === b.id}
                    onClick={() => handleSelfCheckIn(b.id)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#55796F] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#46665D] disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Check In</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === b.id}
                    onClick={() => handleSelfCheckOut(b.id)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#172B3A] bg-white px-3 py-1.5 text-xs font-medium text-[#172B3A] hover:bg-[#F5F4EF] disabled:opacity-50"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Check Out</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <FloorSelector
        floors={overview.floors}
        selectedFloorId={selectedFloorId}
        onSelectFloor={handleFloorChange}
      />

      <ZoneOccupancy
        zones={floorZones}
        selectedZoneId={selectedZoneId}
        onSelectZone={setSelectedZoneId}
      />

      <OccupancyFloorMap seats={displayedSeats} />

      <PeakHoursChart data={overview.peakHours} />
    </div>
  );
}
