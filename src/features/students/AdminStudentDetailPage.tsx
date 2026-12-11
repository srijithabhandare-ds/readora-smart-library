import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { studentApi, type StudentDetailResponse } from '../../services/studentApi';
import { LoadingSkeleton } from '../../components/feedback/LoadingSkeleton';
import { ErrorState } from '../../components/feedback/ErrorState';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { formatCurrency, formatDate } from '../../utils/libraryRules';

export function AdminStudentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<StudentDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await studentApi.getById(id);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load student profile.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingSkeleton variant="dashboard" />;
  if (error || !data) return <ErrorState message={error || 'Student not found.'} onRetry={load} />;

  const { student, activeLoans, borrowingHistory, fines } = data;

  return (
    <div className="space-y-6">
      <Link
        to="/admin/students"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C615D] hover:text-[#172B3A]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Student Directory</span>
      </Link>

      {/* Profile Header */}
      <section className="rounded-md border border-[#E5E3DC] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-2xl font-bold text-[#172B3A]">{student.fullName}</h2>
              <StatusBadge status={student.accountStatus} />
              <StatusBadge status={student.overdueRisk} />
            </div>
            <p className="mt-1 text-sm text-[#5C615D]">
              <span className="font-mono">{student.studentId}</span> · {student.programme} ·{' '}
              {student.department} · Semester {student.semester} ({student.academicYear})
            </p>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-[#E5E3DC] pt-5 sm:grid-cols-4">
          <div>
            <dt className="text-xs text-[#828782]">Institutional Email</dt>
            <dd className="mt-1 text-sm font-medium text-[#262B2D] break-all">{student.email}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#828782]">Indian Mobile</dt>
            <dd className="mt-1 font-mono text-sm font-medium text-[#262B2D]">{student.phone}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#828782]">Admission / Registered</dt>
            <dd className="mt-1 text-sm font-medium tabular-nums text-[#262B2D]">
              {student.admissionYear} · {formatDate(student.registrationDate)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#828782]">Outstanding Fines (INR)</dt>
            <dd
              className={`mt-1 text-sm font-bold font-mono tabular-nums ${
                student.outstandingFines > 0 ? 'text-[#B6534C]' : 'text-[#55796F]'
              }`}
            >
              {formatCurrency(student.outstandingFines)}
            </dd>
          </div>
        </dl>

        {student.address && (
          <div className="mt-4 border-t border-[#E5E3DC] pt-4 text-xs text-[#5C615D]">
            <span className="font-semibold text-[#172B3A]">Residential Address (India): </span>
            {[
              student.address.houseBuilding,
              student.address.street,
              student.address.area,
              student.address.city,
              student.address.district,
              student.address.stateUt,
            ]
              .filter(Boolean)
              .join(', ')}{' '}
            — <span className="font-mono font-semibold">{student.address.pinCode}</span>, India
          </div>
        )}

        <div className="mt-5 rounded-md border border-[#E5E3DC] bg-[#F5F4EF]/70 px-4 py-3 text-xs text-[#5C615D]">
          <strong className="font-semibold text-[#172B3A]">Rule-Based Overdue Risk Basis:</strong>{' '}
          {student.currentOverdueCount} currently overdue loan(s) and {student.pastOverdueCount}{' '}
          historical overdue return(s). Classified deterministically by library policy thresholds.
        </div>
      </section>

      {/* Active Loans */}
      <section className="overflow-hidden rounded-md border border-[#E5E3DC] bg-white">
        <div className="border-b border-[#E5E3DC] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#172B3A]">
            Active Loans ({activeLoans.length})
          </h3>
        </div>
        {activeLoans.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-[#828782]">
            No books currently issued to this student.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E3DC] bg-[#F5F4EF]/70 text-[#5C615D]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Loan ID</th>
                  <th className="px-4 py-2.5 font-semibold">Book Title</th>
                  <th className="px-4 py-2.5 font-semibold">Accession</th>
                  <th className="px-4 py-2.5 font-semibold">Issued</th>
                  <th className="px-4 py-2.5 font-semibold">Due Date</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E3DC]">
                {activeLoans.map((loan) => (
                  <tr key={loan.id}>
                    <td className="px-4 py-2.5 font-mono text-[#172B3A]">{loan.id}</td>
                    <td className="px-4 py-2.5 font-medium text-[#262B2D]">{loan.bookTitle}</td>
                    <td className="px-4 py-2.5 font-mono text-[#828782]">{loan.accessionNumber}</td>
                    <td className="px-4 py-2.5 tabular-nums">{formatDate(loan.issueDate)}</td>
                    <td className="px-4 py-2.5 tabular-nums">{formatDate(loan.dueDate)}</td>
                    <td className="px-4 py-2.5 text-right">
                      <StatusBadge status={loan.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Fines & Complete Borrowing History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="overflow-hidden rounded-md border border-[#E5E3DC] bg-white">
          <div className="border-b border-[#E5E3DC] px-5 py-3.5">
            <h3 className="text-sm font-semibold text-[#172B3A]">Fine Records ({fines.length})</h3>
          </div>
          {fines.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-[#828782]">
              No fines recorded for this member.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E5E3DC] bg-[#F5F4EF]/70 text-[#5C615D]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Book</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Days</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Amount</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E3DC]">
                  {fines.map((f) => (
                    <tr key={f.id}>
                      <td className="px-4 py-2.5 font-medium text-[#262B2D]">{f.bookTitle}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{f.overdueDays}</td>
                      <td className="px-4 py-2.5 text-right font-mono">
                        {formatCurrency(f.amount)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <StatusBadge status={f.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-md border border-[#E5E3DC] bg-white">
          <div className="border-b border-[#E5E3DC] px-5 py-3.5">
            <h3 className="text-sm font-semibold text-[#172B3A]">
              Borrowing History ({borrowingHistory.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E3DC] bg-[#F5F4EF]/70 text-[#5C615D]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Book Title</th>
                  <th className="px-4 py-2.5 font-semibold">Issued</th>
                  <th className="px-4 py-2.5 font-semibold">Returned</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E3DC]">
                {borrowingHistory.map((loan) => (
                  <tr key={loan.id}>
                    <td className="px-4 py-2.5 font-medium text-[#262B2D]">{loan.bookTitle}</td>
                    <td className="px-4 py-2.5 tabular-nums">{formatDate(loan.issueDate)}</td>
                    <td className="px-4 py-2.5 tabular-nums">{formatDate(loan.returnDate)}</td>
                    <td className="px-4 py-2.5 text-right">
                      <StatusBadge status={loan.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
