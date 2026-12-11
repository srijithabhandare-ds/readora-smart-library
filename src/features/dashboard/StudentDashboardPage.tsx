import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  CalendarClock,
  Clock,
  History,
  MapPin,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import type { Loan, Reservation, StudentDashboardData } from '../../types/domain';
import { studentApi } from '../../services/studentApi';
import { reservationApi } from '../../services/reservationApi';
import { IS_DEMO_MODE } from '../../services/config';
import { LoadingSkeleton } from '../../components/feedback/LoadingSkeleton';
import { ErrorState } from '../../components/feedback/ErrorState';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { useToast } from '../../components/feedback/ToastProvider';
import { ConfirmationDialog } from '../../components/dialogs/ConfirmationDialog';
import {
  calculateRemainingDays,
  evaluateLoanRenewal,
  formatCurrency,
  formatDate,
  getAppReferenceDateIso,
} from '../../utils/libraryRules';

type ReservationFilterTab = 'ALL' | 'ACTIVE' | 'PAST';

export function StudentDashboardPage() {
  const navigate = useNavigate();
  const { notify } = useToast();
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quickSearch, setQuickSearch] = useState('');

  // Renewal workflow state
  const [loanToRenew, setLoanToRenew] = useState<Loan | null>(null);
  const [renewingLoanId, setRenewingLoanId] = useState<string | null>(null);

  // Reservation history tab & cancel workflow state
  const [reservationTab, setReservationTab] = useState<ReservationFilterTab>('ALL');
  const [reservationToCancel, setReservationToCancel] = useState<Reservation | null>(null);
  const [cancellingResId, setCancellingResId] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const res = await studentApi.getMyDashboard(signal);
      setData(res);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Unable to load student dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickSearch.trim();
    navigate(q ? `/student/catalog?search=${encodeURIComponent(q)}` : '/student/catalog');
  };

  const handleConfirmRenew = async () => {
    if (!loanToRenew) return;
    setRenewingLoanId(loanToRenew.id);
    try {
      const updated = await studentApi.renewMyLoan(loanToRenew.id);
      notify({
        title: 'Book loan renewed',
        description: `"${updated.bookTitle}" is now due on ${formatDate(updated.dueDate)}.`,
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
      setRenewingLoanId(null);
    }
  };

  const handleConfirmCancelReservation = async () => {
    if (!reservationToCancel) return;
    setCancellingResId(reservationToCancel.id);
    try {
      await reservationApi.cancel(reservationToCancel.id);
      notify({
        title: 'Reservation cancelled',
        description: `Removed "${reservationToCancel.bookTitle}" from your active queue.`,
        variant: 'success',
      });
      setReservationToCancel(null);
      await load();
    } catch (err) {
      notify({
        title: 'Could not cancel reservation',
        description: err instanceof Error ? err.message : 'Unable to cancel this reservation.',
        variant: 'error',
      });
    } finally {
      setCancellingResId(null);
    }
  };

  const referenceDateIso = getAppReferenceDateIso(IS_DEMO_MODE);

  const allReservations = useMemo(() => {
    if (!data) return [];
    const list =
      data.reservationHistory && data.reservationHistory.length > 0
        ? data.reservationHistory
        : data.activeReservations;
    return [...list].sort((a, b) => b.reservedAt.localeCompare(a.reservedAt));
  }, [data]);

  const activeReservationCount = useMemo(
    () =>
      allReservations.filter((r) => r.status === 'WAITING' || r.status === 'READY_FOR_PICKUP')
        .length,
    [allReservations]
  );

  const pastReservationCount = allReservations.length - activeReservationCount;

  const filteredReservations = useMemo(() => {
    if (reservationTab === 'ACTIVE') {
      return allReservations.filter(
        (r) => r.status === 'WAITING' || r.status === 'READY_FOR_PICKUP'
      );
    }
    if (reservationTab === 'PAST') {
      return allReservations.filter(
        (r) => r.status !== 'WAITING' && r.status !== 'READY_FOR_PICKUP'
      );
    }
    return allReservations;
  }, [allReservations, reservationTab]);

  if (loading) return <LoadingSkeleton variant="dashboard" />;
  if (error || !data) {
    return (
      <ErrorState
        message={error || 'Unable to load your library overview.'}
        onRetry={() => load()}
      />
    );
  }

  const {
    student,
    policy,
    currentLoans,
    activeReservations,
    upcomingSeatBookings,
    pendingFines,
    recommendedCollections,
    occupancySnapshot,
    recentActivity,
  } = data;

  const remainingQuota = Math.max(0, policy.maxBorrowLimit - currentLoans.length);
  const pendingTotal = pendingFines.reduce((sum, f) => sum + f.pendingAmount, 0);
  const readyPickup = activeReservations.filter((r) => r.status === 'READY_FOR_PICKUP');
  const overdueLoansCount = currentLoans.filter((l) => l.status === 'OVERDUE').length;

  const renewPreview = loanToRenew
    ? evaluateLoanRenewal(loanToRenew, policy, referenceDateIso)
    : null;

  return (
    <div className="space-y-6">
      {/* Welcome & Quick Catalog Search */}
      <section className="rounded-md border border-[#E5E3DC] bg-white p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-medium text-[#55796F]">
              {student.programme} · {student.department} · Semester {student.semester} ·{' '}
              <span className="font-mono">{student.studentId}</span>
            </p>
            <h2 className="mt-1 text-2xl font-bold text-[#172B3A]">
              Welcome back, {student.fullName}
            </h2>
            <p className="mt-1 text-sm text-[#828782]">
              Manage active book borrows, renew eligible due dates, review reservation history, and
              explore campus study spaces.
            </p>
          </div>

          <form onSubmit={handleQuickSearch} className="flex w-full max-w-md gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#828782]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search title, author, or ISBN..."
                aria-label="Quick catalog search"
                className="w-full rounded-md border border-[#E5E3DC] bg-[#F5F4EF]/50 py-2 pl-9 pr-3 text-sm text-[#262B2D] focus:border-[#172B3A] focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B] whitespace-nowrap"
            >
              Search
            </button>
          </form>
        </div>

        {readyPickup.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#55796F]/35 bg-[#E8EFEA] px-4 py-3 text-xs text-[#172B3A]">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#55796F] shrink-0" aria-hidden="true" />
              <span>
                <strong>Ready for Pickup:</strong> &ldquo;{readyPickup[0].bookTitle}&rdquo; (Copy{' '}
                <span className="font-mono">{readyPickup[0].allocatedAccessionNumber}</span>) is
                held for you at the circulation desk.
              </span>
            </div>
            <Link to="/student/reservations" className="font-semibold underline whitespace-nowrap">
              View Pickup Details
            </Link>
          </div>
        )}
      </section>

      {/* Summary KPIs */}
      <section aria-label="Student library summary" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Link
          to="/student/my-books"
          className="rounded-md border border-[#E5E3DC] bg-white p-4 hover:border-[#172B3A]/40 transition-colors"
        >
          <p className="text-xs text-[#828782]">Active Borrows</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#172B3A]">
            {currentLoans.length}
          </p>
          <p className="mt-0.5 text-xs text-[#55796F]">
            {overdueLoansCount > 0
              ? `${overdueLoansCount} overdue · ${remainingQuota} slot(s) free`
              : `${remainingQuota} of ${policy.maxBorrowLimit} slots available`}
          </p>
        </Link>

        <Link
          to="/student/reservations"
          className="rounded-md border border-[#E5E3DC] bg-white p-4 hover:border-[#172B3A]/40 transition-colors"
        >
          <p className="text-xs text-[#828782]">Book Reservations</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#172B3A]">
            {activeReservationCount}
          </p>
          <p className="mt-0.5 text-xs text-[#828782]">
            {readyPickup.length} ready · {allReservations.length} total in history
          </p>
        </Link>

        <Link
          to="/student/study-spaces"
          className="rounded-md border border-[#E5E3DC] bg-white p-4 hover:border-[#172B3A]/40 transition-colors"
        >
          <p className="text-xs text-[#828782]">Upcoming Seat Bookings</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#172B3A]">
            {upcomingSeatBookings.length}
          </p>
          <p className="mt-0.5 text-xs text-[#55796F]">Reserve reading hall desk</p>
        </Link>

        <Link
          to="/student/fines"
          className="rounded-md border border-[#E5E3DC] bg-white p-4 hover:border-[#172B3A]/40 transition-colors"
        >
          <p className="text-xs text-[#828782]">Outstanding Fines (INR)</p>
          <p
            className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${
              pendingTotal > 0 ? 'text-[#B6534C]' : 'text-[#55796F]'
            }`}
          >
            {formatCurrency(pendingTotal)}
          </p>
          <p className="mt-0.5 text-xs text-[#828782]">
            {pendingFines.length === 0
              ? 'Account in good standing'
              : `${pendingFines.length} pending item(s)`}
          </p>
        </Link>
      </section>

      {/* Primary Section: Active Borrows, Due Dates & Renewal Options */}
      <section
        aria-label="Active borrows and renewals"
        className="rounded-md border border-[#E5E3DC] bg-white overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E3DC] px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-[#55796F]" aria-hidden="true" />
              <h3 className="text-base font-semibold text-[#172B3A]">
                Active Borrows, Due Dates &amp; Renewals
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#828782]">
              Institutional renewal policy: up to {policy.maxRenewals} renewal(s) per copy · +
              {policy.standardBorrowDays} days per renewal on non-overdue loans.
            </p>
          </div>
          <Link
            to="/student/my-books"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#55796F] hover:text-[#172B3A] whitespace-nowrap"
          >
            <span>All My Books</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {currentLoans.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <BookOpen className="mx-auto h-6 w-6 text-[#828782]" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-[#262B2D]">No active book borrows</p>
            <p className="mt-1 text-xs text-[#828782]">
              You have {remainingQuota} borrowing slot(s) open under the current semester policy.
            </p>
            <Link
              to="/student/catalog"
              className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-[#172B3A] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E384B]"
            >
              <span>Browse Digital Catalog</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E3DC] bg-[#F5F4EF]/70 text-[#5C615D]">
                <tr>
                  <th className="px-5 py-3 font-semibold">Book &amp; Copy</th>
                  <th className="px-4 py-3 font-semibold">Issued / Due Date</th>
                  <th className="px-4 py-3 font-semibold">Due Countdown</th>
                  <th className="px-4 py-3 font-semibold">Renewals</th>
                  <th className="px-4 py-3 font-semibold text-right">Status &amp; Fine</th>
                  <th className="px-5 py-3 font-semibold text-right">Renewal Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E3DC]">
                {currentLoans.map((loan) => {
                  const daysLeft = calculateRemainingDays(loan.dueDate, referenceDateIso);
                  const eligibility = evaluateLoanRenewal(loan, policy, referenceDateIso);
                  const isRenewing = renewingLoanId === loan.id;

                  return (
                    <tr key={loan.id} className="hover:bg-[#F5F4EF]/35">
                      <td className="px-5 py-3.5">
                        <Link
                          to={`/student/books/${loan.bookId}`}
                          className="text-sm font-semibold text-[#172B3A] hover:underline"
                        >
                          {loan.bookTitle}
                        </Link>
                        <p className="mt-0.5 font-mono text-[11px] text-[#828782]">
                          Copy {loan.accessionNumber}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 tabular-nums">
                        <p className="text-[#5C615D]">Issued {formatDate(loan.issueDate)}</p>
                        <p
                          className={`mt-0.5 font-semibold ${
                            daysLeft < 0 ? 'text-[#B6534C]' : 'text-[#172B3A]'
                          }`}
                        >
                          Due {formatDate(loan.dueDate)}
                        </p>
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`font-mono text-xs tabular-nums ${
                            daysLeft < 0
                              ? 'font-semibold text-[#B6534C]'
                              : daysLeft <= 3
                                ? 'font-semibold text-[#C18A53]'
                                : 'text-[#55796F]'
                          }`}
                        >
                          {daysLeft < 0
                            ? `${Math.abs(daysLeft)}d overdue`
                            : daysLeft === 0
                              ? 'Due today'
                              : `${daysLeft}d remaining`}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="font-mono text-xs tabular-nums text-[#262B2D]">
                          {eligibility.renewalsUsed} / {eligibility.maxRenewals} used
                        </p>
                        {eligibility.canRenew && (
                          <p className="mt-0.5 text-[11px] text-[#55796F] tabular-nums">
                            Extends to {formatDate(eligibility.nextDueDate)}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <div className="flex flex-col items-end gap-1">
                          <StatusBadge status={loan.status} />
                          {loan.accruedFine > 0 && (
                            <span className="font-mono text-[11px] font-semibold text-[#B6534C] tabular-nums">
                              Fine {formatCurrency(loan.accruedFine)}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        {eligibility.canRenew ? (
                          <button
                            type="button"
                            disabled={isRenewing}
                            onClick={() => setLoanToRenew(loan)}
                            className="inline-flex items-center gap-1.5 rounded-md border border-[#172B3A] bg-white px-3 py-1.5 text-xs font-medium text-[#172B3A] hover:bg-[#172B3A] hover:text-white disabled:opacity-60 transition-colors whitespace-nowrap"
                          >
                            <RefreshCw
                              className={`h-3.5 w-3.5 ${isRenewing ? 'animate-spin' : ''}`}
                              aria-hidden="true"
                            />
                            <span>
                              {isRenewing ? 'Renewing...' : `Renew (+${policy.standardBorrowDays}d)`}
                            </span>
                          </button>
                        ) : (
                          <span
                            title={eligibility.reason}
                            className="inline-block max-w-[175px] text-right text-[11px] text-[#828782]"
                          >
                            {loan.status === 'OVERDUE' || daysLeft < 0
                              ? 'Overdue · Return at desk'
                              : 'Renewal limit reached'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Book Reservation History & Recent Activity */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <section
          aria-label="Book reservation history"
          className="rounded-md border border-[#E5E3DC] bg-white overflow-hidden lg:col-span-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E3DC] px-5 py-3.5">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[#55796F]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[#172B3A]">Book Reservation History</h3>
            </div>
            <div className="flex items-center gap-3">
              <div
                role="tablist"
                aria-label="Filter reservation history"
                className="inline-flex rounded-md border border-[#E5E3DC] bg-[#F5F4EF]/70 p-0.5 text-xs"
              >
                {(
                  [
                    { key: 'ALL', label: `All (${allReservations.length})` },
                    { key: 'ACTIVE', label: `Active (${activeReservationCount})` },
                    { key: 'PAST', label: `Past (${pastReservationCount})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={reservationTab === tab.key}
                    onClick={() => setReservationTab(tab.key)}
                    className={`rounded px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                      reservationTab === tab.key
                        ? 'bg-white text-[#172B3A] shadow-xs'
                        : 'text-[#5C615D] hover:text-[#172B3A]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <Link
                to="/student/reservations"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#55796F] hover:text-[#172B3A] whitespace-nowrap"
              >
                <span>Manage Queue</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {filteredReservations.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <Clock className="mx-auto h-6 w-6 text-[#828782]" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-[#262B2D]">
                {reservationTab === 'ACTIVE'
                  ? 'No active book reservations'
                  : reservationTab === 'PAST'
                    ? 'No past reservation records yet'
                    : 'No reservation history yet'}
              </p>
              <p className="mt-1 text-xs text-[#828782]">
                When all physical copies of a title are issued, you can join the FIFO waitlist from
                any book page.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E5E3DC] bg-[#F5F4EF]/70 text-[#5C615D]">
                  <tr>
                    <th className="px-5 py-2.5 font-semibold">Book Title</th>
                    <th className="px-4 py-2.5 font-semibold">Reserved On</th>
                    <th className="px-4 py-2.5 font-semibold">Queue / Allocation</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Status</th>
                    <th className="px-5 py-2.5 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E3DC]">
                  {filteredReservations.slice(0, 8).map((res) => {
                    const isActive =
                      res.status === 'WAITING' || res.status === 'READY_FOR_PICKUP';
                    return (
                      <tr key={res.id} className="hover:bg-[#F5F4EF]/35">
                        <td className="px-5 py-3">
                          <Link
                            to={`/student/books/${res.bookId}`}
                            className="font-semibold text-[#172B3A] hover:underline"
                          >
                            {res.bookTitle}
                          </Link>
                          <p className="mt-0.5 text-[11px] text-[#828782]">{res.bookAuthor}</p>
                        </td>

                        <td className="px-4 py-3 tabular-nums text-[#5C615D]">
                          {formatDate(res.reservedAt)}
                        </td>

                        <td className="px-4 py-3">
                          {res.status === 'READY_FOR_PICKUP' ? (
                            <div>
                              <span className="font-mono font-semibold text-[#55796F]">
                                Copy {res.allocatedAccessionNumber || 'Allocated'}
                              </span>
                              {res.pickupExpiryDate && (
                                <p className="text-[11px] text-[#828782] tabular-nums">
                                  Hold until {formatDate(res.pickupExpiryDate)}
                                </p>
                              )}
                            </div>
                          ) : res.status === 'WAITING' ? (
                            <span className="font-mono font-semibold text-[#172B3A] tabular-nums">
                              Queue #{res.queuePosition ?? 1}
                            </span>
                          ) : (
                            <span className="text-[#828782]">
                              {res.status === 'FULFILLED'
                                ? 'Checked out at desk'
                                : res.status === 'CANCELLED'
                                  ? 'Cancelled by member'
                                  : 'Pickup window expired'}
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3 text-right">
                          <StatusBadge status={res.status} />
                        </td>

                        <td className="px-5 py-3 text-right">
                          {isActive ? (
                            <button
                              type="button"
                              disabled={cancellingResId === res.id}
                              onClick={() => setReservationToCancel(res)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#B6534C]/40 px-2.5 py-1 text-[11px] font-medium text-[#B6534C] hover:bg-[#FBECEB] disabled:opacity-50 transition-colors whitespace-nowrap"
                            >
                              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Cancel</span>
                            </button>
                          ) : (
                            <Link
                              to={`/student/books/${res.bookId}`}
                              className="text-[11px] font-medium text-[#55796F] hover:text-[#172B3A] hover:underline whitespace-nowrap"
                            >
                              View Book
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Recent Activity */}
        <section className="rounded-md border border-[#E5E3DC] bg-white overflow-hidden lg:col-span-4">
          <div className="flex items-center justify-between border-b border-[#E5E3DC] px-5 py-3.5">
            <h3 className="text-sm font-semibold text-[#172B3A]">Recent Library Activity</h3>
            <Link
              to="/student/history"
              className="text-xs font-medium text-[#55796F] hover:text-[#172B3A]"
            >
              Full History
            </Link>
          </div>
          {recentActivity.length === 0 ? (
            <p className="px-5 py-10 text-center text-xs text-[#828782]">
              Your recent loans, reservations, and study seat bookings will appear here.
            </p>
          ) : (
            <ul className="divide-y divide-[#E5E3DC]">
              {recentActivity.slice(0, 6).map((act) => (
                <li key={act.id} className="px-5 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-[#262B2D]">{act.title}</p>
                    <span className="font-mono text-[11px] tabular-nums text-[#828782] shrink-0">
                      {formatDate(act.timestamp)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#828782]">{act.detail}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Live Library Occupancy Snapshot & Recommended Course Reading Collections */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-md border border-[#E5E3DC] bg-white p-5 lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#55796F]">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Live Library Occupancy</span>
              </div>
              <Link
                to="/student/occupancy"
                className="text-xs font-medium text-[#172B3A] hover:underline"
              >
                Open Floor Map
              </Link>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-bold font-mono tabular-nums text-[#172B3A]">
                {occupancySnapshot.availableSeats}
              </span>
              <span className="text-xs text-[#5C615D]">
                available desks out of {occupancySnapshot.totalSeats} total
              </span>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#E5E3DC]">
              <div
                className="h-full rounded-full bg-[#55796F]"
                style={{ width: `${Math.min(100, occupancySnapshot.occupancyPercentage)}%` }}
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C615D]">
              <span>Verified Occupied: {occupancySnapshot.occupiedSeats}</span>
              <span>Reserved: {occupancySnapshot.reservedSeats}</span>
              <span className="font-mono font-semibold text-[#172B3A]">
                {occupancySnapshot.occupancyPercentage}% full
              </span>
            </div>
            <p className="mt-3 rounded bg-[#F5F4EF] px-3 py-2 text-xs text-[#262B2D]">
              Quietest zone right now: <strong>{occupancySnapshot.quietestZone}</strong>
            </p>
          </div>
          <p className="mt-3 text-[11px] text-[#828782]">
            Based on verified check-ins and active desk reservations (not hardware sensors).
          </p>
        </section>

        <section className="rounded-md border border-[#E5E3DC] bg-white overflow-hidden lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#E5E3DC] px-5 py-3.5">
            <div className="flex items-center gap-2">
              <BookMarked className="h-4 w-4 text-[#55796F]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[#172B3A]">
                Recommended Course Reading Collections
              </h3>
            </div>
            <Link
              to="/student/collections"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#55796F] hover:text-[#172B3A]"
            >
              <span>Browse All</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          {recommendedCollections.length === 0 ? (
            <p className="px-5 py-8 text-center text-xs text-[#828782]">
              No published reading lists matched your department yet. Browse all collections to
              explore faculty-curated syllabus books.
            </p>
          ) : (
            <div className="divide-y divide-[#E5E3DC]">
              {recommendedCollections.slice(0, 3).map((col) => (
                <Link
                  key={col.id}
                  to={`/student/collections/${col.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-[#F5F4EF]/50 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] font-semibold text-[#55796F]">
                      {col.courseCode} · Semester {col.semester} · {col.academicYear}
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-[#172B3A] truncate">
                      {col.title}
                    </p>
                    <p className="text-xs text-[#828782]">
                      Curated by {col.facultyName} · {col.items.length} book(s)
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#172B3A] shrink-0">
                    <span>View List</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Renewal Confirmation Modal */}
      <ConfirmationDialog
        open={Boolean(loanToRenew)}
        onClose={() => setLoanToRenew(null)}
        onConfirm={handleConfirmRenew}
        title="Confirm Book Loan Renewal"
        message={
          loanToRenew && renewPreview
            ? `Extend "${loanToRenew.bookTitle}" (Copy ${loanToRenew.accessionNumber}) by ${policy.standardBorrowDays} days? Your due date will update from ${formatDate(loanToRenew.dueDate)} to ${formatDate(renewPreview.nextDueDate)} (${renewPreview.renewalsUsed + 1} of ${renewPreview.maxRenewals} renewals used).`
            : ''
        }
        confirmLabel={`Renew (+${policy.standardBorrowDays} Days)`}
        variant="primary"
        loading={Boolean(renewingLoanId)}
      />

      {/* Reservation Cancel Confirmation Modal */}
      <ConfirmationDialog
        open={Boolean(reservationToCancel)}
        onClose={() => setReservationToCancel(null)}
        onConfirm={handleConfirmCancelReservation}
        title="Cancel Book Reservation"
        message={
          reservationToCancel
            ? `Cancel your active reservation for "${reservationToCancel.bookTitle}"? You will lose your current queue position or pickup hold.`
            : ''
        }
        confirmLabel="Cancel Reservation"
        variant="danger"
        loading={Boolean(cancellingResId)}
      />
    </div>
  );
}
