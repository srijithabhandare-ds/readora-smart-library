import React, { useCallback, useEffect, useState } from 'react';
import { FileText, Info } from 'lucide-react';
import type { Fine, FinePayment } from '../../types/domain';
import { fineApi } from '../../services/fineApi';
import { paymentApi } from '../../services/paymentApi';
import { DataTable, type ColumnDef } from '../../components/tables/DataTable';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { ErrorState } from '../../components/feedback/ErrorState';
import { PaymentReceiptModal } from '../../components/fines/PaymentReceiptModal';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/libraryRules';

export function StudentFinesPage() {
  const [fines, setFines] = useState<Fine[]>([]);
  const [payments, setPayments] = useState<FinePayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [receiptTarget, setReceiptTarget] = useState<FinePayment | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [fineData, paymentData] = await Promise.all([
        fineApi.listMine(),
        paymentApi.listMine(),
      ]);
      setFines(fineData);
      setPayments(paymentData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load fine history.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pendingTotal = fines
    .filter((f) => f.status === 'PENDING' || f.status === 'PARTIALLY_PAID')
    .reduce((sum, f) => sum + f.pendingAmount, 0);
  const paidTotal = fines.reduce((sum, f) => sum + f.paidAmount, 0);

  const fineColumns: ColumnDef<Fine>[] = [
    {
      key: 'bookTitle',
      header: 'Book Title',
      render: (f) => (
        <div>
          <p className="font-semibold text-[#172B3A]">{f.bookTitle}</p>
          <p className="font-mono text-[11px] text-[#828782]">
            Loan {f.loanId} · Copy {f.accessionNumber}
          </p>
        </div>
      ),
    },
    {
      key: 'overdueDays',
      header: 'Overdue Days',
      align: 'right',
      render: (f) => <span className="font-mono text-xs">{f.overdueDays} d</span>,
    },
    {
      key: 'amount',
      header: 'Fine Breakdown (INR)',
      align: 'right',
      render: (f) => (
        <div className="font-mono text-xs tabular-nums">
          <p className="font-semibold text-[#172B3A]">{formatCurrency(f.amount)}</p>
          {f.paidAmount > 0 && (
            <p className="text-[11px] text-[#55796F]">Paid: {formatCurrency(f.paidAmount)}</p>
          )}
          {f.pendingAmount > 0 && (
            <p className="text-[11px] font-semibold text-[#B6534C]">
              Due: {formatCurrency(f.pendingAmount)}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'issuedDate',
      header: 'Assessed Date',
      render: (f) => <span className="text-xs tabular-nums">{formatDate(f.issuedDate)}</span>,
    },
    {
      key: 'status',
      header: 'Payment Status',
      align: 'right',
      render: (f) => (
        <div>
          <StatusBadge status={f.status} />
          {f.settledDate && (
            <p className="mt-0.5 text-[10px] text-[#828782]">
              Updated {formatDate(f.settledDate)}
            </p>
          )}
        </div>
      ),
    },
  ];

  const receiptColumns: ColumnDef<FinePayment>[] = [
    {
      key: 'receiptNumber',
      header: 'Receipt Number',
      render: (p) => (
        <span className="font-mono text-xs font-semibold text-[#172B3A]">{p.receiptNumber}</span>
      ),
    },
    {
      key: 'bookTitle',
      header: 'Book & Fine',
      render: (p) => (
        <div>
          <p className="text-xs font-medium text-[#262B2D]">{p.bookTitle}</p>
          <p className="font-mono text-[11px] text-[#828782]">Fine {p.fineId}</p>
        </div>
      ),
    },
    {
      key: 'paymentMethod',
      header: 'Mode & Reference',
      render: (p) => (
        <div>
          <p className="text-xs font-medium text-[#172B3A]">{p.paymentMethod.replace(/_/g, ' ')}</p>
          <p className="font-mono text-[11px] text-[#828782]">{p.transactionReference}</p>
        </div>
      ),
    },
    {
      key: 'amountPaid',
      header: 'Paid (INR)',
      align: 'right',
      render: (p) => (
        <span className="font-mono text-xs font-semibold text-[#55796F]">
          {formatCurrency(p.amountPaid)}
        </span>
      ),
    },
    {
      key: 'paymentDate',
      header: 'Recorded (IST)',
      render: (p) => (
        <span className="text-xs tabular-nums text-[#5C615D]">
          {formatDateTime(p.paymentDate)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Receipt',
      align: 'right',
      render: (p) => (
        <button
          type="button"
          onClick={() => setReceiptTarget(p)}
          className="inline-flex items-center gap-1 rounded border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#172B3A] hover:bg-[#F5F4EF] whitespace-nowrap"
        >
          <FileText className="h-3.5 w-3.5" />
          <span>View / Print</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#172B3A]">My Library Fines &amp; Receipts</h2>
        <p className="mt-0.5 text-sm text-[#828782]">
          Review pending overdue charges in Indian Rupees (INR) and download institutional payment
          receipts recorded at the Central Library Circulation Desk.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 max-w-xl">
        <div className="rounded-md border border-[#E5E3DC] bg-white p-4">
          <p className="text-xs text-[#828782]">Pending Balance (INR)</p>
          <p
            className={`mt-1 text-2xl font-bold font-mono tabular-nums ${
              pendingTotal > 0 ? 'text-[#B6534C]' : 'text-[#55796F]'
            }`}
          >
            {formatCurrency(pendingTotal)}
          </p>
        </div>
        <div className="rounded-md border border-[#E5E3DC] bg-white p-4">
          <p className="text-xs text-[#828782]">Total Paid History (INR)</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#172B3A]">
            {formatCurrency(paidTotal)}
          </p>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-md border border-[#E5E3DC] bg-[#F5F4EF]/80 px-4 py-3 text-xs text-[#5C615D]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#55796F]" />
        <p>
          Pending fines can be settled at the library desk via Cash, UPI, NEFT, or IMPS. Staff
          record your transaction reference and issue a printable institutional receipt. No GST is
          applied to library fines, and READORA never asks for your UPI PIN or OTP.
        </p>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <div className="space-y-6">
          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-[#172B3A]">Assessed Fines</h3>
            <DataTable
              columns={fineColumns}
              data={fines}
              rowKey={(f) => f.id}
              loading={loading}
              emptyTitle="No fine records"
              emptyDescription="Your library account has no pending or historical overdue fines."
            />
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-[#172B3A]">
              Payment History &amp; Institutional Receipts ({payments.length})
            </h3>
            <DataTable
              columns={receiptColumns}
              data={payments}
              rowKey={(p) => p.id}
              loading={loading}
              emptyTitle="No receipts recorded yet"
              emptyDescription="Completed or partial fine payments recorded by library staff will appear here."
            />
          </section>
        </div>
      )}

      <PaymentReceiptModal payment={receiptTarget} onClose={() => setReceiptTarget(null)} />
    </div>
  );
}
