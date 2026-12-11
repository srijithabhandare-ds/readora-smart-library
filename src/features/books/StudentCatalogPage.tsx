import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, BookOpen } from 'lucide-react';
import type { Book, PageResponse } from '../../types/domain';
import { bookApi } from '../../services/bookApi';
import { BOOK_CATEGORIES } from '../../utils/indiaConstants';
import { SearchBar } from '../../components/forms/SearchBar';
import { BookCover } from '../../components/books/BookCover';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { LoadingSkeleton } from '../../components/feedback/LoadingSkeleton';
import { EmptyState } from '../../components/feedback/EmptyState';
import { ErrorState } from '../../components/feedback/ErrorState';
import { Pagination } from '../../components/tables/Pagination';

interface StudentCatalogPageProps {
  isFacultyView?: boolean;
}

export function StudentCatalogPage({ isFacultyView = false }: StudentCatalogPageProps) {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState('ALL');
  const [availability, setAvailability] = useState('ALL');
  const [sortBy, setSortBy] = useState('title');
  const [page, setPage] = useState(0);
  const pageSize = 6;

  const [result, setResult] = useState<PageResponse<Book> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await bookApi.listCatalog(
          { search, category, availability, sortBy, sortDir: sortBy === 'publicationYear' ? 'desc' : 'asc', page, size: pageSize },
          signal
        );
        setResult(res);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Unable to load library catalog.');
      } finally {
        setLoading(false);
      }
    },
    [search, category, availability, sortBy, page]
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#172B3A]">
          {isFacultyView ? 'University Library Catalog (Faculty Reference)' : 'Digital Library Catalog'}
        </h2>
        <p className="mt-0.5 text-sm text-[#828782]">
          {isFacultyView
            ? 'Verify textbook holdings, ISBNs, and shelf availability before linking books to your course reading collections.'
            : 'Browse academic monographs, textbooks, and reference editions across university holdings.'}
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-3 rounded-md border border-[#E5E3DC] bg-white p-4">
        <SearchBar
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(0);
          }}
          placeholder="Search by title, author, or ISBN..."
          ariaLabel="Search library catalog"
          className="w-full sm:w-80"
        />

        <select
          aria-label="Filter catalog by category"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(0);
          }}
          className="rounded-md border border-[#E5E3DC] bg-white px-3 py-2 text-sm text-[#262B2D]"
        >
          <option value="ALL">All Categories</option>
          {BOOK_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter catalog by availability"
          value={availability}
          onChange={(e) => {
            setAvailability(e.target.value);
            setPage(0);
          }}
          className="rounded-md border border-[#E5E3DC] bg-white px-3 py-2 text-sm text-[#262B2D]"
        >
          <option value="ALL">All Availability</option>
          <option value="AVAILABLE">Available on Shelf</option>
          <option value="WAITLIST">Waitlist Queue Only</option>
        </select>

        <select
          aria-label="Sort catalog"
          value={sortBy}
          onChange={(e) => {
            setSortBy(e.target.value);
            setPage(0);
          }}
          className="rounded-md border border-[#E5E3DC] bg-white px-3 py-2 text-sm text-[#262B2D]"
        >
          <option value="title">Sort: Title (A–Z)</option>
          <option value="author">Sort: Author (A–Z)</option>
          <option value="publicationYear">Sort: Publication Year</option>
          <option value="availableCopies">Sort: Availability</option>
        </select>
      </div>

      {loading ? (
        <LoadingSkeleton variant="cards" rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => load()} />
      ) : !result || result.content.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No books match your search"
          description="Try broadening your search terms or clearing active category filters."
        />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {result.content.map((book) => (
              <article
                key={book.id}
                className="flex gap-4 rounded-md border border-[#E5E3DC] bg-white p-5 transition-colors hover:border-[#172B3A]/40"
              >
                <BookCover
                  title={book.title}
                  author={book.author}
                  category={book.category}
                  coverImageUrl={book.coverImageUrl}
                  size="md"
                />
                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#828782]">
                      <span className="font-medium text-[#55796F]">{book.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{book.publicationYear}</span>
                      {isFacultyView && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[11px]">{book.isbn}</span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-1 text-base font-bold text-[#172B3A] leading-snug line-clamp-2">
                      {isFacultyView ? (
                        <span>{book.title}</span>
                      ) : (
                        <Link to={`/student/books/${book.id}`} className="hover:underline">
                          {book.title}
                        </Link>
                      )}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#5C615D] truncate">{book.author}</p>
                    <p className="mt-2 text-xs leading-relaxed text-[#5C615D] line-clamp-2">
                      {book.description}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E3DC] pt-3">
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        status={book.availableCopies > 0 ? 'AVAILABLE' : 'WAITING'}
                        label={
                          book.availableCopies > 0
                            ? `${book.availableCopies} of ${book.totalCopies} Available`
                            : `Waitlist (${book.waitingQueueCount})`
                        }
                      />
                    </div>
                    <Link
                      to={isFacultyView ? '/faculty/collections' : `/student/books/${book.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#172B3A] hover:text-[#55796F] whitespace-nowrap"
                    >
                      <span>{isFacultyView ? 'Curate in Collections' : 'View Details'}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <div className="overflow-hidden rounded-md border border-[#E5E3DC] bg-white">
            <Pagination
              page={result.page}
              totalPages={result.totalPages}
              totalElements={result.totalElements}
              pageSize={pageSize}
              onPageChange={setPage}
            />
          </div>
        </div>
      )}
    </div>
  );
}
