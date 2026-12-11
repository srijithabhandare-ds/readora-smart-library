import React from 'react';
import { FileText, Printer, ShieldCheck } from 'lucide-react';
import type { FinePayment, LibraryPolicy } from '../../types/domain';
import { Modal } from '../dialogs/Modal';
import { formatCurrency, formatDateTime } from '../../utils/libraryRules';

interface PaymentReceiptModalProps {
  payment: FinePayment | null;
  policy?: LibraryPolicy | null;
  onClose: () => void;
}

const METHOD_LABELS: Record<FinePayment['paymentMethod'], string> = {
  UPI: 'UPI (Manual Reference)',
  CASH: 'Cash at Library Counter',
  NEFT: 'NEFT Bank Transfer',
  IMPS: 'IMPS Transfer',
  BANK_TRANSFER: 'Direct Bank Transfer',
  OTHER: 'Other Recorded Mode',
};

export function PaymentReceiptModal({ payment, policy, onClose }: PaymentReceiptModalProps) {
  if (!payment) return null;

  const universityName = policy?.universityName || 'Nalanda Institute of Technology & Sciences (Demo)';
  const libraryName = policy?.libraryName || 'Dr. S. R. Ranganathan Central Library';

  return (
    <Modal
      open={Boolean(payment)}
      onClose={onClose}
      title={`Fine Payment Receipt — ${payment.receiptNumber}`}
      description="Official institutional library receipt in Indian Rupees (INR)."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        <div
          id="readora-printable-receipt"
          className="rounded-md border border-[#E5E3DC] bg-white p-5 text-sm text-[#262B2D] print:border-none print:p-0"
        >
          {/* Institutional Header */}
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E3DC] pb-3.5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#55796F]">
                READORA · Institutional Fine Receipt
              </p>
              <h3 className="mt-0.5 text-base font-bold text-[#172B3A]">{universityName}</h3>
              <p className="text-xs text-[#5C615D]">{libraryName}</p>
            </div>
            <div className="text-left sm:text-right">
              <div className="inline-flex items-center gap-1.5 rounded bg-[#E8EFEA] px-2.5 py-1 text-xs font-semibold text-[#172B3A]">
                <FileText className="h-3.5 w-3.5 text-[#55796F]" />
                <span className="font-mono">{payment.receiptNumber}</span>
              </div>
              <p className="mt-1 text-xs tabular-nums text-[#5C615D]">
                Date (IST): {formatDateTime(payment.paymentDate)}
              </p>
            </div>
          </div>

          {/* Student & Fine Details */}
          <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-md bg-[#F5F4EF]/70 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#828782]">
                Student Details
              </p>
              <p className="mt-1 font-semibold text-[#172B3A]">{payment.studentName}</p>
              <p className="font-mono text-xs text-[#5C615D]">{payment.studentId}</p>
              <p className="text-xs text-[#5C615D]">{payment.studentDepartment}</p>
            </div>

            <div className="rounded-md bg-[#F5F4EF]/70 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#828782]">
                Fine &amp; Book Reference
              </p>
              <p className="mt-1 font-semibold text-[#172B3A]">{payment.bookTitle}</p>
              <p className="font-mono text-xs text-[#5C615D]">
                Fine ID: {payment.fineId} · Copy: {payment.accessionNumber}
              </p>
            </div>
          </div>

          {/* Financial Breakdown (INR) */}
          <div className="mt-3.5 overflow-hidden rounded-md border border-[#E5E3DC]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E3DC] bg-[#F5F4EF]/80 text-[#5C615D]">
                <tr>
                  <th className="px-4 py-2 font-semibold">Description</th>
                  <th className="px-4 py-2 text-right font-semibold">Amount (INR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E3DC]">
                <tr>
                  <td className="px-4 py-2 text-[#5C615D]">Original Assessed Library Fine</td>
                  <td className="px-4 py-2 text-right font-mono tabular-nums text-[#262B2D]">
                    {formatCurrency(payment.originalFineAmount)}
                  </td>
                </tr>
                <tr className="bg-[#E8EFEA]/50">
                  <td className="px-4 py-2 font-semibold text-[#172B3A]">
                    Amount Received (This Receipt)
                  </td>
                  <td className="px-4 py-2 text-right font-mono font-bold tabular-nums text-[#55796F]">
                    {formatCurrency(payment.amountPaid)}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2 text-[#5C615D]">Remaining Pending Fine Balance</td>
                  <td
                    className={`px-4 py-2 text-right font-mono font-semibold tabular-nums ${
                      payment.pendingAmountAfter > 0 ? 'text-[#B6534C]' : 'text-[#55796F]'
                    }`}
                  >
                    {formatCurrency(payment.pendingAmountAfter)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Payment Method & Staff Authorization */}
          <dl className="mt-3.5 grid grid-cols-1 gap-2.5 border-t border-[#E5E3DC] pt-3.5 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-[#828782]">Payment Mode</dt>
              <dd className="mt-0.5 font-semibold text-[#172B3A]">
                {METHOD_LABELS[payment.paymentMethod]}
              </dd>
            </div>
            <div>
              <dt className="text-[#828782]">Transaction / Counter Reference</dt>
              <dd className="mt-0.5 font-mono font-semibold text-[#172B3A]">
                {payment.transactionReference}
              </dd>
            </div>
            <div>
              <dt className="text-[#828782]">Recorded &amp; Authorized By</dt>
              <dd className="mt-0.5 font-medium text-[#262B2D]">
                {payment.recordedBy} ({payment.recordedByTitle})
              </dd>
            </div>
            {payment.notes && (
              <div>
                <dt className="text-[#828782]">Counter Remarks</dt>
                <dd className="mt-0.5 text-[#5C615D]">{payment.notes}</dd>
              </div>
            )}
          </dl>

          {/* Institutional Tax & Manual Recording Disclosure */}
          <div className="mt-3.5 flex items-start gap-2 rounded-md border border-[#E5E3DC] bg-[#F5F4EF]/60 px-3 py-2 text-[11px] text-[#5C615D]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#55796F]" />
            <p>
              Manually verified institutional library fine receipt. No GST is applied to overdue
              library fines. Retain this receipt number for university no-dues clearance.
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[#E5E3DC] bg-white px-4 py-2 text-sm font-medium text-[#262B2D] hover:bg-[#F5F4EF]"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B]"
          >
            <Printer className="h-4 w-4" />
            <span>Print Receipt</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
