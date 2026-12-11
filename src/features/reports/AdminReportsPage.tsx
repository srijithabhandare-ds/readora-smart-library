import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import type { ReportsBundle } from '../../types/domain';
import { reportApi } from '../../services/reportApi';
import { IS_DEMO_MODE } from '../../services/config';
import { BOOK_CATEGORIES, DEPARTMENTS } from '../../utils/indiaConstants';
import { LoadingSkeleton } from '../../components/feedback/LoadingSkeleton';
import { ErrorState } from '../../components/feedback/ErrorState';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import {
  formatCurrency,
  formatDate,
  formatIndianNumber,
  getAppReferenceDateIso,
  triggerCsvDownload,
} from '../../utils/libraryRules';
import { useToast } from '../../components/feedback/ToastProvider';

export function AdminReportsPage() {
  const { notify } = useToast();
  const [category, setCategory] = useState('ALL');
  const [department, setDepartment] = useState('ALL');
  const [semester, setSemester] = useState('ALL');
  const [paymentStatus, setPaymentStatus] = useState('ALL');
  const [fromDate, setFromDate] = useState('2026-07-01');
  const [toDate, setToDate] = useState(() => getAppReferenceDateIso(IS_DEMO_MODE));
  const [data, setData] = useState<ReportsBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await reportApi.getReports({
        category,
        department,
        semester,
        paymentStatus,
        fromDate,
        toDate,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate reports.');
    } finally {
      setLoading(false);
    }
  }, [category, department, semester, paymentStatus, fromDate, toDate]);

  useEffect(() => {
    load();
  }, [load]);

  const handleExportMonthlyCsv = () => {
    if (!data) return;
    triggerCsvDownload(
      `readora-india-circulation-${formatDate(fromDate)}-to-${formatDate(toDate)}.csv`,
      ['Month', 'Books Borrowed', 'Books Returned', 'Fines Collected (INR)'],
      data.monthlyStats.map((m) => [
        m.month,
        m.borrowed,
        m.returned,
        formatCurrency(m.finesCollected),
      ])
    );
    notify({
      title: 'CSV exported',
      description: 'Monthly circulation and INR fine collection report downloaded.',
      variant: 'success',
    });
  };

  const handleExportBooksCsv = () => {
    if (!data) return;
    triggerCsvDownload(
      `readora-book-utilization-${category.toLowerCase()}.csv`,
      ['Title', 'Author', 'Category', 'Borrow Count', 'Available Copies', 'Total Copies'],
      data.mostBorrowedBooks.map((b) => [
        b.title,
        b.author,
        b.category,
        b.borrowCount,
        b.availableCopies,
        b.totalCopies,
      ])
    );
    notify({ title: 'CSV exported', description: 'Book utilization report downloaded.', variant: 'success' });
  };

  const handleExportMembersCsv = () => {
    if (!data) return;
    triggerCsvDownload(
      `readora-active-students-${formatDate(toDate)}.csv`,
      ['Student ID', 'Student Name', 'Department', 'Programme', 'Semester', 'Total Borrowed', 'Overdue Risk'],
      data.mostActiveStudents.map((s) => [
        s.studentId,
        s.studentName,
        s.department,
        s.programme,
        `Semester ${s.semester}`,
        s.borrowCount,
        s.overdueRisk,
      ])
    );
    notify({ title: 'CSV exported', description: 'Student borrowing report downloaded.', variant: 'success' });
  };

  const handleExportDepartmentCsv = () => {
    if (!data) return;
    triggerCsvDownload(
      `readora-department-borrowing-${formatDate(toDate)}.csv`,
      ['Department', 'Total Loans', 'Active Loans', 'Overdue Loans', 'Reading Collections'],
      data.departmentBorrowing.map((d) => [
        d.department,
        d.totalLoans,
        d.activeLoans,
        d.overdueLoans,
        d.readingCollections,
      ])
    );
    notify({ title: 'CSV exported', description: 'Department-wise borrowing report downloaded.', variant: 'success' });
  };

  if (loading) return <LoadingSkeleton variant="dashboard" />;
  if (error || !data) return <ErrorState message={error || 'No report data.'} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172B3A]">
            Institutional Reports &amp; Analytics (India Edition)
          </h2>
          <p className="mt-0.5 text-sm text-[#828782]">
            Department &amp; semester circulation, floor-wise reading hall occupancy, course reading
            collections, and INR financial reports ({formatDate(fromDate)} to {formatDate(toDate)}).
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportMonthlyCsv}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B] whitespace-nowrap"
        >
          <Download className="h-4 w-4" />
          <span>Export Circulation CSV (INR)</span>
        </button>
      </div>

      {/* Extended India Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-md border border-[#E5E3DC] bg-white p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div>
          <label htmlFor="rep-from" className="block text-xs font-medium text-[#5C615D]">
            From Date
          </label>
          <input
            id="rep-from"
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="mt-1 w-full rounded-md border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs font-mono text-[#262B2D]"
          />
        </div>
        <div>
          <label htmlFor="rep-to" className="block text-xs font-medium text-[#5C615D]">
            To Date
          </label>
          <input
            id="rep-to"
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="mt-1 w-full rounded-md border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs font-mono text-[#262B2D]"
          />
        </div>
        <div>
          <label htmlFor="rep-dept" className="block text-xs font-medium text-[#5C615D]">
            Department
          </label>
          <select
            id="rep-dept"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="mt-1 w-full rounded-md border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs text-[#262B2D]"
          >
            <option value="ALL">All Departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="rep-sem" className="block text-xs font-medium text-[#5C615D]">
            Semester
          </label>
          <select
            id="rep-sem"
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            className="mt-1 w-full rounded-md border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs text-[#262B2D]"
          >
            <option value="ALL">All Semesters</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
              <option key={s} value={String(s)}>
                Semester {s}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="rep-cat" className="block text-xs font-medium text-[#5C615D]">
            Book Category
          </label>
          <select
            id="rep-cat"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="mt-1 w-full rounded-md border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs text-[#262B2D]"
          >
            <option value="ALL">All Categories</option>
            {BOOK_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="rep-pay" className="block text-xs font-medium text-[#5C615D]">
            Fine Payment Status
          </label>
          <select
            id="rep-pay"
            value={paymentStatus}
            onChange={(e) => setPaymentStatus(e.target.value)}
            className="mt-1 w-full rounded-md border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs text-[#262B2D]"
          >
            <option value="ALL">All Payment Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="PARTIALLY_PAID">Partially Paid</option>
            <option value="PAID">Paid</option>
            <option value="WAIVED">Waived</option>
          </select>
        </div>
      </div>

      {/* Executive Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-md border border-[#E5E3DC] bg-white p-4 space-y-1.5">
          <p className="text-xs font-semibold text-[#172B3A]">INR Fine Collection</p>
          <p className="text-xl font-bold font-mono text-[#55796F]">
            {formatCurrency(data.fineSummary.totalCollected)}
          </p>
          <p className="text-xs text-[#828782] tabular-nums">
            Pending {formatCurrency(data.fineSummary.totalPending)} · Waived{' '}
            {formatCurrency(data.fineSummary.totalWaived)}
          </p>
        </div>
        <div className="rounded-md border border-[#E5E3DC] bg-white p-4 space-y-1.5">
          <p className="text-xs font-semibold text-[#172B3A]">Overdue Risk</p>
          <p className="text-xl font-bold font-mono text-[#B6534C]">
            {formatIndianNumber(data.overdueSummary.totalOverdueLoans)} Overdue
          </p>
          <p className="text-xs text-[#828782] tabular-nums">
            Low {data.overdueSummary.lowRiskMembers} · Med {data.overdueSummary.mediumRiskMembers} ·
            High {data.overdueSummary.highRiskMembers}
          </p>
        </div>
        <div className="rounded-md border border-[#E5E3DC] bg-white p-4 space-y-1.5">
          <p className="text-xs font-semibold text-[#172B3A]">Reading Hall Occupancy</p>
          <p className="text-xl font-bold font-mono text-[#172B3A]">
            {data.occupancySummary.overallOccupancyPercentage}%
          </p>
          <p className="text-xs text-[#828782] tabular-nums">
            {data.occupancySummary.floors.length} Floors · {data.occupancySummary.zones.length} Study
            Zones
          </p>
        </div>
        <div className="rounded-md border border-[#E5E3DC] bg-white p-4 space-y-1.5">
          <p className="text-xs font-semibold text-[#172B3A]">Course Collections</p>
          <p className="text-xl font-bold font-mono text-[#55796F]">
            {formatIndianNumber(data.collectionSummary.publishedCollections)} Published
          </p>
          <p className="text-xs text-[#828782] tabular-nums">
            {formatIndianNumber(data.collectionSummary.totalLinkedBooks)} books ·{' '}
            {data.collectionSummary.departmentsCovered} depts
          </p>
        </div>
        <div className="rounded-md border border-[#E5E3DC] bg-white p-4 space-y-1.5">
          <p className="text-xs font-semibold text-[#172B3A]">Maintenance Expense (INR)</p>
          <p className="text-xl font-bold font-mono text-[#C18A53]">
            {formatCurrency(data.maintenanceSummary.totalExpenseInr)}
          </p>
          <p className="text-xs text-[#828782] tabular-nums">
            Open {data.maintenanceSummary.underRepair + data.maintenanceSummary.awaitingInspection} ·
            Repaired {data.maintenanceSummary.repaired}
          </p>
        </div>
      </div>

      {/* Monthly Borrowing vs Returns Chart */}
      <section className="rounded-md border border-[#E5E3DC] bg-white p-5">
        <div>
          <h3 className="text-base font-semibold text-[#172B3A]">
            Monthly Borrowing vs. Return Volume
          </h3>
          <p className="text-xs text-[#828782]">
            Comparison of monthly circulation transactions across the selected academic period
          </p>
        </div>
        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.monthlyStats} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E3DC" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#5C615D' }} />
              <YAxis tick={{ fontSize: 12, fill: '#5C615D' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E5E3DC',
                  borderRadius: '6px',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="borrowed" name="Borrowed" fill="#172B3A" radius={[3, 3, 0, 0]} />
              <Bar dataKey="returned" name="Returned" fill="#55796F" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* India Edition Analytics: Department-wise & Semester-wise Borrowing */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="overflow-hidden rounded-md border border-[#E5E3DC] bg-white">
          <div className="flex items-center justify-between border-b border-[#E5E3DC] px-5 py-3.5">
            <div>
              <h3 className="text-sm font-semibold text-[#172B3A]">Department-Wise Borrowing</h3>
              <p className="text-[11px] text-[#828782]">
                Loan distribution and curated reading lists by department
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportDepartmentCsv}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#55796F] hover:text-[#172B3A]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>CSV</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E3DC] bg-[#F5F4EF]/70 text-[#5C615D]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Department</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Total</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Active</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Overdue</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Lists</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E3DC]">
                {data.departmentBorrowing.map((row) => (
                  <tr key={row.department}>
                    <td className="px-4 py-2.5 font-medium text-[#262B2D]">{row.department}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#172B3A]">
                      {formatIndianNumber(row.totalLoans)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-[#55796F]">
                      {formatIndianNumber(row.activeLoans)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-[#B6534C]">
                      {formatIndianNumber(row.overdueLoans)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-[#5C615D]">
                      {row.readingCollections}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-md border border-[#E5E3DC] bg-white p-5">
          <h3 className="text-sm font-semibold text-[#172B3A]">Semester-Wise Borrowing Trend</h3>
          <p className="text-xs text-[#828782]">
            Active students and cumulative borrowing across university semesters
          </p>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.semesterBorrowing}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E3DC" vertical={false} />
                <XAxis dataKey="semester" tick={{ fontSize: 11, fill: '#5C615D' }} />
                <YAxis tick={{ fontSize: 11, fill: '#5C615D' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E5E3DC',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="totalLoans" name="Total Loans" fill="#172B3A" radius={[3, 3, 0, 0]} />
                <Bar dataKey="activeStudents" name="Students" fill="#C18A53" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Floor-wise Occupancy Utilization */}
      <section className="overflow-hidden rounded-md border border-[#E5E3DC] bg-white">
        <div className="border-b border-[#E5E3DC] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#172B3A]">
            Floor-Wise Reading Hall Occupancy Utilization
          </h3>
          <p className="text-[11px] text-[#828782]">
            Based on verified desk check-ins and active reservations across library floors
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E3DC] bg-[#F5F4EF]/70 text-[#5C615D]">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Floor</th>
                <th className="px-4 py-2.5 font-semibold text-right">Total Seats</th>
                <th className="px-4 py-2.5 font-semibold text-right">Available</th>
                <th className="px-4 py-2.5 font-semibold text-right">Reserved</th>
                <th className="px-4 py-2.5 font-semibold text-right">Occupied (Verified)</th>
                <th className="px-4 py-2.5 font-semibold text-right">Unavailable</th>
                <th className="px-4 py-2.5 font-semibold text-right">Occupancy %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E3DC]">
              {data.occupancySummary.floors.map((fl) => (
                <tr key={fl.floorId}>
                  <td className="px-4 py-2.5 font-medium text-[#172B3A]">{fl.floorName}</td>
                  <td className="px-4 py-2.5 text-right font-mono">{fl.totalSeats}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-[#55796F] font-semibold">
                    {fl.availableSeats}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-[#C18A53]">
                    {fl.reservedSeats}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-[#B6534C] font-semibold">
                    {fl.occupiedSeats}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-[#828782]">
                    {fl.unavailableSeats}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-bold text-[#172B3A]">
                    {fl.occupancyPercentage}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Tables Row: Most Borrowed & Least Borrowed */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="overflow-hidden rounded-md border border-[#E5E3DC] bg-white">
          <div className="flex items-center justify-between border-b border-[#E5E3DC] px-5 py-3.5">
            <h3 className="text-sm font-semibold text-[#172B3A]">Most Borrowed Books</h3>
            <button
              type="button"
              onClick={handleExportBooksCsv}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#55796F] hover:text-[#172B3A]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>CSV</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E3DC] bg-[#F5F4EF]/70 text-[#5C615D]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Book Title</th>
                  <th className="px-4 py-2.5 font-semibold">Category</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Borrows</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Avail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E3DC]">
                {data.mostBorrowedBooks.map((b) => (
                  <tr key={b.bookId}>
                    <td className="px-4 py-2.5 font-medium text-[#262B2D]">{b.title}</td>
                    <td className="px-4 py-2.5 text-[#5C615D]">{b.category}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#172B3A]">
                      {b.borrowCount}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-[#5C615D]">
                      {b.availableCopies}/{b.totalCopies}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="overflow-hidden rounded-md border border-[#E5E3DC] bg-white">
          <div className="flex items-center justify-between border-b border-[#E5E3DC] px-5 py-3.5">
            <h3 className="text-sm font-semibold text-[#172B3A]">Least Borrowed Books</h3>
            <span className="text-xs text-[#828782]">Collection review candidates</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E3DC] bg-[#F5F4EF]/70 text-[#5C615D]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Book Title</th>
                  <th className="px-4 py-2.5 font-semibold">Category</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Borrows</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Copies</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E3DC]">
                {data.leastBorrowedBooks.map((b) => (
                  <tr key={b.bookId}>
                    <td className="px-4 py-2.5 font-medium text-[#262B2D]">{b.title}</td>
                    <td className="px-4 py-2.5 text-[#5C615D]">{b.category}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-[#5C615D]">
                      {b.borrowCount}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-[#5C615D]">
                      {b.totalCopies}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Active Students & Book Availability */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="overflow-hidden rounded-md border border-[#E5E3DC] bg-white">
          <div className="flex items-center justify-between border-b border-[#E5E3DC] px-5 py-3.5">
            <h3 className="text-sm font-semibold text-[#172B3A]">Most Active Students</h3>
            <button
              type="button"
              onClick={handleExportMembersCsv}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#55796F] hover:text-[#172B3A]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>CSV</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E3DC] bg-[#F5F4EF]/70 text-[#5C615D]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Student</th>
                  <th className="px-4 py-2.5 font-semibold">Programme &amp; Dept</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Total Loans</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E3DC]">
                {data.mostActiveStudents.map((s) => (
                  <tr key={s.studentInternalId}>
                    <td className="px-4 py-2.5">
                      <p className="font-medium text-[#262B2D]">{s.studentName}</p>
                      <p className="font-mono text-[11px] text-[#828782]">{s.studentId}</p>
                    </td>
                    <td className="px-4 py-2.5 text-[#5C615D]">
                      {s.programme} (Sem {s.semester}) · {s.department}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#172B3A]">
                      {s.borrowCount}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <StatusBadge status={s.overdueRisk} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="overflow-hidden rounded-md border border-[#E5E3DC] bg-white">
          <div className="border-b border-[#E5E3DC] px-5 py-3.5">
            <h3 className="text-sm font-semibold text-[#172B3A]">Book Availability by Category</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E3DC] bg-[#F5F4EF]/70 text-[#5C615D]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Category</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Total</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Available</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Issued</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Maintenance/Lost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E3DC]">
                {data.availabilityByCategory.map((row) => (
                  <tr key={row.category}>
                    <td className="px-4 py-2.5 font-medium text-[#262B2D]">{row.category}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{row.totalCopies}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-[#55796F] font-semibold">
                      {row.availableCopies}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono">{row.issuedCopies}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-[#B6534C]">
                      {row.unavailableCopies}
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
