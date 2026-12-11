import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, LogOut, Plus, RefreshCw, Settings2 } from 'lucide-react';
import type { BuildingFloor, OccupancyOverview, SeatBooking, StudySeat } from '../../types/domain';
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
import { Modal } from '../../components/dialogs/Modal';
import { FormField, INPUT_CLASS } from '../../components/forms/FormField';
import { useToast } from '../../components/feedback/ToastProvider';
import { formatDate, formatDateTime, formatTime12h } from '../../utils/libraryRules';

export function AdminOccupancyPage() {
  const { notify } = useToast();
  const [overview, setOverview] = useState<OccupancyOverview | null>(null);
  const [floors, setFloors] = useState<BuildingFloor[]>([]);
  const [selectedFloorId, setSelectedFloorId] = useState<string>('');
  const [selectedZoneId, setSelectedZoneId] = useState<string>('');
  const [floorSeats, setFloorSeats] = useState<StudySeat[]>([]);
  const [bookings, setBookings] = useState<SeatBooking[]>([]);
  const [activeTab, setActiveTab] = useState<'map' | 'checkin' | 'config'>('map');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);

  // Add Floor modal state
  const [floorModalOpen, setFloorModalOpen] = useState(false);
  const [newFloorName, setNewFloorName] = useState('');
  const [newFloorLevel, setNewFloorLevel] = useState(3);
  const [newFloorDesc, setNewFloorDesc] = useState('');

  // Add Zone modal state
  const [zoneModalOpen, setZoneModalOpen] = useState(false);
  const [newZoneFloorId, setNewZoneFloorId] = useState('');
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneCategory, setNewZoneCategory] = useState<'QUIET_STUDY' | 'SILENT_CARREL' | 'COLLABORATIVE' | 'DIGITAL_RESEARCH'>('QUIET_STUDY');
  const [newZoneQuiet, setNewZoneQuiet] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, fls, bks] = await Promise.all([
        occupancyApi.getOverview(),
        occupancyApi.getFloors(),
        seatApi.listAllBookings(),
      ]);
      setOverview(ov);
      setFloors(fls);
      setBookings(bks);
      const initialFloor = selectedFloorId || ov.floors[0]?.floorId || fls[0]?.id || '';
      setSelectedFloorId(initialFloor);
      if (initialFloor) {
        const seats = await occupancyApi.getFloorSeats(initialFloor);
        setFloorSeats(seats);
      }
      if (!newZoneFloorId && fls[0]) {
        setNewZoneFloorId(fls[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load live occupancy map.');
    } finally {
      setLoading(false);
    }
  }, [selectedFloorId, newZoneFloorId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleFloorChange = async (floorId: string) => {
    setSelectedFloorId(floorId);
    setSelectedZoneId('');
    try {
      const seats = await occupancyApi.getFloorSeats(floorId);
      setFloorSeats(seats);
    } catch {
      // handled on refresh
    }
  };

  const handleCheckIn = async (bookingId: string) => {
    setBusyBookingId(bookingId);
    try {
      await occupancyApi.checkIn(bookingId);
      notify({
        title: 'Seat check-in verified',
        description: 'Seat status updated from RESERVED to OCCUPIED.',
        variant: 'success',
      });
      await loadAll();
    } catch (err) {
      notify({
        title: 'Check-in failed',
        description: err instanceof Error ? err.message : 'Unable to check in booking.',
        variant: 'error',
      });
    } finally {
      setBusyBookingId(null);
    }
  };

  const handleCheckOut = async (bookingId: string) => {
    setBusyBookingId(bookingId);
    try {
      await occupancyApi.checkOut(bookingId);
      notify({
        title: 'Seat check-out recorded',
        description: 'Seat has been released and marked AVAILABLE.',
        variant: 'info',
      });
      await loadAll();
    } catch (err) {
      notify({
        title: 'Check-out failed',
        description: err instanceof Error ? err.message : 'Unable to check out booking.',
        variant: 'error',
      });
    } finally {
      setBusyBookingId(null);
    }
  };

  const handleToggleSeatUnavailable = async (seat: StudySeat) => {
    try {
      const nextStatus = seat.status === 'UNAVAILABLE' ? 'AVAILABLE' : 'UNAVAILABLE';
      await seatApi.updateSeat(seat.id, { status: nextStatus });
      notify({
        title: `Seat ${seat.seatCode} updated`,
        description: `Status set to ${nextStatus}.`,
        variant: 'success',
      });
      await loadAll();
    } catch (err) {
      notify({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Could not update seat status.',
        variant: 'error',
      });
    }
  };

  const handleCreateFloor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFloorName.trim()) return;
    try {
      await occupancyApi.createFloor({
        floorName: newFloorName,
        levelNumber: newFloorLevel,
        description: newFloorDesc || 'Configured study wing.',
      });
      notify({ title: 'Floor added', description: `${newFloorName} configured.`, variant: 'success' });
      setFloorModalOpen(false);
      setNewFloorName('');
      setNewFloorDesc('');
      await loadAll();
    } catch (err) {
      notify({ title: 'Error', description: err instanceof Error ? err.message : 'Failed.', variant: 'error' });
    }
  };

  const handleCreateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newZoneName.trim() || !newZoneFloorId) return;
    try {
      await occupancyApi.createZone({
        floorId: newZoneFloorId,
        name: newZoneName,
        category: newZoneCategory,
        isQuietZone: newZoneQuiet,
      });
      notify({ title: 'Zone added', description: `${newZoneName} added to floor layout.`, variant: 'success' });
      setZoneModalOpen(false);
      setNewZoneName('');
      await loadAll();
    } catch (err) {
      notify({ title: 'Error', description: err instanceof Error ? err.message : 'Failed.', variant: 'error' });
    }
  };

  if (loading && !overview) return <LoadingSkeleton variant="dashboard" />;
  if (error || !overview) return <ErrorState message={error || 'Occupancy data unavailable.'} onRetry={loadAll} />;

  const floorZones = overview.zones.filter((z) => z.floorId === selectedFloorId);
  const displayedSeats = selectedZoneId
    ? floorSeats.filter((s) => s.zoneId === selectedZoneId)
    : floorSeats;
  const activeDeskBookings = bookings.filter(
    (b) => b.status === 'CONFIRMED' || b.status === 'CHECKED_IN'
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#55796F]">
            {overview.buildingName} · Updated {formatDateTime(overview.asOfTimestamp)}
          </p>
          <h2 className="mt-1 text-xl font-bold text-[#172B3A]">Live Library Occupancy Map</h2>
          <p className="mt-0.5 text-sm text-[#828782]">
            Monitor verified seat occupancy across floors and zones, process desk check-ins/check-outs,
            and configure library layouts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DC] bg-white px-3.5 py-2 text-xs font-medium text-[#262B2D] hover:bg-[#F5F4EF]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setFloorModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DC] bg-white px-3.5 py-2 text-xs font-medium text-[#172B3A] hover:bg-[#F5F4EF]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Floor</span>
          </button>
          <button
            type="button"
            onClick={() => setZoneModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#172B3A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E384B]"
          >
            <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Zone</span>
          </button>
        </div>
      </div>

      <OccupancySummary overview={overview} />
      <OccupancyLegend />

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E5E3DC] pb-3">
        {[
          { id: 'map', label: 'Interactive Floor Map & Peak Hours' },
          { id: 'checkin', label: `Check-In / Check-Out Desk (${activeDeskBookings.length})` },
          { id: 'config', label: `Floors & Zones Config (${floors.length} Floors)` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-[#172B3A] text-white'
                : 'border border-[#E5E3DC] bg-white text-[#5C615D] hover:text-[#172B3A]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'map' && (
        <div className="space-y-6">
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

          <OccupancyFloorMap
            seats={displayedSeats}
            showOccupantName
            onSelectSeat={(seat) => {
              if (seat.status === 'AVAILABLE' || seat.status === 'UNAVAILABLE') {
                handleToggleSeatUnavailable(seat);
              }
            }}
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <PeakHoursChart data={overview.peakHours} />
            </div>

            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-md border border-[#E5E3DC] bg-white p-5">
                <h3 className="text-sm font-semibold text-[#172B3A]">Busiest Zones Right Now</h3>
                <div className="mt-3 space-y-2.5">
                  {overview.busyZones.map((z) => (
                    <div
                      key={z.zoneId}
                      className="flex items-center justify-between rounded border border-[#E5E3DC] px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#172B3A]">{z.zoneName}</p>
                        <p className="text-[#828782]">{z.floorName}</p>
                      </div>
                      <span className="font-semibold text-[#B6534C] tabular-nums">
                        {z.occupancyPercentage}% occupied
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-md border border-[#E5E3DC] bg-white p-5">
                <h3 className="text-sm font-semibold text-[#172B3A]">Quietest Available Zones</h3>
                <div className="mt-3 space-y-2.5">
                  {overview.quietZones.map((z) => (
                    <div
                      key={z.zoneId}
                      className="flex items-center justify-between rounded border border-[#E5E3DC] px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#172B3A]">{z.zoneName}</p>
                        <p className="text-[#828782]">{z.availableSeats} seats available</p>
                      </div>
                      <span className="font-semibold text-[#55796F] tabular-nums">
                        {z.occupancyPercentage}% occupied
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'checkin' && (
        <section className="rounded-md border border-[#E5E3DC] bg-white overflow-hidden">
          <div className="border-b border-[#E5E3DC] px-5 py-4">
            <h3 className="text-sm font-semibold text-[#172B3A]">
              Active Seat Bookings — Desk Check-In &amp; Check-Out
            </h3>
            <p className="mt-0.5 text-xs text-[#828782]">
              Verify student arrival to transition a seat from RESERVED to OCCUPIED, or record
              check-out to immediately free the seat.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E5E3DC] bg-[#FAF9F6] text-xs font-medium text-[#828782]">
                <tr>
                  <th className="px-4 py-3">Booking ID</th>
                  <th className="px-4 py-3">Seat &amp; Zone</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Date &amp; Slot (IST)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E3DC] text-xs">
                {activeDeskBookings.map((b) => (
                  <tr key={b.id} className="hover:bg-[#FAF9F6]">
                    <td className="px-4 py-3 font-mono font-semibold text-[#172B3A]">{b.id}</td>
                    <td className="px-4 py-3">
                      <p className="font-mono font-semibold text-[#172B3A]">{b.seatCode}</p>
                      <p className="text-[#828782]">{b.zone} · {b.floor}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#262B2D]">{b.studentName}</p>
                      <p className="font-mono text-[#828782]">{b.studentId}</p>
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      <p className="text-[#262B2D]">{formatDate(b.bookingDate)}</p>
                      <p className="text-[#828782]">
                        {formatTime12h(b.startTime)} – {formatTime12h(b.endTime)} IST
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {b.status === 'CONFIRMED' ? (
                        <button
                          type="button"
                          disabled={busyBookingId === b.id}
                          onClick={() => handleCheckIn(b.id)}
                          className="inline-flex items-center gap-1 rounded bg-[#55796F] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#46665D] disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Verify Check-In</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busyBookingId === b.id}
                          onClick={() => handleCheckOut(b.id)}
                          className="inline-flex items-center gap-1 rounded border border-[#172B3A] bg-white px-3 py-1.5 text-xs font-medium text-[#172B3A] hover:bg-[#F5F4EF] disabled:opacity-50"
                        >
                          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Check Out</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'config' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {floors.map((fl) => {
            const metric = overview.floors.find((m) => m.floorId === fl.id);
            const flZones = overview.zones.filter((z) => z.floorId === fl.id);
            return (
              <div key={fl.id} className="rounded-md border border-[#E5E3DC] bg-white p-5">
                <p className="font-mono text-xs text-[#55796F]">Level {fl.levelNumber}</p>
                <h3 className="mt-1 text-sm font-semibold text-[#172B3A]">{fl.floorName}</h3>
                <p className="mt-1 text-xs text-[#5C615D]">{fl.description}</p>
                <div className="mt-4 border-t border-[#E5E3DC] pt-3 text-xs text-[#5C615D]">
                  <p>
                    Total Seats: <strong className="text-[#172B3A]">{metric?.totalSeats ?? 0}</strong> ·
                    Zones: <strong className="text-[#172B3A]">{flZones.length}</strong>
                  </p>
                  <ul className="mt-2 space-y-1">
                    {flZones.map((z) => (
                      <li key={z.zoneId} className="flex justify-between">
                        <span>{z.zoneName}</span>
                        <span className="tabular-nums text-[#828782]">{z.totalSeats} seats</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Floor Modal */}
      <Modal
        open={floorModalOpen}
        onClose={() => setFloorModalOpen(false)}
        title="Configure Library Floor"
        description={`Add a floor to ${overview.buildingName}.`}
      >
        <form onSubmit={handleCreateFloor} className="space-y-4">
          <FormField id="fl-name" label="Floor Name" required>
            <input
              id="fl-name"
              value={newFloorName}
              onChange={(e) => setNewFloorName(e.target.value)}
              placeholder="Third Floor — Periodicals & Archives"
              className={INPUT_CLASS}
              required
            />
          </FormField>
          <FormField id="fl-level" label="Floor Level Number" required>
            <input
              id="fl-level"
              type="number"
              value={newFloorLevel}
              onChange={(e) => setNewFloorLevel(Number(e.target.value))}
              className={INPUT_CLASS}
              required
            />
          </FormField>
          <FormField id="fl-desc" label="Description">
            <textarea
              id="fl-desc"
              rows={2}
              value={newFloorDesc}
              onChange={(e) => setNewFloorDesc(e.target.value)}
              placeholder="Quiet reading tables and print journal reference stacks."
              className={INPUT_CLASS}
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFloorModalOpen(false)}
              className="rounded-md border border-[#E5E3DC] px-4 py-2 text-xs font-medium text-[#5C615D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-[#172B3A] px-4 py-2 text-xs font-medium text-white"
            >
              Add Floor
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Zone Modal */}
      <Modal
        open={zoneModalOpen}
        onClose={() => setZoneModalOpen(false)}
        title="Add Study Zone"
        description="Define a named study zone on a configured library floor."
      >
        <form onSubmit={handleCreateZone} className="space-y-4">
          <FormField id="zn-floor" label="Floor" required>
            <select
              id="zn-floor"
              value={newZoneFloorId}
              onChange={(e) => setNewZoneFloorId(e.target.value)}
              className={INPUT_CLASS}
            >
              {floors.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.floorName}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="zn-name" label="Zone Name" required>
            <input
              id="zn-name"
              value={newZoneName}
              onChange={(e) => setNewZoneName(e.target.value)}
              placeholder="South Quiet Wing"
              className={INPUT_CLASS}
              required
            />
          </FormField>
          <FormField id="zn-cat" label="Zone Category" required>
            <select
              id="zn-cat"
              value={newZoneCategory}
              onChange={(e) =>
                setNewZoneCategory(e.target.value as typeof newZoneCategory)
              }
              className={INPUT_CLASS}
            >
              <option value="QUIET_STUDY">Quiet Study</option>
              <option value="SILENT_CARREL">Silent Carrel</option>
              <option value="COLLABORATIVE">Collaborative</option>
              <option value="DIGITAL_RESEARCH">Digital Research</option>
            </select>
          </FormField>
          <label className="inline-flex items-center gap-2 text-xs text-[#262B2D]">
            <input
              type="checkbox"
              checked={newZoneQuiet}
              onChange={(e) => setNewZoneQuiet(e.target.checked)}
              className="h-4 w-4 accent-[#172B3A]"
            />
            <span>Designate as Quiet / Silent Study Zone</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setZoneModalOpen(false)}
              className="rounded-md border border-[#E5E3DC] px-4 py-2 text-xs font-medium text-[#5C615D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-[#172B3A] px-4 py-2 text-xs font-medium text-white"
            >
              Save Zone
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
