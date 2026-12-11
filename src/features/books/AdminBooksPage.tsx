import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Eye, Plus, Trash2 } from 'lucide-react';
import type { Book, PageResponse } from '../../types/domain';
import { bookApi } from '../../services/bookApi';
import { BOOK_CATEGORIES } from '../../utils/indiaConstants';
import { DataTable, type ColumnDef } from '../../components/tables/DataTable';
import { SearchBar } from '../../components/forms/SearchBar';
import { BookCover } from '../../components/books/BookCover';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { ErrorState } from '../../components/feedback/ErrorState';
import { ConfirmationDialog } from '../../components/dialogs/ConfirmationDialog';
import { useToast } from '../../components/feedback/ToastProvider';

export function AdminBooksPage() {
  const [searchParams] = useSearchParams();
  const { notify } = useToast();

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState('ALL');
  const [availability, setAvailability] = useState('ALL');
  const [sortBy, setSortBy] = useState('title');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(0);
  const pageSize = 8;

  const [result, setResult] = useState<PageResponse<Book> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Book | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadBooks = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await bookApi.listAdminBooks(
          { search, category, availability, sortBy, sortDir, page, size: pageSize },
          signal
        );
        setResult(res);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Unable to load catalog inventory.');
      } finally {
        setLoading(false);
      }
    },
    [search, category, availability, sortBy, sortDir, page]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadBooks(controller.signal);
    return () => controller.abort();
  }, [loadBooks]);

  const handleSort = (key: string) => {
    if (sortBy === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortDir('asc');
    }
    setPage(0);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await bookApi.remove(deleteTarget.id);
      notify({
        title: 'Book removed',
        description: `"${deleteTarget.title}" was deleted from the catalog.`,
        variant: 'success',
      });
      setDeleteTarget(null);
      loadBooks();
    } catch (err) {
      notify({
        title: 'Delete blocked',
        description: err instanceof Error ? err.message : 'Unable to delete book.',
        variant: 'error',
      });
    } finally {
      setDeleting(false);
    }
  };

  const columns: ColumnDef<Book>[] = [
    {
      key: 'title',
      header: 'Book Title & Author',
      sortable: true,
      render: (book) => (
        <div className="flex items-center gap-3 min-w-[240px]">
          <BookCover
            title={book.title}
            author={book.author}
            category={book.category}
            coverImageUrl={book.coverImageUrl}
            size="sm"
          />
          <div className="min-w-0">
            <Link
              to={`/admin/books/${book.id}`}
              className="font-semibold text-[#172B3A] hover:underline line-clamp-1"
            >
              {book.title}
            </Link>
            <p className="text-xs text-[#828782] truncate">{book.author}</p>
            <p className="font-mono text-[11px] text-[#828782]">ISBN {book.isbn}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      sortable: true,
      render: (book) => (
        <div className="text-xs">
          <p className="font-medium text-[#262B2D]">{book.category}</p>
          <p className="text-[#828782]">{book.publisher}</p>
        </div>
      ),
    },
    {
      key: 'publicationYear',
      header: 'Year',
      sortable: true,
      align: 'right',
      render: (book) => <span className="font-mono text-xs">{book.publicationYear}</span>,
    },
    {
      key: 'availableCopies',
      header: 'Copies (Avail / Total)',
      sortable: true,
      align: 'right',
      render: (book) => (
        <div className="font-mono text-xs tabular-nums">
          <span className={book.availableCopies > 0 ? 'font-semibold text-[#55796F]' : 'font-semibold text-[#B6534C]'}>
            {book.availableCopies}
          </span>
          <span className="text-[#828782]"> / {book.totalCopies}</span>
          {book.waitingQueueCount > 0 && (
            <p className="text-[11px] font-sans text-[#C18A53]">
              {book.waitingQueueCount} waiting
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'availability',
      header: 'Status',
      align: 'center',
      render: (book) => (
        <StatusBadge
          status={book.availableCopies > 0 ? 'AVAILABLE' : 'WAITING'}
          label={book.availableCopies > 0 ? 'In Stock' : 'Waitlist Only'}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (book) => (
        <div className="inline-flex items-center justify-end gap-1.5">
          <Link
            to={`/admin/books/${book.id}`}
            aria-label={`Manage ${book.title}`}
            className="inline-flex items-center gap-1 rounded border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#172B3A] hover:bg-[#F5F4EF] whitespace-nowrap"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Inspect</span>
          </Link>
          <button
            type="button"
            onClick={() => setDeleteTarget(book)}
            aria-label={`Delete ${book.title}`}
            className="rounded border border-[#E5E3DC] bg-white p-1.5 text-[#828782] hover:border-[#B6534C]/40 hover:bg-[#FBECEB] hover:text-[#B6534C]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172B3A]">Book Inventory &amp; Copy Catalog</h2>
          <p className="mt-0.5 text-sm text-[#828782]">
            Manage bibliographic titles separately from individual physical book copies.
          </p>
        </div>
        <Link
          to="/admin/books/add"
          className="inline-flex items-center gap-1.5 rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B] transition-colors whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add New Book</span>
        </Link>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center gap-3 rounded-md border border-[#E5E3DC] bg-white p-4">
        <SearchBar
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(0);
          }}
          placeholder="Search by title, author, ISBN, or publisher..."
          ariaLabel="Search books"
          className="w-full sm:w-80"
        />

        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(0);
          }}
          className="rounded-md border border-[#E5E3DC] bg-white px-3 py-2 text-sm text-[#262B2D] focus:border-[#172B3A] focus:outline-none"
        >
          <option value="ALL">All Categories</option>
          {BOOK_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by availability"
          value={availability}
          onChange={(e) => {
            setAvailability(e.target.value);
            setPage(0);
          }}
          className="rounded-md border border-[#E5E3DC] bg-white px-3 py-2 text-sm text-[#262B2D] focus:border-[#172B3A] focus:outline-none"
        >
          <option value="ALL">All Availability</option>
          <option value="AVAILABLE">Available Copies Only</option>
          <option value="WAITLIST">Waitlist Only (0 Available)</option>
        </select>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => loadBooks()} />
      ) : (
        <DataTable
          columns={columns}
          data={result?.content ?? []}
          rowKey={(b) => b.id}
          loading={loading}
          sortBy={sortBy}
          sortDir={sortDir}
          onSort={handleSort}
          page={result?.page ?? 0}
          totalPages={result?.totalPages ?? 1}
          totalElements={result?.totalElements ?? 0}
          pageSize={pageSize}
          onPageChange={setPage}
          emptyTitle="No books found"
          emptyDescription="No catalog entries match the active search or category filters."
        />
      )}

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Book Record"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.title}" and all associated unissued copies? Books with active loans cannot be deleted.`
            : ''
        }
        confirmLabel="Delete Book"
      />
    </div>
  );
}
