import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Edit3, Plus } from 'lucide-react';
import type { Book, BookCopy, CopyCondition, CopyStatus } from '../../types/domain';
import { bookApi } from '../../services/bookApi';
import { BOOK_CATEGORIES } from '../../utils/indiaConstants';
import { BookCover } from '../../components/books/BookCover';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { LoadingSkeleton } from '../../components/feedback/LoadingSkeleton';
import { ErrorState } from '../../components/feedback/ErrorState';
import { Modal } from '../../components/dialogs/Modal';
import { FormField, INPUT_CLASS } from '../../components/forms/FormField';
import { useToast } from '../../components/feedback/ToastProvider';
import { formatDate } from '../../utils/libraryRules';

export function AdminBookDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { notify } = useToast();

  const [book, setBook] = useState<Book | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit book modal
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    title: '',
    author: '',
    publisher: '',
    category: '',
    publicationYear: 2024,
    description: '',
  });
  const [savingBook, setSavingBook] = useState(false);

  // Add physical copy modal
  const [addCopyOpen, setAddCopyOpen] = useState(false);
  const [newCopy, setNewCopy] = useState<{
    accessionNumber: string;
    condition: CopyCondition;
    shelfLocation: string;
  }>({
    accessionNumber: '',
    condition: 'EXCELLENT',
    shelfLocation: 'North Wing · Aisle 2 · Shelf B',
  });
  const [savingCopy, setSavingCopy] = useState(false);

  // Edit copy modal
  const [editingCopy, setEditingCopy] = useState<BookCopy | null>(null);
  const [copyPatch, setCopyPatch] = useState<{
    condition: CopyCondition;
    status: CopyStatus;
    shelfLocation: string;
  }>({ condition: 'GOOD', status: 'AVAILABLE', shelfLocation: '' });

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const b = await bookApi.getById(id);
      setBook(b);
      setEditForm({
        title: b.title,
        author: b.author,
        publisher: b.publisher,
        category: b.category,
        publicationYear: b.publicationYear,
        description: b.description,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load book details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!book) return;
    setSavingBook(true);
    try {
      await bookApi.update(book.id, editForm);
      notify({ title: 'Book details updated', variant: 'success' });
      setEditOpen(false);
      load();
    } catch (err) {
      notify({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Could not save changes.',
        variant: 'error',
      });
    } finally {
      setSavingBook(false);
    }
  };

  const handleAddCopy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!book || !newCopy.accessionNumber.trim()) return;
    setSavingCopy(true);
    try {
      await bookApi.addCopy(book.id, newCopy);
      notify({
        title: 'Physical copy added',
        description: `Accession ${newCopy.accessionNumber.toUpperCase()} added to inventory.`,
        variant: 'success',
      });
      setAddCopyOpen(false);
      setNewCopy({ accessionNumber: '', condition: 'EXCELLENT', shelfLocation: newCopy.shelfLocation });
      load();
    } catch (err) {
      notify({
        title: 'Unable to add copy',
        description: err instanceof Error ? err.message : 'Failed to register copy.',
        variant: 'error',
      });
    } finally {
      setSavingCopy(false);
    }
  };

  const handleUpdateCopy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCopy) return;
    setSavingCopy(true);
    try {
      await bookApi.updateCopy(editingCopy.id, copyPatch);
      notify({
        title: 'Physical copy updated',
        description: `Updated ${editingCopy.accessionNumber}.`,
        variant: 'success',
      });
      setEditingCopy(null);
      load();
    } catch (err) {
      notify({
        title: 'Update blocked',
        description: err instanceof Error ? err.message : 'Could not update copy.',
        variant: 'error',
      });
    } finally {
      setSavingCopy(false);
    }
  };

  if (loading) return <LoadingSkeleton variant="dashboard" />;
  if (error || !book) return <ErrorState message={error || 'Book not found.'} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/admin/books"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C615D] hover:text-[#172B3A]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Book Inventory</span>
        </Link>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DC] bg-white px-3.5 py-2 text-xs font-medium text-[#172B3A] hover:bg-[#F5F4EF]"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>Edit Metadata</span>
          </button>
          <button
            type="button"
            onClick={() => setAddCopyOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#172B3A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E384B]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Physical Copy</span>
          </button>
        </div>
      </div>

      {/* Book Overview */}
      <section className="rounded-md border border-[#E5E3DC] bg-white p-6">
        <div className="flex flex-col gap-6 sm:flex-row">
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
              <span>Published {book.publicationYear}</span>
            </div>
            <h2 className="mt-2 text-2xl font-bold text-[#172B3A]">{book.title}</h2>
            <p className="mt-1 text-sm text-[#5C615D]">
              By <span className="font-medium text-[#262B2D]">{book.author}</span> · {book.publisher}
            </p>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#262B2D]">
              {book.description}
            </p>

            <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-[#E5E3DC] pt-5 sm:grid-cols-4">
              <div>
                <dt className="text-xs text-[#828782]">Total Copies</dt>
                <dd className="mt-1 text-xl font-bold tabular-nums text-[#172B3A]">
                  {book.totalCopies}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#828782]">Available</dt>
                <dd className="mt-1 text-xl font-bold tabular-nums text-[#55796F]">
                  {book.availableCopies}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#828782]">Currently Issued</dt>
                <dd className="mt-1 text-xl font-bold tabular-nums text-[#262B2D]">
                  {book.issuedCopies}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#828782]">Waiting Queue</dt>
                <dd className="mt-1 text-xl font-bold tabular-nums text-[#C18A53]">
                  {book.waitingQueueCount}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* Physical Copies Table */}
      <section className="overflow-hidden rounded-md border border-[#E5E3DC] bg-white">
        <div className="flex items-center justify-between border-b border-[#E5E3DC] px-5 py-4">
          <div>
            <h3 className="text-base font-semibold text-[#172B3A]">Physical Book Copies</h3>
            <p className="text-xs text-[#828782]">
              Damaged, lost, or under-repair copies are automatically blocked from circulation.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E5E3DC] bg-[#F5F4EF]/80 text-xs font-semibold text-[#5C615D]">
              <tr>
                <th className="px-4 py-3">Accession Number</th>
                <th className="px-4 py-3">Shelf Location</th>
                <th className="px-4 py-3">Acquired</th>
                <th className="px-4 py-3">Condition</th>
                <th className="px-4 py-3">Availability Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E3DC]">
              {(book.copies ?? []).map((copy) => (
                <tr key={copy.id} className="hover:bg-[#F5F4EF]/50">
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#172B3A]">
                    {copy.accessionNumber}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#262B2D]">{copy.shelfLocation}</td>
                  <td className="px-4 py-3 text-xs tabular-nums text-[#828782]">
                    {formatDate(copy.acquiredDate)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={copy.condition} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={copy.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCopy(copy);
                        setCopyPatch({
                          condition: copy.condition,
                          status: copy.status,
                          shelfLocation: copy.shelfLocation,
                        });
                      }}
                      className="rounded border border-[#E5E3DC] bg-white px-2.5 py-1 text-xs font-medium text-[#172B3A] hover:bg-[#F5F4EF]"
                    >
                      Update Copy
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Edit Metadata Modal */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Book Metadata">
        <form onSubmit={handleSaveBook} className="space-y-4">
          <FormField id="ed-title" label="Title" required>
            <input
              id="ed-title"
              value={editForm.title}
              onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
              className={INPUT_CLASS}
              required
            />
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="ed-author" label="Author" required>
              <input
                id="ed-author"
                value={editForm.author}
                onChange={(e) => setEditForm({ ...editForm, author: e.target.value })}
                className={INPUT_CLASS}
                required
              />
            </FormField>
            <FormField id="ed-pub" label="Publisher" required>
              <input
                id="ed-pub"
                value={editForm.publisher}
                onChange={(e) => setEditForm({ ...editForm, publisher: e.target.value })}
                className={INPUT_CLASS}
                required
              />
            </FormField>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="ed-cat" label="Category" required>
              <select
                id="ed-cat"
                value={editForm.category}
                onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                className={INPUT_CLASS}
              >
                {BOOK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="ed-year" label="Publication Year" required>
              <input
                id="ed-year"
                type="number"
                value={editForm.publicationYear}
                onChange={(e) =>
                  setEditForm({ ...editForm, publicationYear: Number(e.target.value) })
                }
                className={INPUT_CLASS}
                required
              />
            </FormField>
          </div>
          <FormField id="ed-desc" label="Description" required>
            <textarea
              id="ed-desc"
              rows={3}
              value={editForm.description}
              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
              className={INPUT_CLASS}
              required
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="rounded-md border border-[#E5E3DC] px-4 py-2 text-sm font-medium text-[#262B2D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingBook}
              className="rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B] disabled:opacity-60"
            >
              {savingBook ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Physical Copy Modal */}
      <Modal
        open={addCopyOpen}
        onClose={() => setAddCopyOpen(false)}
        title="Register Physical Book Copy"
        description={`Adding a new accession copy under "${book.title}"`}
      >
        <form onSubmit={handleAddCopy} className="space-y-4">
          <FormField id="nc-acc" label="Accession Number" required>
            <input
              id="nc-acc"
              placeholder="ACC-CS-1099"
              value={newCopy.accessionNumber}
              onChange={(e) => setNewCopy({ ...newCopy, accessionNumber: e.target.value })}
              className={`${INPUT_CLASS} font-mono`}
              required
            />
          </FormField>
          <FormField id="nc-cond" label="Physical Condition" required>
            <select
              id="nc-cond"
              value={newCopy.condition}
              onChange={(e) =>
                setNewCopy({ ...newCopy, condition: e.target.value as CopyCondition })
              }
              className={INPUT_CLASS}
            >
              <option value="EXCELLENT">Excellent</option>
              <option value="GOOD">Good</option>
              <option value="FAIR">Fair</option>
              <option value="POOR">Poor</option>
              <option value="DAMAGED">Damaged (Not Issuable)</option>
            </select>
          </FormField>
          <FormField id="nc-shelf" label="Shelf Location" required>
            <input
              id="nc-shelf"
              value={newCopy.shelfLocation}
              onChange={(e) => setNewCopy({ ...newCopy, shelfLocation: e.target.value })}
              className={INPUT_CLASS}
              required
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddCopyOpen(false)}
              className="rounded-md border border-[#E5E3DC] px-4 py-2 text-sm font-medium text-[#262B2D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingCopy}
              className="rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B] disabled:opacity-60"
            >
              {savingCopy ? 'Adding...' : 'Add Copy'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Update Copy Modal */}
      <Modal
        open={Boolean(editingCopy)}
        onClose={() => setEditingCopy(null)}
        title={`Update Copy ${editingCopy?.accessionNumber ?? ''}`}
      >
        <form onSubmit={handleUpdateCopy} className="space-y-4">
          <FormField id="uc-status" label="Availability Status" required>
            <select
              id="uc-status"
              value={copyPatch.status}
              onChange={(e) => setCopyPatch({ ...copyPatch, status: e.target.value as CopyStatus })}
              className={INPUT_CLASS}
            >
              <option value="AVAILABLE">AVAILABLE</option>
              <option value="ISSUED">ISSUED</option>
              <option value="DAMAGED">DAMAGED</option>
              <option value="LOST">LOST</option>
              <option value="UNDER_REPAIR">UNDER_REPAIR</option>
            </select>
          </FormField>
          <FormField id="uc-cond" label="Physical Condition" required>
            <select
              id="uc-cond"
              value={copyPatch.condition}
              onChange={(e) =>
                setCopyPatch({ ...copyPatch, condition: e.target.value as CopyCondition })
              }
              className={INPUT_CLASS}
            >
              <option value="EXCELLENT">EXCELLENT</option>
              <option value="GOOD">GOOD</option>
              <option value="FAIR">FAIR</option>
              <option value="POOR">POOR</option>
              <option value="DAMAGED">DAMAGED</option>
            </select>
          </FormField>
          <FormField id="uc-shelf" label="Shelf Location" required>
            <input
              id="uc-shelf"
              value={copyPatch.shelfLocation}
              onChange={(e) => setCopyPatch({ ...copyPatch, shelfLocation: e.target.value })}
              className={INPUT_CLASS}
              required
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingCopy(null)}
              className="rounded-md border border-[#E5E3DC] px-4 py-2 text-sm font-medium text-[#262B2D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingCopy}
              className="rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B] disabled:opacity-60"
            >
              {savingCopy ? 'Saving...' : 'Save Copy'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
