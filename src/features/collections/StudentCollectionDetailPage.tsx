import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Clock, MapPin } from 'lucide-react';
import type { ReadingCollection } from '../../types/domain';
import { facultyApi } from '../../services/facultyApi';
import { reservationApi } from '../../services/reservationApi';
import { LoadingSkeleton } from '../../components/feedback/LoadingSkeleton';
import { ErrorState } from '../../components/feedback/ErrorState';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { useToast } from '../../components/feedback/ToastProvider';
import { formatDate } from '../../utils/libraryRules';

export function StudentCollectionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { notify } = useToast();
  const [collection, setCollection] = useState<ReadingCollection | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reservingBookId, setReservingBookId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await facultyApi.getStudentCollection(id);
      setCollection(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reading collection.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleReserve = async (bookId: string, title: string) => {
    setReservingBookId(bookId);
    try {
      const res = await reservationApi.joinQueue(bookId);
      notify({
        title: 'Added to FIFO waiting queue',
        description: `Queued at position #${res.queuePosition} for "${title}".`,
        variant: 'success',
      });
      await load();
    } catch (err) {
      notify({
        title: 'Reservation notice',
        description: err instanceof Error ? err.message : 'Could not join waitlist.',
        variant: 'error',
      });
    } finally {
      setReservingBookId(null);
    }
  };

  if (loading) return <LoadingSkeleton variant="dashboard" />;
  if (error || !collection) {
    return <ErrorState message={error || 'Reading collection not found.'} onRetry={load} />;
  }

  return (
    <div className="space-y-6">
      <Link
        to="/student/collections"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C615D] hover:text-[#172B3A]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Back to Course Reading Collections</span>
      </Link>

      <section className="rounded-md border border-[#E5E3DC] bg-white p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-[#E8EFEA] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#172B3A]">
            {collection.courseCode} · {collection.courseTitle}
          </span>
          <span className="text-xs text-[#828782]">
            Semester {collection.semester} · Academic Year {collection.academicYear}
          </span>
        </div>
        <h2 className="mt-2.5 text-2xl font-bold text-[#172B3A]">{collection.title}</h2>
        <p className="mt-1 text-xs font-medium text-[#55796F]">
          {collection.departmentName} · {collection.programmeName} · Curated by {collection.facultyName}
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#5C615D]">
          {collection.description}
        </p>
        <p className="mt-3 text-xs text-[#828782]">
          Subject Focus: <span className="text-[#262B2D]">{collection.subjectName}</span> · Last
          updated {formatDate(collection.updatedAt)}
        </p>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-[#172B3A]">
          Prescribed &amp; Recommended Library Books ({collection.items.length})
        </h3>

        <div className="space-y-3">
          {collection.items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-start justify-between gap-4 rounded-md border border-[#E5E3DC] bg-white p-5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={item.category} />
                  <span className="font-mono text-xs text-[#828782]">ISBN {item.bookIsbn}</span>
                </div>
                <h4 className="mt-2 text-base font-semibold text-[#172B3A]">{item.bookTitle}</h4>
                <p className="mt-0.5 text-xs text-[#5C615D]">{item.bookAuthor}</p>
                <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#5C615D]">
                  <MapPin className="h-3.5 w-3.5 text-[#55796F]" aria-hidden="true" />
                  <span>Shelf Location: {item.shelfLocation}</span>
                </p>
                {item.facultyNotes && (
                  <p className="mt-2 rounded bg-[#F5F4EF] px-3 py-2 text-xs text-[#262B2D]">
                    <strong className="text-[#172B3A]">Faculty Note:</strong> {item.facultyNotes}
                  </p>
                )}
              </div>

              <div className="flex flex-col items-end gap-2.5">
                <div className="text-right tabular-nums">
                  <span
                    className={`inline-block rounded px-2.5 py-1 text-xs font-semibold ${
                      item.availableCopies > 0
                        ? 'bg-[#E8EFEA] text-[#2D4F46]'
                        : 'bg-[#FBF3E8] text-[#8E5D28]'
                    }`}
                  >
                    {item.availableCopies > 0
                      ? `${item.availableCopies} of ${item.totalCopies} copies available`
                      : `All ${item.totalCopies} copies issued`}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/student/books/${item.bookId}`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DC] bg-white px-3 py-1.5 text-xs font-medium text-[#172B3A] hover:bg-[#F5F4EF]"
                  >
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>View Book Details</span>
                  </Link>
                  {item.availableCopies === 0 && (
                    <button
                      type="button"
                      disabled={reservingBookId === item.bookId}
                      onClick={() => handleReserve(item.bookId, item.bookTitle)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#55796F] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#46665D] disabled:opacity-50"
                    >
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{reservingBookId === item.bookId ? 'Joining...' : 'Join Waitlist'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
