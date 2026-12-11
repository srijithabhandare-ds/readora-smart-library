import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpenCheck, GraduationCap } from 'lucide-react';
import type { Course, ReadingCollection } from '../../types/domain';
import { facultyApi } from '../../services/facultyApi';
import { LoadingSkeleton } from '../../components/feedback/LoadingSkeleton';
import { ErrorState } from '../../components/feedback/ErrorState';
import { EmptyState } from '../../components/feedback/EmptyState';
import { StatusBadge } from '../../components/feedback/StatusBadge';

export function FacultyCoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [collections, setCollections] = useState<ReadingCollection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [c, cols] = await Promise.all([facultyApi.getCourses(), facultyApi.getCollections()]);
      setCourses(c);
      setCollections(cols);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load assigned courses.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingSkeleton variant="table" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#172B3A]">Assigned University Courses</h2>
          <p className="mt-0.5 text-sm text-[#828782]">
            Courses assigned to you by library &amp; academic administration for reading list curation.
          </p>
        </div>
        <Link
          to="/faculty/collections"
          className="inline-flex items-center gap-2 rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B]"
        >
          <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
          <span>Manage Reading Collections</span>
        </Link>
      </div>

      {courses.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No courses assigned yet"
          description="Contact your University Library Administrator to assign courses to your faculty profile."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {courses.map((course) => {
            const linked = collections.filter((c) => c.courseId === course.id);
            return (
              <div
                key={course.id}
                className="flex flex-col justify-between rounded-md border border-[#E5E3DC] bg-white p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-[#E8EFEA] px-2 py-0.5 font-mono text-xs font-semibold text-[#172B3A]">
                      {course.code}
                    </span>
                    <span className="text-xs text-[#828782]">
                      Semester {course.semester} · AY {course.academicYear}
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-[#172B3A]">{course.title}</h3>
                  <p className="mt-1 text-xs text-[#5C615D]">
                    {course.departmentName} · {course.programmeName}
                  </p>
                </div>

                <div className="mt-4 border-t border-[#E5E3DC] pt-3">
                  <p className="text-xs font-medium text-[#828782]">
                    Reading Collections ({linked.length})
                  </p>
                  {linked.length === 0 ? (
                    <p className="mt-1 text-xs text-[#828782]">
                      No reading list created for this course yet.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1.5">
                      {linked.map((col) => (
                        <li key={col.id} className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate font-medium text-[#262B2D]">{col.title}</span>
                          <StatusBadge status={col.status} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
