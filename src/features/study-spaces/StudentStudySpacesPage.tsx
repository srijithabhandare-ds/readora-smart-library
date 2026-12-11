import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, MapPin, Plug, VolumeX, XCircle } from 'lucide-react';
import type { SeatBooking } from '../../types/domain';
import { seatApi, type SeatAvailabilityItem } from '../../services/seatApi';
import { IS_DEMO_MODE } from '../../services/config';
import { SEAT_TIME_SLOTS } from '../../utils/indiaConstants';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { LoadingSkeleton } from '../../components/feedback/LoadingSkeleton';
import { ErrorState } from '../../components/feedback/ErrorState';
import { ConfirmationDialog } from '../../components/dialogs/ConfirmationDialog';
import { useToast } from '../../components/feedback/ToastProvider';
import { formatDate, formatTime12h, getAppReferenceDateIso } from '../../utils/libraryRules';

export function StudentStudySpacesPage() {
  const { notify } = useToast();
  const [bookingDate, setBookingDate] = useState(() => getAppReferenceDateIso(IS_DEMO_MODE));
  const [slotId, setSlotId] = useState(SEAT_TIME_SLOTS[1].id);
  const [zoneFilter, setZoneFilter] = useState('ALL');

  const [seats, setSeats] = useState<SeatAvailabilityItem[]>([]);
  const [myBookings, setMyBookings] = useState<SeatBooking[]>([]);
  const [selectedSeatId, setSelectedSeatId] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<SeatBooking | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<SeatBooking | null>(null);

  const activeSlot = useMemo(
    () => SEAT_TIME_SLOTS.find((s) => s.id === slotId) ?? SEAT_TIME_SLOTS[0],
    [slotId]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [avail, mine] = await Promise.all([
        seatApi.checkAvailability(bookingDate, activeSlot.startTime, activeSlot.endTime),
        seatApi.listMyBookings(),
      ]);
      setSeats(avail);
      setMyBookings(mine);
      setSelectedSeatId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load study space availability.');
    } finally {
      setLoading(false);
    }
  }, [bookingDate, activeSlot]);

  useEffect(() => {
    load();
  }, [load]);

  const zones = useMemo(() => Array.from(new Set(seats.map((s) => s.zone))), [seats]);

  const visibleSeats = useMemo(
    () => (zoneFilter === 'ALL' ? seats : seats.filter((s) => s.zone === zoneFilter)),
    [seats, zoneFilter]
  );

  const selectedSeat = useMemo(
    () => seats.find((s) => s.id === selectedSeatId) ?? null,
    [seats, selectedSeatId]
  );

  const handleConfirmBooking = async () => {
    if (!selectedSeat) return;
    setBooking(true);
    try {
      const created = await seatApi.bookSeat({
        seatId: selectedSeat.id,
        bookingDate,
        startTime: activeSlot.startTime,
        endTime: activeSlot.endTime,
      });
      setConfirmedBooking(created);
      notify({
        title: 'Study seat reserved',
        description: `Seat ${created.seatCode} confirmed for ${formatDate(created.bookingDate)} (${formatTime12h(created.startTime)}–${formatTime12h(created.endTime)} IST).`,
        variant: 'success',
      });
      await load();
    } catch (err) {
      notify({
        title: 'Booking conflict',
        description: err instanceof Error ? err.message : 'Unable to reserve seat.',
        variant: 'error',
      });
    } finally {
      setBooking(false);
    }
  };

  const handleCancelBooking = async () => {
    if (!cancelTarget) return;
    setBooking(true);
    try {
      await seatApi.cancelBooking(cancelTarget.id);
      notify({
        title: 'Booking cancelled',
        description: `Released seat ${cancelTarget.seatCode} on ${formatDate(cancelTarget.bookingDate)}.`,
        variant: 'info',
      });
      setCancelTarget(null);
      await load();
    } catch (err) {
      notify({
        title: 'Cancellation failed',
        description: err instanceof Error ? err.message : 'Could not cancel booking.',
        variant: 'error',
      });
    } finally {
      setBooking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#172B3A]">Study Space Booking</h2>
          <p className="mt-0.5 text-sm text-[#828782]">
            Select your date and two-hour IST reading window, then pick an available desk from the
            floor plan.
          </p>
        </div>
        <Link
          to="/student/occupancy"
          className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DC] bg-white px-3.5 py-2 text-xs font-medium text-[#172B3A] hover:bg-[#F5F4EF]"
        >
          <MapPin className="h-3.5 w-3.5 text-[#55796F]" aria-hidden="true" />
          <span>View Live Occupancy Map</span>
        </Link>
      </div>

      {/* Confirmation Banner */}
      {confirmedBooking && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#55796F]/40 bg-[#E8EFEA] px-5 py-4 text-sm text-[#172B3A]"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 text-[#55796F] shrink-0" />
            <div>
              <p className="font-semibold">
                Booking Confirmed — Seat <span className="font-mono">{confirmedBooking.seatCode}</span>
              </p>
              <p className="text-xs text-[#262B2D] mt-0.5">
                {confirmedBooking.zone} ({confirmedBooking.floor}) · {formatDate(confirmedBooking.bookingDate)}{' '}
                · <span className="font-mono">{formatTime12h(confirmedBooking.startTime)} – {formatTime12h(confirmedBooking.endTime)} IST</span> · Ref{' '}
                <span className="font-mono">{confirmedBooking.id}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setConfirmedBooking(null)}
            className="text-xs font-medium text-[#5C615D] hover:text-[#172B3A]"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Date, Time Slot & Zone Selector */}
      <div className="grid grid-cols-1 gap-4 rounded-md border border-[#E5E3DC] bg-white p-5 md:grid-cols-3">
        <div>
          <label htmlFor="sp-date" className="block text-xs font-medium text-[#5C615D]">
            1. Select Date
          </label>
          <input
            id="sp-date"
            type="date"
            value={bookingDate}
            onChange={(e) => setBookingDate(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-[#E5E3DC] bg-white px-3 py-2 text-sm font-mono text-[#262B2D]"
          />
        </div>

        <div>
          <label htmlFor="sp-slot" className="block text-xs font-medium text-[#5C615D]">
            2. Select Time Slot
          </label>
          <select
            id="sp-slot"
            value={slotId}
            onChange={(e) => setSlotId(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-[#E5E3DC] bg-white px-3 py-2 text-sm font-mono text-[#262B2D]"
          >
            {SEAT_TIME_SLOTS.map((slot) => (
              <option key={slot.id} value={slot.id}>
                {slot.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="sp-zone" className="block text-xs font-medium text-[#5C615D]">
            3. Filter Reading Zone
          </label>
          <select
            id="sp-zone"
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-[#E5E3DC] bg-white px-3 py-2 text-sm text-[#262B2D]"
          >
            <option value="ALL">All Reading Zones</option>
            {zones.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Floor Plan Grid + Selection Panel */}
      {loading ? (
        <LoadingSkeleton variant="cards" rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-md border border-[#E5E3DC] bg-white p-5 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E3DC] pb-4">
              <div>
                <h3 className="text-base font-semibold text-[#172B3A]">Seating Floor Map</h3>
                <p className="text-xs text-[#828782]">
                  Showing availability for <span className="font-mono">{bookingDate}</span> ·{' '}
                  <span className="font-mono">{activeSlot.label}</span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#5C615D]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-sm border border-[#55796F] bg-[#E8EFEA]" />
                  Available
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-sm bg-[#172B3A]" />
                  Selected
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-sm border border-[#C18A53]/50 bg-[#FBF3E8]" />
                  Booked
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-sm border border-[#E5E3DC] bg-[#F5F4EF]" />
                  Unavailable
                </span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {visibleSeats.map((seat) => {
                const isSelected = selectedSeatId === seat.id;
                const isUnavailable = seat.status === 'UNAVAILABLE';
                const isBooked = !isUnavailable && !seat.isAvailableForSlot;
                const canSelect = seat.isAvailableForSlot && !isUnavailable;

                const styleClass = isSelected
                  ? 'border-[#172B3A] bg-[#172B3A] text-white'
                  : isUnavailable
                    ? 'border-[#E5E3DC] bg-[#F5F4EF] text-[#828782] cursor-not-allowed'
                    : isBooked
                      ? 'border-[#C18A53]/40 bg-[#FBF3E8] text-[#8E5D28] cursor-not-allowed'
                      : 'border-[#55796F]/40 bg-[#E8EFEA]/65 text-[#172B3A] hover:border-[#172B3A] hover:bg-[#E8EFEA]';

                return (
                  <button
                    key={seat.id}
                    type="button"
                    disabled={!canSelect}
                    onClick={() => setSelectedSeatId(seat.id)}
                    aria-label={`Seat ${seat.seatCode} in ${seat.zone}, ${
                      canSelect ? 'Available' : isUnavailable ? 'Unavailable' : 'Booked'
                    }`}
                    aria-pressed={isSelected}
                    className={`flex flex-col justify-between rounded-md border p-3 text-left transition-colors ${styleClass}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-sm font-bold">{seat.seatCode}</span>
                      <div className="flex items-center gap-1 opacity-80">
                        {seat.hasPowerOutlet && <Plug className="h-3.5 w-3.5" aria-hidden="true" />}
                        {seat.isQuietZone && <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />}
                      </div>
                    </div>
                    <p className="mt-2 truncate text-[11px] opacity-85">{seat.zone}</p>
                    <p className="mt-0.5 text-[10px] font-medium">
                      {isSelected
                        ? 'Selected'
                        : isUnavailable
                          ? 'Out of Service'
                          : isBooked
                            ? 'Booked'
                            : 'Available'}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Booking Confirmation Summary */}
          <aside className="rounded-md border border-[#E5E3DC] bg-white p-5 flex flex-col justify-between lg:col-span-4">
            <div>
              <h3 className="text-base font-semibold text-[#172B3A]">Reservation Summary</h3>
              {selectedSeat ? (
                <dl className="mt-4 space-y-3 border-t border-[#E5E3DC] pt-4 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#828782]">Seat Code</dt>
                    <dd className="font-mono font-bold text-[#172B3A]">{selectedSeat.seatCode}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#828782]">Location</dt>
                    <dd className="font-medium text-[#262B2D]">
                      {selectedSeat.zone} ({selectedSeat.floor})
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#828782]">Date</dt>
                    <dd className="font-mono text-[#262B2D]">{formatDate(bookingDate)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#828782]">Time Slot (IST)</dt>
                    <dd className="font-mono text-[#262B2D]">{activeSlot.label}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#828782]">Environment</dt>
                    <dd className="text-[#262B2D]">
                      {selectedSeat.isQuietZone ? 'Silent Study' : 'Collaborative'} ·{' '}
                      {selectedSeat.hasPowerOutlet ? 'Power' : 'No Power'}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-4 text-xs leading-relaxed text-[#828782]">
                  Select any green available desk from the floor map to inspect amenities and
                  confirm your reservation.
                </p>
              )}
            </div>

            <button
              type="button"
              disabled={!selectedSeat || booking}
              onClick={handleConfirmBooking}
              className="mt-6 w-full rounded-md bg-[#172B3A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E384B] disabled:opacity-50"
            >
              {booking ? 'Confirming Reservation...' : 'Confirm Seat Reservation'}
            </button>
          </aside>
        </div>
      )}

      {/* My Seat Bookings Table */}
      <section className="overflow-hidden rounded-md border border-[#E5E3DC] bg-white">
        <div className="border-b border-[#E5E3DC] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#172B3A]">My Study Space Bookings</h3>
        </div>
        {myBookings.length === 0 ? (
          <p className="px-5 py-8 text-center text-xs text-[#828782]">
            You have no study seat bookings yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E3DC] bg-[#F5F4EF]/70 text-[#5C615D]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Ref ID</th>
                  <th className="px-4 py-3 font-semibold">Seat &amp; Zone</th>
                  <th className="px-4 py-3 font-semibold">Date &amp; Slot (IST)</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E3DC]">
                {myBookings.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-mono text-[#172B3A]">{b.id}</td>
                    <td className="px-4 py-3 font-medium text-[#262B2D]">
                      <span className="font-mono">{b.seatCode}</span> · {b.zone} ({b.floor})
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#5C615D]">
                      {formatDate(b.bookingDate)} · {formatTime12h(b.startTime)}–
                      {formatTime12h(b.endTime)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {(b.status === 'CONFIRMED' || b.status === 'CHECKED_IN') && (
                        <button
                          type="button"
                          aria-label={`Cancel booking ${b.id} for seat ${b.seatCode}`}
                          onClick={() => setCancelTarget(b)}
                          className="inline-flex items-center gap-1 rounded border border-[#E5E3DC] bg-white px-2.5 py-1 text-xs font-medium text-[#B6534C] hover:bg-[#FBECEB]"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Cancel</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmationDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancelBooking}
        loading={booking}
        title="Cancel Study Seat Booking"
        message={`Release seat ${cancelTarget?.seatCode ?? ''} reserved for ${cancelTarget ? formatDate(cancelTarget.bookingDate) : ''} (${cancelTarget ? `${formatTime12h(cancelTarget.startTime)}–${formatTime12h(cancelTarget.endTime)}` : ''} IST)?`}
        confirmLabel="Cancel Booking"
      />
    </div>
  );
}
