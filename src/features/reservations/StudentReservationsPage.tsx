import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { XCircle } from 'lucide-react';
import type { Reservation } from '../../types/domain';
import { reservationApi } from '../../services/reservationApi';
import { DataTable, type ColumnDef } from '../../components/tables/DataTable';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { ErrorState } from '../../components/feedback/ErrorState';
import { ConfirmationDialog } from '../../components/dialogs/ConfirmationDialog';
import { useToast } from '../../components/feedback/ToastProvider';
import { formatDateTime } from '../../utils/libraryRules';

export function StudentReservationsPage() {
  const { notify } = useToast();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Reservation | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await reservationApi.listMine();
      setReservations(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your reservations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await reservationApi.cancel(cancelTarget.id);
      notify({
        title: 'Reservation cancelled',
        description: `Removed from the waiting queue for "${cancelTarget.bookTitle}".`,
        variant: 'info',
      });
      setCancelTarget(null);
      load();
    } catch (err) {
      notify({
        title: 'Cancellation failed',
        description: err instanceof Error ? err.message : 'Unable to cancel reservation.',
        variant: 'error',
      });
    } finally {
      setCancelling(false);
    }
  };

  const columns: ColumnDef<Reservation>[] = [
    {
      key: 'bookTitle',
      header: 'Book Title',
      render: (r) => (
        <div>
          <Link
            to={`/student/books/${r.bookId}`}
            className="font-semibold text-[#172B3A] hover:underline"
          >
            {r.bookTitle}
          </Link>
          <p className="text-xs text-[#828782]">{r.bookAuthor}</p>
        </div>
      ),
    },
    {
      key: 'queuePosition',
      header: 'Queue Position',
      align: 'center',
      render: (r) =>
        r.queuePosition ? (
          <span className="font-mono text-xs font-bold text-[#172B3A]">#{r.queuePosition}</span>
        ) : (
          <span className="text-xs text-[#828782]">—</span>
        ),
    },
    {
      key: 'reservedAt',
      header: 'Reservation Date',
      render: (r) => (
        <span className="text-xs tabular-nums text-[#5C615D]">
          {formatDateTime(r.reservedAt)}
        </span>
      ),
    },
    {
      key: 'pickup',
      header: 'Pickup Deadline',
      render: (r) =>
        r.status === 'READY_FOR_PICKUP' && r.pickupExpiryDate ? (
          <div className="text-xs">
            <p className="font-semibold text-[#55796F]">
              Hold Copy {r.allocatedAccessionNumber}
            </p>
            <p className="tabular-nums text-[#262B2D]">
              Pick up by {formatDateTime(r.pickupExpiryDate)}
            </p>
          </div>
        ) : (
          <span className="text-xs text-[#828782]">Not yet allocated</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (r) =>
        r.status === 'WAITING' || r.status === 'READY_FOR_PICKUP' ? (
          <button
            type="button"
            onClick={() => setCancelTarget(r)}
            className="inline-flex items-center gap-1 rounded border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#B6534C] hover:bg-[#FBECEB] whitespace-nowrap"
          >
            <XCircle className="h-3.5 w-3.5" />
            <span>Cancel</span>
          </button>
        ) : (
          <span className="text-xs text-[#828782]">Closed</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#172B3A]">My Reservations &amp; Waiting Queue</h2>
        <p className="mt-0.5 text-sm text-[#828782]">
          Monitor your FIFO queue position and pickup deadlines when reserved titles become
          available.
        </p>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <DataTable
          columns={columns}
          data={reservations}
          rowKey={(r) => r.id}
          loading={loading}
          emptyTitle="No reservations yet"
          emptyDescription="When a book has zero available copies in the catalog, you can join its waiting queue."
          emptyAction={
            <Link
              to="/student/catalog"
              className="rounded-md bg-[#172B3A] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E384B]"
            >
              Browse Catalog
            </Link>
          }
        />
      )}

      <ConfirmationDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancel}
        loading={cancelling}
        title="Cancel Book Reservation"
        message={`Are you sure you want to leave the reservation queue for "${cancelTarget?.bookTitle ?? ''}"?`}
        confirmLabel="Cancel Reservation"
      />
    </div>
  );
}
