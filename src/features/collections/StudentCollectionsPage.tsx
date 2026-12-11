import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpenCheck, Search } from 'lucide-react';
import type { ReadingCollection } from '../../types/domain';
import { facultyApi } from '../../services/facultyApi';
import { ACADEMIC_YEARS, DEPARTMENTS } from '../../utils/indiaConstants';
import { LoadingSkeleton } from '../../components/feedback/LoadingSkeleton';
import { ErrorState } from '../../components/feedback/ErrorState';
import { EmptyState } from '../../components/feedback/EmptyState';
import { formatDate } from '../../utils/libraryRules';

export function StudentCollectionsPage() {
  const [collections, setCollections] = useState<ReadingCollection[]>([]);
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('ALL');
  const [semester, setSemester] = useState('ALL');
  const [academicYear, setAcademicYear] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await facultyApi.listStudentCollections({
        search: search.trim() || undefined,
        department,
        semester,
        academicYear,
      });
      setCollections(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load course reading collections.');
    } finally {
      setLoading(false);
    }
  }, [search, department, semester, academicYear]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#172B3A]">Course-Based Reading Collections</h2>
        <p className="mt-0.5 text-sm text-[#828782]">
          Browse faculty-curated textbooks, recommended readings, and reference volumes organized by
          Indian university department, course, and semester.
        </p>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-md border border-[#E5E3DC] bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#828782]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search course, faculty, title..."
            aria-label="Search reading collections"
            className="w-full rounded-md border border-[#E5E3DC] bg-white py-2 pl-9 pr-3 text-sm text-[#262B2D] focus:border-[#172B3A] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by department"
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="rounded-md border border-[#E5E3DC] bg-white px-3 py-2 text-sm text-[#262B2D]"
        >
          <option value="ALL">All Departments</option>
          {DEPARTMENTS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by semester"
          value={semester}
          onChange={(e) => setSemester(e.target.value)}
          className="rounded-md border border-[#E5E3DC] bg-white px-3 py-2 text-sm text-[#262B2D]"
        >
          <option value="ALL">All Semesters</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
            <option key={s} value={String(s)}>
              Semester {s}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by academic year"
          value={academicYear}
          onChange={(e) => setAcademicYear(e.target.value)}
          className="rounded-md border border-[#E5E3DC] bg-white px-3 py-2 text-sm text-[#262B2D]"
        >
          <option value="ALL">All Academic Years</option>
          {ACADEMIC_YEARS.map((ay) => (
            <option key={ay} value={ay}>
              AY {ay}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSkeleton variant="cards" rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : collections.length === 0 ? (
        <EmptyState
          icon={BookOpenCheck}
          title="No matching course reading lists"
          description="Try broadening your department, semester, or search filters."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {collections.map((col) => {
            const requiredCount = col.items.filter((i) => i.category === 'REQUIRED_READING').length;
            const availableCount = col.items.filter((i) => i.availableCopies > 0).length;
            return (
              <div
                key={col.id}
                className="flex flex-col justify-between rounded-md border border-[#E5E3DC] bg-white p-6"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded bg-[#E8EFEA] px-2 py-0.5 font-mono text-xs font-semibold text-[#172B3A]">
                      {col.courseCode} · {col.courseTitle}
                    </span>
                    <span className="text-xs text-[#828782]">
                      Sem {col.semester} · AY {col.academicYear}
                    </span>
                  </div>

                  <h3 className="mt-3 text-base font-semibold text-[#172B3A]">{col.title}</h3>
                  <p className="mt-1 text-xs text-[#55796F] font-medium">
                    {col.departmentName} · Curated by {col.facultyName}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-[#5C615D]">{col.description}</p>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E3DC] pt-4">
                  <div className="text-xs text-[#5C615D] tabular-nums">
                    <span className="font-semibold text-[#172B3A]">{col.items.length} books</span>
                    {' · '}
                    <span>{requiredCount} required</span>
                    {' · '}
                    <span className="text-[#55796F]">{availableCount} in stock</span>
                    <p className="mt-0.5 text-[11px] text-[#828782]">
                      Updated {formatDate(col.updatedAt)}
                    </p>
                  </div>

                  <Link
                    to={`/student/collections/${col.id}`}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#172B3A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E384B] whitespace-nowrap"
                  >
                    <span>Open Reading List</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
