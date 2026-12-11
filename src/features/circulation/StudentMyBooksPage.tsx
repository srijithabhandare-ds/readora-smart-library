import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, RefreshCw } from 'lucide-react';
import type { LibraryPolicy, Loan } from '../../types/domain';
import { studentApi } from '../../services/studentApi';
import { policyApi } from '../../services/policyApi';
import { IS_DEMO_MODE } from '../../services/config';
import { DataTable, type ColumnDef } from '../../components/tables/DataTable';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { ErrorState } from '../../components/feedback/ErrorState';
import { useToast } from '../../components/feedback/ToastProvider';
import { ConfirmationDialog } from '../../components/dialogs/ConfirmationDialog';
import {
  calculateRemainingDays,
  evaluateLoanRenewal,
  formatCurrency,
  formatDate,
  getAppReferenceDateIso,
} from '../../utils/libraryRules';

export function StudentMyBooksPage() {
  const { notify } = useToast();
  const [loans, setLoans] = useState<Loan[]>([]);
  const [policy, setPolicy] = useState<Pick<LibraryPolicy, 'maxRenewals' | 'standardBorrowDays'>>({
    maxRenewals: 2,
    standardBorrowDays: 14,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loanToRenew, setLoanToRenew] = useState<Loan | null>(null);
  const [renewingId, setRenewingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [loanData, policyData] = await Promise.all([
        studentApi.getMyLoans(),
        policyApi.getPublicPolicy().catch(() => null),
      ]);
      setLoans(loanData);
      if (policyData) {
        setPolicy({
          maxRenewals: policyData.maxRenewals,
          standardBorrowDays: policyData.standardBorrowDays,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load borrowed books.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const referenceDateIso = getAppReferenceDateIso(IS_DEMO_MODE);

  const handleConfirmRenew = async () => {
    if (!loanToRenew) return;
    setRenewingId(loanToRenew.id);
    try {
      const updated = await studentApi.renewMyLoan(loanToRenew.id);
      notify({
        title: 'Loan renewed',
        description: `"${updated.bookTitle}" due date extended to ${formatDate(updated.dueDate)}.`,
        variant: 'success',
      });
      setLoanToRenew(null);
      await load();
    } catch (err) {
      notify({
        title: 'Renewal unavailable',
        description: err instanceof Error ? err.message : 'Unable to renew this loan.',
        variant: 'error',
      });
    } finally {
      setRenewingId(null);
    }
  };

  const columns: ColumnDef<Loan>[] = [
    {
      key: 'bookTitle',
      header: 'Book Details',
      render: (l) => (
        <div>
          <Link
            to={`/student/books/${l.bookId}`}
            className="font-semibold text-[#172B3A] hover:underline"
          >
            {l.bookTitle}
          </Link>
          <p className="font-mono text-[11px] text-[#828782]">
            {l.id} · Copy {l.accessionNumber}
          </p>
        </div>
      ),
    },
    {
      key: 'issueDate',
      header: 'Issue Date',
      render: (l) => <span className="text-xs tabular-nums">{formatDate(l.issueDate)}</span>,
    },
    {
      key: 'dueDate',
      header: 'Due Date',
      render: (l) => (
        <span
          className={`text-xs tabular-nums ${
            l.status === 'OVERDUE' ? 'font-semibold text-[#B6534C]' : 'text-[#262B2D]'
          }`}
        >
          {formatDate(l.dueDate)}
        </span>
      ),
    },
    {
      key: 'remaining',
      header: 'Time Remaining',
      align: 'right',
      render: (l) => {
        const days = calculateRemainingDays(l.dueDate, referenceDateIso);
        return (
          <span
            className={`font-mono text-xs tabular-nums ${
              days < 0 ? 'font-semibold text-[#B6534C]' : 'text-[#55796F]'
            }`}
          >
            {days < 0 ? `${Math.abs(days)} days overdue` : `${days} days left`}
          </span>
        );
      },
    },
    {
      key: 'renewals',
      header: 'Renewals',
      align: 'right',
      render: (l) => {
        const el = evaluateLoanRenewal(l, policy, referenceDateIso);
        return (
          <span className="font-mono text-xs tabular-nums text-[#5C615D]">
            {el.renewalsUsed} / {el.maxRenewals}
          </span>
        );
      },
    },
    {
      key: 'accruedFine',
      header: 'Fine Amount',
      align: 'right',
      render: (l) => (
        <span
          className={`font-mono text-xs ${
            l.accruedFine > 0 ? 'font-semibold text-[#B6534C]' : 'text-[#828782]'
          }`}
        >
          {formatCurrency(l.accruedFine)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      align: 'right',
      render: (l) => <StatusBadge status={l.status} />,
    },
    {
      key: 'action',
      header: 'Renewal',
      align: 'right',
      render: (l) => {
        const el = evaluateLoanRenewal(l, policy, referenceDateIso);
        if (!el.canRenew) {
          return (
            <span className="text-[11px] text-[#828782]" title={el.reason}>
              {l.status === 'OVERDUE' ? 'Overdue' : 'Limit reached'}
            </span>
          );
        }
        return (
          <button
            type="button"
            disabled={renewingId === l.id}
            onClick={() => setLoanToRenew(l)}
            className="inline-flex items-center gap-1 rounded-md border border-[#172B3A] bg-white px-2.5 py-1 text-xs font-medium text-[#172B3A] hover:bg-[#172B3A] hover:text-white disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            <span>Renew</span>
          </button>
        );
      },
    },
  ];

  const preview = loanToRenew ? evaluateLoanRenewal(loanToRenew, policy, referenceDateIso) : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172B3A]">My Borrowed Books</h2>
          <p className="mt-0.5 text-sm text-[#828782]">
            Track currently checked-out physical copies, return deadlines, self-renewals, and any
            accrued overdue fines.
          </p>
        </div>
        <Link
          to="/student/catalog"
          className="inline-flex items-center gap-1.5 rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B]"
        >
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          <span>Browse Catalog</span>
        </Link>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <DataTable
          columns={columns}
          data={loans}
          rowKey={(l) => l.id}
          loading={loading}
          emptyTitle="No books currently borrowed"
          emptyDescription="Visit the digital catalog to discover available editions on campus."
        />
      )}

      <ConfirmationDialog
        open={Boolean(loanToRenew)}
        onClose={() => setLoanToRenew(null)}
        onConfirm={handleConfirmRenew}
        title="Confirm Book Loan Renewal"
        message={
          loanToRenew && preview
            ? `Extend "${loanToRenew.bookTitle}" (Copy ${loanToRenew.accessionNumber}) from ${formatDate(loanToRenew.dueDate)} to ${formatDate(preview.nextDueDate)}?`
            : ''
        }
        confirmLabel={`Renew (+${policy.standardBorrowDays} Days)`}
        variant="primary"
        loading={Boolean(renewingId)}
      />
    </div>
  );
}
