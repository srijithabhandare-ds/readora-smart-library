import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Plus, Power, Trash2 } from 'lucide-react';
import type { SeatBooking, SeatOccupancyStatus, StudySeat } from '../../types/domain';
import { seatApi } from '../../services/seatApi';
import { SEAT_TIME_SLOTS } from '../../utils/indiaConstants';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { LoadingSkeleton } from '../../components/feedback/LoadingSkeleton';
import { ErrorState } from '../../components/feedback/ErrorState';
import { Modal } from '../../components/dialogs/Modal';
import { ConfirmationDialog } from '../../components/dialogs/ConfirmationDialog';
import { FormField, INPUT_CLASS } from '../../components/forms/FormField';
import { useToast } from '../../components/feedback/ToastProvider';
import { formatDate, formatTime12h } from '../../utils/libraryRules';

export function AdminStudySpacesPage() {
  const { notify } = useToast();
  const [seats, setSeats] = useState<StudySeat[]>([]);
  const [bookings, setBookings] = useState<SeatBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [newSeat, setNewSeat] = useState({
    seatCode: '',
    zone: 'North Reading Hall',
    floor: 'Level 1',
    hasPowerOutlet: true,
    isQuietZone: true,
  });
  const [saving, setSaving] = useState(false);
  const [cancelBookingTarget, setCancelBookingTarget] = useState<SeatBooking | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, b] = await Promise.all([seatApi.listAdminSeats(), seatApi.listAllBookings()]);
      setSeats(s);
      setBookings(b);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load study spaces.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAddSeat = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const created = await seatApi.createSeat(newSeat);
      notify({
        title: 'Study seat configured',
        description: `Seat ${created.seatCode} added to ${created.zone}.`,
        variant: 'success',
      });
      setAddOpen(false);
      setNewSeat({ ...newSeat, seatCode: '' });
      load();
    } catch (err) {
      notify({
        title: 'Unable to add seat',
        description: err instanceof Error ? err.message : 'Failed to create seat.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSeat = async (seat: StudySeat) => {
    const nextStatus: SeatOccupancyStatus = seat.status === 'UNAVAILABLE' ? 'AVAILABLE' : 'UNAVAILABLE';
    try {
      await seatApi.updateSeat(seat.id, { status: nextStatus });
      notify({
        title: `Seat ${seat.seatCode} updated`,
        description: `Seat marked ${nextStatus}.`,
        variant: 'success',
      });
      load();
    } catch (err) {
      notify({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Could not update seat.',
        variant: 'error',
      });
    }
  };

  const handleCancelBooking = async () => {
    if (!cancelBookingTarget) return;
    setSaving(true);
    try {
      await seatApi.cancelBooking(cancelBookingTarget.id);
      notify({
        title: 'Booking cancelled',
        description: `Seat ${cancelBookingTarget.seatCode} booking removed.`,
        variant: 'info',
      });
      setCancelBookingTarget(null);
      load();
    } catch (err) {
      notify({
        title: 'Cancel failed',
        description: err instanceof Error ? err.message : 'Unable to cancel booking.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSkeleton variant="dashboard" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const availableCount = seats.filter((s) => s.status === 'AVAILABLE').length;
  const activeCount = seats.filter((s) => s.status === 'RESERVED' || s.status === 'OCCUPIED').length;
  const unavailableCount = seats.filter((s) => s.status === 'UNAVAILABLE').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172B3A]">Study Space &amp; Seating Management</h2>
          <p className="mt-0.5 text-sm text-[#828782]">
            Configure reading hall seats, manage IST time slots, and monitor reservations.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/admin/occupancy"
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DC] bg-white px-3.5 py-2 text-sm font-medium text-[#172B3A] hover:bg-[#F5F4EF]"
          >
            <MapPin className="h-4 w-4 text-[#55796F]" />
            <span>Live Occupancy Map</span>
          </Link>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Study Seat</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-md border border-[#E5E3DC] bg-white p-4">
          <p className="text-xs text-[#828782]">Total Configured Seats</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#172B3A]">{seats.length}</p>
        </div>
        <div className="rounded-md border border-[#E5E3DC] bg-white p-4">
          <p className="text-xs text-[#828782]">Currently Available</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#55796F]">{availableCount}</p>
        </div>
        <div className="rounded-md border border-[#E5E3DC] bg-white p-4">
          <p className="text-xs text-[#828782]">Booked / Occupied</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#C18A53]">{activeCount}</p>
        </div>
        <div className="rounded-md border border-[#E5E3DC] bg-white p-4">
          <p className="text-xs text-[#828782]">Deactivated / Maintenance</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#828782]">{unavailableCount}</p>
        </div>
      </div>

      {/* Configured Seats Grid */}
      <section className="rounded-md border border-[#E5E3DC] bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E3DC] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#172B3A]">Reading Zones &amp; Configured Seats</h3>
          <p className="text-xs text-[#828782]">
            Daily slots: {SEAT_TIME_SLOTS.map((s) => s.label).join(' · ')}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E3DC] bg-[#F5F4EF]/80 text-[#5C615D]">
              <tr>
                <th className="px-4 py-3 font-semibold">Seat Code</th>
                <th className="px-4 py-3 font-semibold">Zone &amp; Floor</th>
                <th className="px-4 py-3 font-semibold">Amenities</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E3DC]">
              {seats.map((seat) => (
                <tr key={seat.id} className="hover:bg-[#F5F4EF]/40">
                  <td className="px-4 py-3 font-mono font-semibold text-[#172B3A]">
                    {seat.seatCode}
                  </td>
                  <td className="px-4 py-3 text-[#262B2D]">
                    {seat.zone} · <span className="text-[#828782]">{seat.floor}</span>
                  </td>
                  <td className="px-4 py-3 text-[#5C615D]">
                    {seat.isQuietZone ? 'Quiet Zone' : 'Collaborative'} ·{' '}
                    {seat.hasPowerOutlet ? 'Power Outlet' : 'No Power'}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={seat.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleToggleSeat(seat)}
                      className="inline-flex items-center gap-1 rounded border border-[#E5E3DC] bg-white px-2.5 py-1 text-xs font-medium text-[#172B3A] hover:bg-[#F5F4EF]"
                    >
                      <Power className="h-3.5 w-3.5" />
                      <span>{seat.status === 'UNAVAILABLE' ? 'Activate' : 'Deactivate'}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Seat Bookings Table */}
      <section className="rounded-md border border-[#E5E3DC] bg-white overflow-hidden">
        <div className="border-b border-[#E5E3DC] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#172B3A]">Active &amp; Recent Seat Bookings</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E3DC] bg-[#F5F4EF]/80 text-[#5C615D]">
              <tr>
                <th className="px-4 py-3 font-semibold">Booking ID</th>
                <th className="px-4 py-3 font-semibold">Seat &amp; Zone</th>
                <th className="px-4 py-3 font-semibold">Student</th>
                <th className="px-4 py-3 font-semibold">Date &amp; Time Slot</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E3DC]">
              {bookings.map((b) => (
                <tr key={b.id} className="hover:bg-[#F5F4EF]/40">
                  <td className="px-4 py-3 font-mono text-[#172B3A]">{b.id}</td>
                  <td className="px-4 py-3 font-medium text-[#262B2D]">
                    <span className="font-mono">{b.seatCode}</span> · {b.zone}
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-[#262B2D]">{b.studentName}</p>
                    <p className="font-mono text-[11px] text-[#828782]">{b.studentId}</p>
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums text-[#5C615D]">
                    {formatDate(b.bookingDate)} · {formatTime12h(b.startTime)}–{formatTime12h(b.endTime)} IST
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={b.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    {(b.status === 'CONFIRMED' || b.status === 'CHECKED_IN') && (
                      <button
                        type="button"
                        onClick={() => setCancelBookingTarget(b)}
                        aria-label={`Cancel booking ${b.id}`}
                        className="inline-flex items-center gap-1 rounded border border-[#E5E3DC] px-2.5 py-1 text-xs font-medium text-[#B6534C] hover:bg-[#FBECEB]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Cancel</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Study Seat">
        <form onSubmit={handleAddSeat} className="space-y-4">
          <FormField id="seat-code" label="Seat Code" required>
            <input
              id="seat-code"
              placeholder="SC-05"
              value={newSeat.seatCode}
              onChange={(e) => setNewSeat({ ...newSeat, seatCode: e.target.value })}
              className={`${INPUT_CLASS} font-mono`}
              required
            />
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="seat-zone" label="Reading Zone" required>
              <input
                id="seat-zone"
                value={newSeat.zone}
                onChange={(e) => setNewSeat({ ...newSeat, zone: e.target.value })}
                className={INPUT_CLASS}
                required
              />
            </FormField>
            <FormField id="seat-floor" label="Floor" required>
              <input
                id="seat-floor"
                value={newSeat.floor}
                onChange={(e) => setNewSeat({ ...newSeat, floor: e.target.value })}
                className={INPUT_CLASS}
                required
              />
            </FormField>
          </div>
          <div className="flex flex-wrap gap-5 pt-1 text-sm text-[#262B2D]">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={newSeat.hasPowerOutlet}
                onChange={(e) => setNewSeat({ ...newSeat, hasPowerOutlet: e.target.checked })}
                className="h-4 w-4 accent-[#172B3A]"
              />
              <span>Power Outlet Available</span>
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={newSeat.isQuietZone}
                onChange={(e) => setNewSeat({ ...newSeat, isQuietZone: e.target.checked })}
                className="h-4 w-4 accent-[#172B3A]"
              />
              <span>Silent / Quiet Zone</span>
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="rounded-md border border-[#E5E3DC] px-4 py-2 text-sm font-medium text-[#262B2D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B]"
            >
              {saving ? 'Adding...' : 'Save Seat'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(cancelBookingTarget)}
        onClose={() => setCancelBookingTarget(null)}
        onConfirm={handleCancelBooking}
        loading={saving}
        title="Cancel Seat Reservation"
        message={`Cancel reservation ${cancelBookingTarget?.id ?? ''} for ${cancelBookingTarget?.studentName ?? ''} on seat ${cancelBookingTarget?.seatCode ?? ''}?`}
        confirmLabel="Cancel Booking"
      />
    </div>
  );
}
