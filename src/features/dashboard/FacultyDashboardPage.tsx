import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookMarked, BookOpenCheck, FileEdit, GraduationCap } from 'lucide-react';
import type { FacultyDashboardData } from '../../types/domain';
import { facultyApi } from '../../services/facultyApi';
import { KpiCard } from '../../components/cards/KpiCard';
import { LoadingSkeleton } from '../../components/feedback/LoadingSkeleton';
import { ErrorState } from '../../components/feedback/ErrorState';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { formatDate, formatIndianNumber } from '../../utils/libraryRules';

export function FacultyDashboardPage() {
  const [data, setData] = useState<FacultyDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await facultyApi.getDashboard();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load faculty dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingSkeleton variant="dashboard" />;
  if (error || !data) return <ErrorState message={error || 'Faculty data unavailable.'} onRetry={load} />;

  return (
    <div className="space-y-6">
      <section className="rounded-md border border-[#E5E3DC] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[#55796F]">
              {data.faculty.department} · {data.faculty.designation}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-[#172B3A]">
              Welcome, {data.faculty.fullName}
            </h2>
            <p className="mt-1 text-sm text-[#5C615D]">
              Faculty ID <span className="font-mono text-[#172B3A]">{data.faculty.facultyId}</span> ·
              Curate semester reading collections and prescribed references for your assigned courses.
            </p>
          </div>
          <Link
            to="/faculty/collections"
            className="inline-flex items-center gap-2 rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B] whitespace-nowrap"
          >
            <span>Manage Reading Collections</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Assigned Courses"
          value={formatIndianNumber(data.stats.assignedCoursesCount)}
          helper="Academic Year 2026-27"
          icon={<GraduationCap className="h-4 w-4" />}
        />
        <KpiCard
          label="Published Lists"
          value={formatIndianNumber(data.stats.publishedCollectionsCount)}
          helper="Visible to enrolled students"
          accent="sage"
          icon={<BookOpenCheck className="h-4 w-4" />}
        />
        <KpiCard
          label="Draft Lists"
          value={formatIndianNumber(data.stats.draftCollectionsCount)}
          helper="Pending faculty publication"
          accent={data.stats.draftCollectionsCount > 0 ? 'amber' : 'navy'}
          icon={<FileEdit className="h-4 w-4" />}
        />
        <KpiCard
          label="Curated Titles"
          value={formatIndianNumber(data.stats.totalCuratedBooks)}
          helper={`${data.stats.requiredBooksCount} required · ${data.stats.recommendedBooksCount} recommended`}
          icon={<BookMarked className="h-4 w-4" />}
        />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-md border border-[#E5E3DC] bg-white lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#E5E3DC] px-5 py-4">
            <h3 className="text-sm font-semibold text-[#172B3A]">Assigned Courses</h3>
            <Link to="/faculty/courses" className="text-xs font-medium text-[#55796F] hover:underline">
              View All
            </Link>
          </div>
          <div className="divide-y divide-[#E5E3DC]">
            {data.assignedCourses.map((course) => (
              <div key={course.id} className="px-5 py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[#55796F]">{course.code}</span>
                  <span className="text-xs text-[#828782]">
                    Sem {course.semester} · AY {course.academicYear}
                  </span>
                </div>
                <p className="mt-1 text-sm font-semibold text-[#172B3A]">{course.title}</p>
                <p className="mt-0.5 text-xs text-[#5C615D]">{course.programmeName}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-md border border-[#E5E3DC] bg-white lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#E5E3DC] px-5 py-4">
            <h3 className="text-sm font-semibold text-[#172B3A]">My Reading Collections</h3>
            <Link
              to="/faculty/collections"
              className="text-xs font-medium text-[#55796F] hover:underline"
            >
              Create / Edit Lists
            </Link>
          </div>
          <div className="divide-y divide-[#E5E3DC]">
            {data.collections.map((col) => (
              <div key={col.id} className="px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#172B3A]">{col.title}</p>
                    <p className="mt-0.5 text-xs text-[#5C615D]">
                      {col.courseCode} · {col.courseTitle} · Semester {col.semester} ({col.academicYear})
                    </p>
                  </div>
                  <StatusBadge status={col.status} />
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#828782]">
                  <span>
                    {col.items.length} curated title{col.items.length === 1 ? '' : 's'}
                  </span>
                  <span>Updated {formatDate(col.updatedAt)}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
