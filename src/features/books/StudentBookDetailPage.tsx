import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, MapPin } from 'lucide-react';
import type { Book, Reservation } from '../../types/domain';
import { bookApi } from '../../services/bookApi';
import { reservationApi } from '../../services/reservationApi';
import { BookCover } from '../../components/books/BookCover';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { LoadingSkeleton } from '../../components/feedback/LoadingSkeleton';
import { ErrorState } from '../../components/feedback/ErrorState';
import { useToast } from '../../components/feedback/ToastProvider';

export function StudentBookDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { notify } = useToast();

  const [book, setBook] = useState<Book | null>(null);
  const [myReservations, setMyReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [b, myRes] = await Promise.all([bookApi.getById(id), reservationApi.listMine()]);
      setBook(b);
      setMyReservations(myRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load book details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const existingActiveReservation = myReservations.find(
    (r) =>
      r.bookId === id && (r.status === 'WAITING' || r.status === 'READY_FOR_PICKUP')
  );

  const handleJoinQueue = async () => {
    if (!book) return;
    setJoining(true);
    try {
      const created = await reservationApi.joinQueue(book.id);
      notify({
        title: 'Added to reservation queue',
        description: `You are now #${created.queuePosition} in the FIFO waitlist for "${book.title}".`,
        variant: 'success',
      });
      await load();
    } catch (err) {
      notify({
        title: 'Reservation unavailable',
        description: err instanceof Error ? err.message : 'Could not join queue.',
        variant: 'error',
      });
    } finally {
      setJoining(false);
    }
  };

  if (loading) return <LoadingSkeleton variant="dashboard" />;
  if (error || !book) return <ErrorState message={error || 'Book not found.'} onRetry={load} />;

  const availableLocations = Array.from(
    new Set(
      (book.copies ?? [])
        .filter((c) => c.status === 'AVAILABLE')
        .map((c) => c.shelfLocation)
    )
  );

  return (
    <div className="space-y-6">
      <Link
        to="/student/catalog"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C615D] hover:text-[#172B3A]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Catalog</span>
      </Link>

      <section className="rounded-md border border-[#E5E3DC] bg-white p-6 sm:p-8">
        <div className="flex flex-col gap-7 md:flex-row">
          <BookCover
            title={book.title}
            author={book.author}
            category={book.category}
            coverImageUrl={book.coverImageUrl}
            size="lg"
          />

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#828782]">
              <span className="font-medium text-[#55796F]">{book.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">ISBN {book.isbn}</span>
              <span aria-hidden="true">·</span>
              <span>{book.publisher} ({book.publicationYear})</span>
            </div>

            <h2 className="mt-2 text-2xl font-bold text-[#172B3A] sm:text-3xl">{book.title}</h2>
            <p className="mt-1 text-sm text-[#5C615D]">By {book.author}</p>

            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#262B2D]">
              {book.description}
            </p>

            {/* Availability & Action Box */}
            <div className="mt-6 rounded-md border border-[#E5E3DC] bg-[#F5F4EF]/65 p-5">
              {book.availableCopies > 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#55796F]" />
                      <p className="text-sm font-semibold text-[#172B3A]">
                        {book.availableCopies} of {book.totalCopies} physical copies available on
                        shelf
                      </p>
                    </div>
                    {availableLocations.length > 0 && (
                      <p className="flex items-center gap-1.5 text-xs text-[#5C615D]">
                        <MapPin className="h-3.5 w-3.5 text-[#828782]" />
                        <span>Location: {availableLocations.join(' / ')}</span>
                      </p>
                    )}
                    <p className="text-xs text-[#828782]">
                      Bring any available copy listed below to the Main Circulation Desk with your
                      Student ID to issue a standard loan.
                    </p>
                  </div>
                  <StatusBadge status="AVAILABLE" label="Ready to Borrow" />
                </div>
              ) : existingActiveReservation ? (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#172B3A]">
                      {existingActiveReservation.status === 'READY_FOR_PICKUP'
                        ? `Your reserved copy (${existingActiveReservation.allocatedAccessionNumber}) is ready for pickup`
                        : `You are currently #${existingActiveReservation.queuePosition} in the waiting queue`}
                    </p>
                    <p className="mt-1 text-xs text-[#5C615D]">
                      Manage or cancel this reservation from your Reservations dashboard.
                    </p>
                  </div>
                  <Link
                    to="/student/reservations"
                    className="rounded-md border border-[#172B3A] bg-white px-4 py-2 text-xs font-medium text-[#172B3A] hover:bg-[#F5F4EF]"
                  >
                    View My Reservations
                  </Link>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-[#C18A53]" />
                      <p className="text-sm font-semibold text-[#172B3A]">
                        All physical copies are currently checked out or in maintenance
                      </p>
                    </div>
                    <p className="mt-1 text-xs text-[#5C615D]">
                      Current waiting queue: <strong className="tabular-nums">{book.waitingQueueCount}</strong>{' '}
                      student(s). Copies allocate strictly in FIFO order upon return.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleJoinQueue}
                    disabled={joining}
                    className="rounded-md bg-[#172B3A] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#1E384B] disabled:opacity-60 whitespace-nowrap"
                  >
                    {joining ? 'Joining Queue...' : 'Join Waiting Queue'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Holdings & Shelf Locations */}
      <section className="overflow-hidden rounded-md border border-[#E5E3DC] bg-white">
        <div className="border-b border-[#E5E3DC] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#172B3A]">Library Holdings &amp; Shelf Locations</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E3DC] bg-[#F5F4EF]/70 text-[#5C615D]">
              <tr>
                <th className="px-4 py-3 font-semibold">Accession Number</th>
                <th className="px-4 py-3 font-semibold">Shelf Location</th>
                <th className="px-4 py-3 font-semibold">Condition</th>
                <th className="px-4 py-3 font-semibold text-right">Availability</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E3DC]">
              {(book.copies ?? []).map((copy) => (
                <tr key={copy.id}>
                  <td className="px-4 py-3 font-mono font-medium text-[#172B3A]">
                    {copy.accessionNumber}
                  </td>
                  <td className="px-4 py-3 text-[#262B2D]">{copy.shelfLocation}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={copy.condition} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <StatusBadge status={copy.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
