import React, { useCallback, useEffect, useState } from 'react';
import type { Loan, SeatBooking } from '../../types/domain';
import { studentApi } from '../../services/studentApi';
import { DataTable, type ColumnDef } from '../../components/tables/DataTable';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { ErrorState } from '../../components/feedback/ErrorState';
import { formatDate } from '../../utils/libraryRules';

export function StudentHistoryPage() {
  const [tab, setTab] = useState<'LOANS' | 'SEATS'>('LOANS');
  const [loans, setLoans] = useState<Loan[]>([]);
  const [seatBookings, setSeatBookings] = useState<SeatBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await studentApi.getMyHistory();
      setLoans(res.loans);
      setSeatBookings(res.seatBookings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load history.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const loanColumns: ColumnDef<Loan>[] = [
    {
      key: 'bookTitle',
      header: 'Book Title',
      render: (l) => (
        <div>
          <p className="font-semibold text-[#172B3A]">{l.bookTitle}</p>
          <p className="font-mono text-[11px] text-[#828782]">
            {l.id} · Copy {l.accessionNumber}
          </p>
        </div>
      ),
    },
    {
      key: 'issueDate',
      header: 'Issued',
      render: (l) => <span className="text-xs tabular-nums">{formatDate(l.issueDate)}</span>,
    },
    {
      key: 'dueDate',
      header: 'Due Date',
      render: (l) => <span className="text-xs tabular-nums">{formatDate(l.dueDate)}</span>,
    },
    {
      key: 'returnDate',
      header: 'Returned',
      render: (l) => <span className="text-xs tabular-nums">{formatDate(l.returnDate)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      align: 'right',
      render: (l) => <StatusBadge status={l.status} />,
    },
  ];

  const seatColumns: ColumnDef<SeatBooking>[] = [
    {
      key: 'id',
      header: 'Booking Ref',
      render: (b) => <span className="font-mono text-xs font-semibold text-[#172B3A]">{b.id}</span>,
    },
    {
      key: 'seatCode',
      header: 'Seat & Reading Zone',
      render: (b) => (
        <span className="text-xs text-[#262B2D]">
          <strong className="font-mono">{b.seatCode}</strong> · {b.zone} ({b.floor})
        </span>
      ),
    },
    {
      key: 'bookingDate',
      header: 'Date & Time Slot',
      render: (b) => (
        <span className="font-mono text-xs tabular-nums text-[#5C615D]">
          {b.bookingDate} · {b.startTime}–{b.endTime}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      align: 'right',
      render: (b) => <StatusBadge status={b.status} />,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172B3A]">Library Activity History</h2>
          <p className="mt-0.5 text-sm text-[#828782]">
            Complete archive of your past book loans and reading hall seat reservations.
          </p>
        </div>
        <div
          role="tablist"
          aria-label="History type"
          className="inline-flex rounded-md border border-[#E5E3DC] bg-white p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'LOANS'}
            onClick={() => setTab('LOANS')}
            className={`rounded px-3.5 py-1.5 text-xs font-medium whitespace-nowrap ${
              tab === 'LOANS' ? 'bg-[#172B3A] text-white' : 'text-[#5C615D] hover:text-[#172B3A]'
            }`}
          >
            Book Loans ({loans.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'SEATS'}
            onClick={() => setTab('SEATS')}
            className={`rounded px-3.5 py-1.5 text-xs font-medium whitespace-nowrap ${
              tab === 'SEATS' ? 'bg-[#172B3A] text-white' : 'text-[#5C615D] hover:text-[#172B3A]'
            }`}
          >
            Study Seats ({seatBookings.length})
          </button>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : tab === 'LOANS' ? (
        <DataTable
          columns={loanColumns}
          data={loans}
          rowKey={(l) => l.id}
          loading={loading}
          emptyTitle="No borrowing history"
          emptyDescription="Books you borrow and return will be logged here."
        />
      ) : (
        <DataTable
          columns={seatColumns}
          data={seatBookings}
          rowKey={(b) => b.id}
          loading={loading}
          emptyTitle="No study space bookings"
          emptyDescription="Your past and active study desk bookings will appear here."
        />
      )}
    </div>
  );
}
