import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, FileText, Info, ShieldOff } from 'lucide-react';
import type { Fine, FinePayment, LibraryPolicy, PaymentMethod, Student } from '../../types/domain';
import { fineApi } from '../../services/fineApi';
import { paymentApi } from '../../services/paymentApi';
import { studentApi } from '../../services/studentApi';
import { policyApi } from '../../services/policyApi';
import { DataTable, type ColumnDef } from '../../components/tables/DataTable';
import { SearchBar } from '../../components/forms/SearchBar';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { ErrorState } from '../../components/feedback/ErrorState';
import { Modal } from '../../components/dialogs/Modal';
import { FormField, INPUT_CLASS } from '../../components/forms/FormField';
import { PaymentReceiptModal } from '../../components/fines/PaymentReceiptModal';
import { useToast } from '../../components/feedback/ToastProvider';
import { PAYMENT_METHOD_OPTIONS } from '../../utils/indiaConstants';
import { formatCurrency, formatDate, formatDateTime, formatIndianNumber } from '../../utils/libraryRules';

export function AdminFinesPage() {
  const { notify } = useToast();
  const [activeTab, setActiveTab] = useState<'fines' | 'receipts'>('fines');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [fines, setFines] = useState<Fine[]>([]);
  const [payments, setPayments] = useState<FinePayment[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [policy, setPolicy] = useState<LibraryPolicy | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Manual Payment Modal state
  const [payTarget, setPayTarget] = useState<Fine | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('UPI');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');

  // Waiver Modal state
  const [waiveTarget, setWaiveTarget] = useState<Fine | null>(null);
  const [waiveReason, setWaiveReason] = useState('');
  const [processing, setProcessing] = useState(false);

  // Printable Receipt state
  const [receiptTarget, setReceiptTarget] = useState<FinePayment | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [fList, pList, sRes, pol] = await Promise.all([
        fineApi.listAdmin({ search, status }),
        paymentApi.listAdmin({ search }),
        studentApi.list({ page: 0, size: 100 }),
        policyApi.getPolicy(),
      ]);
      setFines(fList);
      setPayments(pList);
      setStudents(sRes.content);
      setPolicy(pol);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load fine ledger.');
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => {
    load();
  }, [load]);

  const totals = useMemo(() => {
    const pending = fines
      .filter((f) => f.status === 'PENDING' || f.status === 'PARTIALLY_PAID')
      .reduce((a, f) => a + f.pendingAmount, 0);
    const collected = fines.reduce((a, f) => a + f.paidAmount, 0);
    const waived = fines
      .filter((f) => f.status === 'WAIVED')
      .reduce((a, f) => a + Math.max(0, f.amount - f.paidAmount), 0);
    const highRisk = students.filter((s) => s.overdueRisk === 'HIGH').length;
    return { pending, collected, waived, highRisk };
  }, [fines, students]);

  const openManualPayment = (fine: Fine) => {
    setPayTarget(fine);
    setPayAmount(fine.pendingAmount.toFixed(2));
    setPayMethod('UPI');
    setPayRef('');
    setPayNotes('');
  };

  const handleRecordManualPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const numericAmount = Number(payAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      notify({
        title: 'Invalid amount',
        description: 'Enter a valid payment amount in INR greater than ₹0.00.',
        variant: 'error',
      });
      return;
    }
    if (numericAmount > payTarget.pendingAmount + 0.001) {
      notify({
        title: 'Amount exceeds pending fine',
        description: `Maximum collectible balance is ${formatCurrency(payTarget.pendingAmount)}.`,
        variant: 'error',
      });
      return;
    }
    if (payRef.trim().length < 3) {
      notify({
        title: 'Reference required',
        description: 'Enter a valid UTR, UPI transaction reference, or counter receipt reference.',
        variant: 'error',
      });
      return;
    }

    setProcessing(true);
    try {
      const result = await paymentApi.recordManual({
        fineId: payTarget.id,
        amountPaid: numericAmount,
        paymentMethod: payMethod,
        transactionReference: payRef.trim(),
        notes: payNotes.trim() || undefined,
      });
      notify({
        title: 'Manual INR payment recorded',
        description: `Receipt ${result.payment.receiptNumber} issued for ${formatCurrency(result.payment.amountPaid)} (${payTarget.studentName}).`,
        variant: 'success',
      });
      setPayTarget(null);
      setReceiptTarget(result.payment);
      load();
    } catch (err) {
      notify({
        title: 'Payment recording failed',
        description: err instanceof Error ? err.message : 'Could not record manual payment.',
        variant: 'error',
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleWaive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!waiveTarget || waiveReason.trim().length < 5) return;
    setProcessing(true);
    try {
      await fineApi.waive(waiveTarget.id, waiveReason);
      notify({
        title: 'Fine waived',
        description: `Waived pending balance of ${formatCurrency(waiveTarget.pendingAmount)} for ${waiveTarget.studentName}.`,
        variant: 'info',
      });
      setWaiveTarget(null);
      setWaiveReason('');
      load();
    } catch (err) {
      notify({
        title: 'Waiver failed',
        description: err instanceof Error ? err.message : 'Unable to waive fine.',
        variant: 'error',
      });
    } finally {
      setProcessing(false);
    }
  };

  const fineColumns: ColumnDef<Fine>[] = [
    {
      key: 'id',
      header: 'Fine / Loan',
      render: (f) => (
        <div>
          <p className="font-mono text-xs font-semibold text-[#172B3A]">{f.id}</p>
          <p className="font-mono text-[11px] text-[#828782]">{f.loanId}</p>
        </div>
      ),
    },
    {
      key: 'studentName',
      header: 'Student',
      render: (f) => (
        <div>
          <p className="text-xs font-medium text-[#262B2D]">{f.studentName}</p>
          <p className="font-mono text-[11px] text-[#828782]">{f.studentId}</p>
        </div>
      ),
    },
    {
      key: 'bookTitle',
      header: 'Book Title',
      render: (f) => (
        <div>
          <p className="text-xs font-medium text-[#262B2D]">{f.bookTitle}</p>
          <p className="font-mono text-[11px] text-[#828782]">{f.accessionNumber}</p>
        </div>
      ),
    },
    {
      key: 'overdueDays',
      header: 'Overdue',
      align: 'right',
      render: (f) => <span className="font-mono text-xs">{f.overdueDays} d</span>,
    },
    {
      key: 'amount',
      header: 'Assessed / Paid / Pending',
      align: 'right',
      render: (f) => (
        <div className="font-mono text-xs tabular-nums">
          <p className="font-semibold text-[#172B3A]">{formatCurrency(f.amount)}</p>
          <p className="text-[11px] text-[#55796F]">Paid: {formatCurrency(f.paidAmount)}</p>
          {f.pendingAmount > 0 && (
            <p className="text-[11px] font-semibold text-[#B6534C]">
              Due: {formatCurrency(f.pendingAmount)}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (f) => (
        <div>
          <StatusBadge status={f.status} />
          {f.settledDate && (
            <p className="mt-0.5 text-[10px] text-[#828782]">{formatDate(f.settledDate)}</p>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (f) => {
        const latestPayment = f.payments && f.payments.length > 0 ? f.payments[0] : null;
        return (
          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
            {(f.status === 'PENDING' || f.status === 'PARTIALLY_PAID') && (
              <>
                <button
                  type="button"
                  onClick={() => openManualPayment(f)}
                  className="inline-flex items-center gap-1 rounded bg-[#55796F] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#46665D] whitespace-nowrap"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Record Payment</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWaiveTarget(f);
                    setWaiveReason('');
                  }}
                  className="inline-flex items-center gap-1 rounded border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#5C615D] hover:bg-[#F5F4EF] whitespace-nowrap"
                >
                  <ShieldOff className="h-3.5 w-3.5" />
                  <span>Waive</span>
                </button>
              </>
            )}
            {latestPayment && (
              <button
                type="button"
                onClick={() => setReceiptTarget(latestPayment)}
                className="inline-flex items-center gap-1 rounded border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#172B3A] hover:bg-[#F5F4EF] whitespace-nowrap"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Receipt</span>
              </button>
            )}
            {f.status === 'WAIVED' && !latestPayment && (
              <span className="text-xs text-[#828782]">{f.settledBy || 'Waived'}</span>
            )}
          </div>
        );
      },
    },
  ];

  const paymentColumns: ColumnDef<FinePayment>[] = [
    {
      key: 'receiptNumber',
      header: 'Receipt No.',
      render: (p) => (
        <div>
          <p className="font-mono text-xs font-semibold text-[#172B3A]">{p.receiptNumber}</p>
          <p className="font-mono text-[11px] text-[#828782]">Fine {p.fineId}</p>
        </div>
      ),
    },
    {
      key: 'studentName',
      header: 'Student',
      render: (p) => (
        <div>
          <p className="text-xs font-medium text-[#262B2D]">{p.studentName}</p>
          <p className="font-mono text-[11px] text-[#828782]">{p.studentId}</p>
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
        <div className="font-mono text-xs tabular-nums">
          <p className="font-semibold text-[#55796F]">{formatCurrency(p.amountPaid)}</p>
          <p className="text-[11px] text-[#828782]">
            Bal: {formatCurrency(p.pendingAmountAfter)}
          </p>
        </div>
      ),
    },
    {
      key: 'paymentDate',
      header: 'Date (IST)',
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
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172B3A]">Due-Date &amp; INR Fine Management</h2>
          <p className="mt-0.5 text-sm text-[#828782]">
            Configured institutional rate: Eligible Overdue Days ×{' '}
            {formatCurrency(policy?.finePerOverdueDay ?? 5)}/day (after{' '}
            {policy?.gracePeriodDays ?? 0}-day grace period · INR only, no GST applied).
          </p>
        </div>
        <div className="inline-flex rounded-md border border-[#E5E3DC] bg-white p-1">
          <button
            type="button"
            onClick={() => setActiveTab('fines')}
            className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'fines'
                ? 'bg-[#172B3A] text-white'
                : 'text-[#5C615D] hover:bg-[#F5F4EF]'
            }`}
          >
            Fine Ledger ({formatIndianNumber(fines.length)})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('receipts')}
            className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'receipts'
                ? 'bg-[#172B3A] text-white'
                : 'text-[#5C615D] hover:bg-[#F5F4EF]'
            }`}
          >
            Payment Receipts ({formatIndianNumber(payments.length)})
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-md border border-[#E5E3DC] bg-white p-4">
          <p className="text-xs text-[#828782]">Pending Fine Balance</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#B6534C]">
            {formatCurrency(totals.pending)}
          </p>
        </div>
        <div className="rounded-md border border-[#E5E3DC] bg-white p-4">
          <p className="text-xs text-[#828782]">Collected Payments (INR)</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#55796F]">
            {formatCurrency(totals.collected)}
          </p>
        </div>
        <div className="rounded-md border border-[#E5E3DC] bg-white p-4">
          <p className="text-xs text-[#828782]">Authorized Waivers</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#5C615D]">
            {formatCurrency(totals.waived)}
          </p>
        </div>
        <div className="rounded-md border border-[#E5E3DC] bg-white p-4">
          <p className="text-xs text-[#828782]">High Overdue-Risk Students</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#C18A53]">
            {formatIndianNumber(totals.highRisk)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-md border border-[#E5E3DC] bg-white p-4">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder={
            activeTab === 'fines'
              ? 'Search fines by student, loan ID, or book...'
              : 'Search receipts by receipt number, UTR/ref, or student...'
          }
          ariaLabel="Search fines and payments"
          className="w-full sm:w-80"
        />
        {activeTab === 'fines' && (
          <select
            aria-label="Filter fine status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-md border border-[#E5E3DC] bg-white px-3 py-2 text-sm text-[#262B2D]"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="PARTIALLY_PAID">Partially Paid</option>
            <option value="PAID">Paid</option>
            <option value="WAIVED">Waived</option>
          </select>
        )}
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : activeTab === 'fines' ? (
        <DataTable
          columns={fineColumns}
          data={fines}
          rowKey={(f) => f.id}
          loading={loading}
          emptyTitle="No fine records found"
          emptyDescription="No overdue fine entries match your active filters."
        />
      ) : (
        <DataTable
          columns={paymentColumns}
          data={payments}
          rowKey={(p) => p.id}
          loading={loading}
          emptyTitle="No payment receipts found"
          emptyDescription="Manually recorded UPI, Cash, NEFT, or IMPS fine payments will appear here."
        />
      )}

      {/* Manual INR Fine Payment Modal */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={`Record Manual Fine Payment — ${payTarget?.id ?? ''}`}
        description={
          payTarget
            ? `${payTarget.studentName} (${payTarget.studentId}) · ${payTarget.bookTitle}`
            : undefined
        }
      >
        {payTarget && (
          <form onSubmit={handleRecordManualPayment} className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-md border border-[#E5E3DC] bg-[#F5F4EF]/80 p-3 text-xs text-[#5C615D]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#172B3A]" />
              <p>
                <strong>Counter Manual Recording:</strong> Record verified UPI, Cash, NEFT, IMPS, or
                Bank Transfer receipts after confirming payment at the desk. READORA never processes
                live UPI transactions and never requests UPI PIN, OTP, or banking credentials.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 rounded-md border border-[#E5E3DC] bg-white p-3 text-xs">
              <div>
                <p className="text-[#828782]">Original Fine</p>
                <p className="mt-0.5 font-mono font-semibold text-[#172B3A]">
                  {formatCurrency(payTarget.amount)}
                </p>
              </div>
              <div>
                <p className="text-[#828782]">Paid So Far</p>
                <p className="mt-0.5 font-mono font-semibold text-[#55796F]">
                  {formatCurrency(payTarget.paidAmount)}
                </p>
              </div>
              <div>
                <p className="text-[#828782]">Pending Balance</p>
                <p className="mt-0.5 font-mono font-bold text-[#B6534C]">
                  {formatCurrency(payTarget.pendingAmount)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                id="pay-amount"
                label="Amount Received (INR ₹)"
                hint="Supports partial or full settlement"
                required
              >
                <input
                  id="pay-amount"
                  type="number"
                  step="0.01"
                  min={1}
                  max={payTarget.pendingAmount}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className={`${INPUT_CLASS} font-mono`}
                  required
                />
              </FormField>

              <FormField id="pay-method" label="Payment Mode" required>
                <select
                  id="pay-method"
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  className={INPUT_CLASS}
                >
                  {PAYMENT_METHOD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            <FormField
              id="pay-ref"
              label="Transaction / Counter Reference"
              hint="e.g., UPI/434398210445, NEFT-SBIN261209, or CASH-COUNTER-108"
              required
            >
              <input
                id="pay-ref"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="UPI/434398210445 or CASH-COUNTER-108"
                className={`${INPUT_CLASS} font-mono`}
                required
                minLength={3}
              />
            </FormField>

            <FormField id="pay-notes" label="Counter Remarks (Optional)">
              <input
                id="pay-notes"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                placeholder="e.g., Verified UPI receipt screenshot at Central Circulation Desk"
                className={INPUT_CLASS}
              />
            </FormField>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayAmount(payTarget.pendingAmount.toFixed(2))}
                className="text-xs font-semibold text-[#55796F] hover:underline"
              >
                Fill Full Pending ({formatCurrency(payTarget.pendingAmount)})
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPayTarget(null)}
                  className="rounded-md border border-[#E5E3DC] px-4 py-2 text-sm font-medium text-[#262B2D]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={processing}
                  className="rounded-md bg-[#55796F] px-4 py-2 text-sm font-medium text-white hover:bg-[#46665D] disabled:opacity-50"
                >
                  {processing ? 'Recording...' : 'Record Payment & Issue Receipt'}
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* Waiver Modal */}
      <Modal
        open={Boolean(waiveTarget)}
        onClose={() => setWaiveTarget(null)}
        title={`Authorize Fine Waiver — ${waiveTarget?.id ?? ''}`}
        description="Administrator authorization reason is logged in the institutional fine ledger."
      >
        <form onSubmit={handleWaive} className="space-y-4">
          <FormField id="waive-reason" label="Authorization Reason" required>
            <textarea
              id="waive-reason"
              rows={3}
              value={waiveReason}
              onChange={(e) => setWaiveReason(e.target.value)}
              placeholder="e.g., Documented medical leave or faculty-approved project extension"
              className={INPUT_CLASS}
              required
              minLength={5}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setWaiveTarget(null)}
              className="rounded-md border border-[#E5E3DC] px-4 py-2 text-sm font-medium text-[#262B2D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={processing || waiveReason.trim().length < 5}
              className="rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B] disabled:opacity-50"
            >
              {processing ? 'Waiving...' : 'Approve Waiver'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Printable Institutional Receipt Modal */}
      <PaymentReceiptModal
        payment={receiptTarget}
        policy={policy}
        onClose={() => setReceiptTarget(null)}
      />
    </div>
  );
}
