import React, { useCallback, useEffect, useState } from 'react';
import { Check, Clock, XCircle } from 'lucide-react';
import type { Reservation } from '../../types/domain';
import { reservationApi } from '../../services/reservationApi';
import { DataTable, type ColumnDef } from '../../components/tables/DataTable';
import { SearchBar } from '../../components/forms/SearchBar';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { ErrorState } from '../../components/feedback/ErrorState';
import { ConfirmationDialog } from '../../components/dialogs/ConfirmationDialog';
import { useToast } from '../../components/feedback/ToastProvider';
import { formatDateTime } from '../../utils/libraryRules';

export function AdminReservationsPage() {
  const { notify } = useToast();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [items, setItems] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    type: 'CANCEL' | 'EXPIRE' | 'FULFILL';
    reservation: Reservation;
  } | null>(null);
  const [processing, setProcessing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await reservationApi.listAdmin({ search, status });
      setItems(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reservation queues.');
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => {
    load();
  }, [load]);

  const handleConfirm = async () => {
    if (!confirmAction) return;
    setProcessing(true);
    const { type, reservation } = confirmAction;
    try {
      if (type === 'FULFILL') {
        const loan = await reservationApi.fulfillPickup(reservation.id);
        notify({
          title: 'Reservation fulfilled',
          description: `Issued copy ${loan.accessionNumber} to ${reservation.studentName} (Loan ${loan.id}).`,
          variant: 'success',
        });
      } else if (type === 'EXPIRE') {
        await reservationApi.markExpired(reservation.id);
        notify({
          title: 'Reservation marked expired',
          description: `Waitlist entry ${reservation.id} expired and skipped in FIFO order.`,
          variant: 'info',
        });
      } else {
        await reservationApi.cancel(reservation.id);
        notify({
          title: 'Reservation cancelled',
          description: `Cancelled waitlist entry for ${reservation.studentName}.`,
          variant: 'info',
        });
      }
      setConfirmAction(null);
      load();
    } catch (err) {
      notify({
        title: 'Action failed',
        description: err instanceof Error ? err.message : 'Could not update reservation.',
        variant: 'error',
      });
    } finally {
      setProcessing(false);
    }
  };

  const columns: ColumnDef<Reservation>[] = [
    {
      key: 'bookTitle',
      header: 'Book Title',
      render: (r) => (
        <div>
          <p className="font-semibold text-[#172B3A]">{r.bookTitle}</p>
          <p className="font-mono text-[11px] text-[#828782]">
            {r.id} · ISBN {r.bookIsbn}
          </p>
        </div>
      ),
    },
    {
      key: 'studentName',
      header: 'Student',
      render: (r) => (
        <div>
          <p className="text-xs font-medium text-[#262B2D]">{r.studentName}</p>
          <p className="font-mono text-[11px] text-[#828782]">{r.studentId}</p>
        </div>
      ),
    },
    {
      key: 'queuePosition',
      header: 'FIFO Queue Pos.',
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
      header: 'Requested / Pickup Window',
      render: (r) => (
        <div className="text-xs tabular-nums">
          <p className="text-[#262B2D]">{formatDateTime(r.reservedAt)}</p>
          {r.pickupExpiryDate && r.status === 'READY_FOR_PICKUP' && (
            <p className="font-medium text-[#55796F]">
              Hold Copy {r.allocatedAccessionNumber} until {formatDateTime(r.pickupExpiryDate)}
            </p>
          )}
        </div>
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
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center justify-end gap-1.5">
          {r.status === 'READY_FOR_PICKUP' && (
            <>
              <button
                type="button"
                onClick={() => setConfirmAction({ type: 'FULFILL', reservation: r })}
                className="inline-flex items-center gap-1 rounded bg-[#55796F] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#46665D] whitespace-nowrap"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Issue Pickup</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction({ type: 'EXPIRE', reservation: r })}
                className="inline-flex items-center gap-1 rounded border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#5C615D] hover:bg-[#F5F4EF] whitespace-nowrap"
              >
                <Clock className="h-3.5 w-3.5" />
                <span>Expire</span>
              </button>
            </>
          )}
          {r.status === 'WAITING' && (
            <button
              type="button"
              onClick={() => setConfirmAction({ type: 'CANCEL', reservation: r })}
              className="inline-flex items-center gap-1 rounded border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#B6534C] hover:bg-[#FBECEB] whitespace-nowrap"
            >
              <XCircle className="h-3.5 w-3.5" />
              <span>Cancel</span>
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#172B3A]">Smart FIFO Reservation Queue</h2>
        <p className="mt-0.5 text-sm text-[#828782]">
          Waitlist positions are calculated in strict First-In, First-Out order. Eligible returned
          copies allocate automatically to position #1.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-md border border-[#E5E3DC] bg-white p-4">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by book title, student name, or ID..."
          ariaLabel="Search reservations"
          className="w-full sm:w-80"
        />
        <select
          aria-label="Filter by reservation status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-md border border-[#E5E3DC] bg-white px-3 py-2 text-sm text-[#262B2D]"
        >
          <option value="ALL">All Statuses</option>
          <option value="WAITING">Waiting in Queue</option>
          <option value="READY_FOR_PICKUP">Ready for Pickup</option>
          <option value="FULFILLED">Fulfilled</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="EXPIRED">Expired</option>
        </select>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <DataTable
          columns={columns}
          data={items}
          rowKey={(r) => r.id}
          loading={loading}
          emptyTitle="No reservations match this filter"
          emptyDescription="When books have zero available copies, students can join their reservation queue."
        />
      )}

      <ConfirmationDialog
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={handleConfirm}
        loading={processing}
        variant={confirmAction?.type === 'FULFILL' ? 'primary' : 'danger'}
        title={
          confirmAction?.type === 'FULFILL'
            ? 'Fulfill Reservation Pickup'
            : confirmAction?.type === 'EXPIRE'
              ? 'Expire Reservation Hold'
              : 'Cancel Reservation'
        }
        message={
          confirmAction?.type === 'FULFILL'
            ? `Issue allocated copy ${confirmAction.reservation.allocatedAccessionNumber} of "${confirmAction.reservation.bookTitle}" to ${confirmAction.reservation.studentName}?`
            : confirmAction?.type === 'EXPIRE'
              ? `Mark hold ${confirmAction.reservation.id} as expired so the queue advances to the next waiting student?`
              : `Cancel reservation ${confirmAction?.reservation.id ?? ''} for ${confirmAction?.reservation.studentName ?? ''}?`
        }
        confirmLabel={
          confirmAction?.type === 'FULFILL'
            ? 'Confirm Issue'
            : confirmAction?.type === 'EXPIRE'
              ? 'Mark Expired'
              : 'Cancel Reservation'
        }
      />
    </div>
  );
}
