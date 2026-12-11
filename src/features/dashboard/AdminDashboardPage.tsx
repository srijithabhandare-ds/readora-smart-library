import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, BookMarked, MapPin, Plus } from 'lucide-react';
import type { AdminDashboardData } from '../../types/domain';
import { reportApi } from '../../services/reportApi';
import { LoadingSkeleton } from '../../components/feedback/LoadingSkeleton';
import { ErrorState } from '../../components/feedback/ErrorState';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { formatCurrency, formatDate, formatIndianNumber } from '../../utils/libraryRules';

const CHART_COLORS = ['#172B3A', '#55796F', '#C18A53', '#3D5A6C', '#828782', '#8B6D5C', '#4A6E65', '#B6534C'];

export function AdminDashboardPage() {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const res = await reportApi.getAdminDashboard(signal);
      setData(res);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Unable to load dashboard analytics.');
    } finally {
      setLoading(false);
    }
  }, []);


  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  if (loading) return <LoadingSkeleton variant="dashboard" />;
  if (error || !data) {
    return <ErrorState message={error || 'No dashboard data returned.'} onRetry={() => load()} />;
  }

  const { stats } = data;
  const kpiCards = [
    { label: 'Total Book Titles', value: formatIndianNumber(stats.totalBookTitles), to: '/admin/books' },
    { label: 'Total Physical Copies', value: formatIndianNumber(stats.totalBookCopies), to: '/admin/books' },
    {
      label: 'Available Copies',
      value: formatIndianNumber(stats.availableCopies),
      to: '/admin/books',
      accent: 'text-[#55796F]',
    },
    { label: 'Issued Copies', value: formatIndianNumber(stats.issuedCopies), to: '/admin/circulation' },
    {
      label: 'Students & Faculty',
      value: `${formatIndianNumber(stats.registeredStudents)} / ${formatIndianNumber(stats.registeredFaculty)}`,
      to: '/admin/students',
    },
    {
      label: 'Pending Reservations',
      value: formatIndianNumber(stats.pendingReservations),
      to: '/admin/reservations',
      accent: 'text-[#C18A53]',
    },
    {
      label: 'Overdue Books',
      value: formatIndianNumber(stats.overdueBooks),
      to: '/admin/fines',
      accent: stats.overdueBooks > 0 ? 'text-[#B6534C]' : undefined,
    },
    {
      label: 'Outstanding Fines (INR)',
      value: formatCurrency(stats.outstandingFines),
      to: '/admin/fines',
      accent: stats.outstandingFines > 0 ? 'text-[#B6534C]' : undefined,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header action bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172B3A]">Institutional Library Summary</h2>
          <p className="mt-0.5 text-sm text-[#828782]">
            Inventory, circulation velocity, reading hall occupancy, course reading lists, and INR
            fine compliance.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/admin/occupancy"
            className="rounded-md border border-[#E5E3DC] bg-white px-3.5 py-2 text-sm font-medium text-[#172B3A] hover:bg-[#F5F4EF] transition-colors whitespace-nowrap"
          >
            Occupancy Map
          </Link>
          <Link
            to="/admin/circulation"
            className="rounded-md border border-[#E5E3DC] bg-white px-3.5 py-2 text-sm font-medium text-[#172B3A] hover:bg-[#F5F4EF] transition-colors whitespace-nowrap"
          >
            Issue / Return Desk
          </Link>
          <Link
            to="/admin/books/add"
            className="inline-flex items-center gap-1.5 rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B] transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Book</span>
          </Link>
        </div>
      </div>


      {/* 8 Core KPI Cards */}
      <section aria-label="Library statistics" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpiCards.map((item) => (
          <Link
            key={item.label}
            to={item.to}
            className="rounded-md border border-[#E5E3DC] bg-white p-4 transition-colors hover:border-[#172B3A]/40"
          >
            <p className="text-xs font-medium text-[#828782]">{item.label}</p>
            <p className={`mt-2 text-2xl font-bold tabular-nums ${item.accent ?? 'text-[#172B3A]'}`}>
              {item.value}
            </p>
          </Link>
        ))}
      </section>

      {/* India Edition Operational Highlights: Live Occupancy & Course Reading Collections */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Link
          to="/admin/occupancy"
          className="flex items-center justify-between gap-4 rounded-md border border-[#E5E3DC] bg-white p-5 transition-colors hover:border-[#172B3A]/40"
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#55796F]">
              <MapPin className="h-3.5 w-3.5" />
              <span>Live Library Occupancy (Check-In Verified)</span>
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums text-[#172B3A]">
              {stats.occupancyPercentage}%{' '}
              <span className="text-sm font-normal text-[#828782]">
                ({formatIndianNumber(stats.verifiedOccupiedSeats)} of{' '}
                {formatIndianNumber(stats.totalOperationalSeats)} operational seats checked in)
              </span>
            </p>
            <p className="text-xs text-[#828782]">
              Reflects desk check-ins and active reservations — not hardware occupancy sensors.
            </p>
          </div>
          <ArrowRight className="h-5 w-5 shrink-0 text-[#828782]" />
        </Link>

        <Link
          to="/admin/academics"
          className="flex items-center justify-between gap-4 rounded-md border border-[#E5E3DC] bg-white p-5 transition-colors hover:border-[#172B3A]/40"
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#55796F]">
              <BookMarked className="h-3.5 w-3.5" />
              <span>Course-Based Reading Collections</span>
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums text-[#172B3A]">
              {formatIndianNumber(stats.publishedCollections)} Published{' '}
              <span className="text-sm font-normal text-[#828782]">
                across {formatIndianNumber(stats.registeredFaculty)} faculty coordinators
              </span>
            </p>
            <p className="text-xs text-[#828782]">
              Manage departments, Indian degree programmes, semester courses, and faculty assignments.
            </p>
          </div>
          <ArrowRight className="h-5 w-5 shrink-0 text-[#828782]" />
        </Link>
      </section>

      {/* Primary Charts Row: Monthly Borrowing & Returns + Category Distribution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-md border border-[#E5E3DC] bg-white p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-[#172B3A]">
                Monthly Borrowing &amp; Return Activity
              </h3>
              <p className="text-xs text-[#828782]">
                Six-month circulation volume comparing issued loans against completed returns
              </p>
            </div>
            <Link
              to="/admin/reports"
              className="text-xs font-medium text-[#55796F] hover:text-[#172B3A] whitespace-nowrap"
            >
              Full Reports
            </Link>
          </div>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.monthlyBorrowing} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E3DC" />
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
                <Line
                  type="monotone"
                  dataKey="borrowed"
                  name="Books Issued"
                  stroke="#172B3A"
                  strokeWidth={2.2}
                  dot={{ r: 3.5, fill: '#172B3A' }}
                />
                <Line
                  type="monotone"
                  dataKey="returned"
                  name="Books Returned"
                  stroke="#55796F"
                  strokeWidth={2.2}
                  dot={{ r: 3.5, fill: '#55796F' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-md border border-[#E5E3DC] bg-white p-5 lg:col-span-5">
          <div>
            <h3 className="text-base font-semibold text-[#172B3A]">Book Category Distribution</h3>
            <p className="text-xs text-[#828782]">Physical copies allocated across academic disciplines</p>
          </div>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.categoryDistribution}
                  dataKey="copies"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={86}
                  paddingAngle={2}
                >
                  {data.categoryDistribution.map((entry, idx) => (
                    <Cell key={entry.category} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E5E3DC',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Secondary Charts Row: Most Borrowed Books + Most Active Students */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-md border border-[#E5E3DC] bg-white p-5">
          <h3 className="text-base font-semibold text-[#172B3A]">Most Borrowed Books</h3>
          <p className="text-xs text-[#828782]">Cumulative checkouts by catalog title</p>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.mostBorrowedBooks}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E3DC" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#5C615D' }} />
                <YAxis
                  dataKey="title"
                  type="category"
                  width={168}
                  interval={0}
                  tick={(props: { x?: string | number; y?: string | number; payload?: { value?: string | number } }) => {
                    const label = String(props.payload?.value ?? '');
                    const truncated = label.length > 22 ? `${label.slice(0, 21).trimEnd()}…` : label;
                    return (
                      <text
                        x={Number(props.x ?? 0) - 6}
                        y={Number(props.y ?? 0)}
                        dy={4}
                        textAnchor="end"
                        fill="#262B2D"
                        fontSize={11}
                      >
                        {truncated}
                      </text>
                    );
                  }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E5E3DC',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="borrowCount" name="Total Loans" fill="#172B3A" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-md border border-[#E5E3DC] bg-white p-5">
          <h3 className="text-base font-semibold text-[#172B3A]">Most Active Students</h3>
          <p className="text-xs text-[#828782]">Top borrowers across Indian university programmes</p>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.mostActiveStudents}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E3DC" vertical={false} />
                <XAxis
                  dataKey="studentName"
                  tick={{ fontSize: 11, fill: '#262B2D' }}
                  tickFormatter={(v: string) => v.split(' ')[0]}
                />
                <YAxis tick={{ fontSize: 11, fill: '#5C615D' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E5E3DC',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="borrowCount" name="Books Borrowed" fill="#55796F" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Operational Tables Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Borrowing Activity */}
        <section className="rounded-md border border-[#E5E3DC] bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E5E3DC] px-5 py-3.5">
            <h3 className="text-sm font-semibold text-[#172B3A]">Recent Borrowing Activity</h3>
            <Link
              to="/admin/circulation"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#55796F] hover:text-[#172B3A]"
            >
              <span>All Loans</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E3DC] bg-[#F5F4EF]/70 text-[#5C615D]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Book &amp; Copy</th>
                  <th className="px-4 py-2.5 font-semibold">Student</th>
                  <th className="px-4 py-2.5 font-semibold">Due Date</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E3DC]">
                {data.recentBorrowing.map((loan) => (
                  <tr key={loan.id} className="hover:bg-[#F5F4EF]/40">
                    <td className="px-4 py-2.5">
                      <p className="font-medium text-[#262B2D] truncate max-w-[180px]">{loan.bookTitle}</p>
                      <p className="font-mono text-[11px] text-[#828782]">{loan.accessionNumber}</p>
                    </td>
                    <td className="px-4 py-2.5">
                      <p className="text-[#262B2D]">{loan.studentName}</p>
                      <p className="font-mono text-[11px] text-[#828782]">{loan.studentId}</p>
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-[#5C615D]">
                      {formatDate(loan.dueDate)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <StatusBadge status={loan.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Upcoming & Overdue Books */}
        <section className="rounded-md border border-[#E5E3DC] bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E5E3DC] px-5 py-3.5">
            <h3 className="text-sm font-semibold text-[#172B3A]">Overdue &amp; Upcoming Due Books</h3>
            <Link
              to="/admin/fines"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#55796F] hover:text-[#172B3A]"
            >
              <span>Fine Ledger</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E3DC] bg-[#F5F4EF]/70 text-[#5C615D]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Student</th>
                  <th className="px-4 py-2.5 font-semibold">Title</th>
                  <th className="px-4 py-2.5 font-semibold">Due Date</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Accrued Fine</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E3DC]">
                {data.upcomingOverdue.map((loan) => (
                  <tr key={loan.id} className="hover:bg-[#F5F4EF]/40">
                    <td className="px-4 py-2.5 font-medium text-[#262B2D]">{loan.studentName}</td>
                    <td className="px-4 py-2.5 truncate max-w-[175px] text-[#5C615D]">
                      {loan.bookTitle}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums">
                      <span className={loan.status === 'OVERDUE' ? 'font-semibold text-[#B6534C]' : 'text-[#5C615D]'}>
                        {formatDate(loan.dueDate)}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {loan.accruedFine > 0 ? (
                        <span className="font-semibold text-[#B6534C]">
                          {formatCurrency(loan.accruedFine)}
                        </span>
                      ) : (
                        <span className="text-[#828782]">{formatCurrency(0)}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Latest Reservations */}
        <section className="rounded-md border border-[#E5E3DC] bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E5E3DC] px-5 py-3.5">
            <h3 className="text-sm font-semibold text-[#172B3A]">Latest Reservation Queue</h3>
            <Link
              to="/admin/reservations"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#55796F] hover:text-[#172B3A]"
            >
              <span>Manage Queue</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E3DC] bg-[#F5F4EF]/70 text-[#5C615D]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Book Title</th>
                  <th className="px-4 py-2.5 font-semibold">Student</th>
                  <th className="px-4 py-2.5 font-semibold text-center">Position</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E3DC]">
                {data.latestReservations.map((res) => (
                  <tr key={res.id} className="hover:bg-[#F5F4EF]/40">
                    <td className="px-4 py-2.5 font-medium text-[#262B2D] truncate max-w-[180px]">
                      {res.bookTitle}
                    </td>
                    <td className="px-4 py-2.5 text-[#5C615D]">{res.studentName}</td>
                    <td className="px-4 py-2.5 text-center font-mono tabular-nums">
                      {res.queuePosition ? `#${res.queuePosition}` : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <StatusBadge status={res.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Latest Maintenance Reports */}
        <section className="rounded-md border border-[#E5E3DC] bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E5E3DC] px-5 py-3.5">
            <h3 className="text-sm font-semibold text-[#172B3A]">Latest Maintenance Reports</h3>
            <Link
              to="/admin/maintenance"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#55796F] hover:text-[#172B3A]"
            >
              <span>Maintenance Log</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E3DC] bg-[#F5F4EF]/70 text-[#5C615D]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Copy &amp; Title</th>
                  <th className="px-4 py-2.5 font-semibold">Issue</th>
                  <th className="px-4 py-2.5 font-semibold">Reported</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E3DC]">
                {data.latestMaintenance.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[#F5F4EF]/40">
                    <td className="px-4 py-2.5">
                      <p className="font-medium text-[#262B2D] truncate max-w-[175px]">
                        {rec.bookTitle}
                      </p>
                      <p className="font-mono text-[11px] text-[#828782]">{rec.accessionNumber}</p>
                    </td>
                    <td className="px-4 py-2.5 text-[#5C615D]">
                      {rec.issueType.replace(/_/g, ' ')}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-[#5C615D]">
                      {formatDate(rec.reportDate)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <StatusBadge status={rec.status} />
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
