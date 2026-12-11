import React, { useCallback, useEffect, useState } from 'react';
import { BookPlus, CheckCircle2, EyeOff, Plus, Trash2 } from 'lucide-react';
import type {
  Book,
  CollectionStatus,
  Course,
  ReadingCategory,
  ReadingCollection,
} from '../../types/domain';
import { facultyApi } from '../../services/facultyApi';
import { bookApi } from '../../services/bookApi';
import { LoadingSkeleton } from '../../components/feedback/LoadingSkeleton';
import { ErrorState } from '../../components/feedback/ErrorState';
import { EmptyState } from '../../components/feedback/EmptyState';
import { StatusBadge } from '../../components/feedback/StatusBadge';
import { Modal } from '../../components/dialogs/Modal';
import { ConfirmationDialog } from '../../components/dialogs/ConfirmationDialog';
import { FormField, INPUT_CLASS } from '../../components/forms/FormField';
import { useToast } from '../../components/feedback/ToastProvider';
import { ACADEMIC_YEARS, READING_CATEGORY_OPTIONS } from '../../utils/indiaConstants';
import { formatDate } from '../../utils/libraryRules';

export function FacultyCollectionsPage() {
  const { notify } = useToast();
  const [collections, setCollections] = useState<ReadingCollection[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [catalogBooks, setCatalogBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create collection modal
  const [createOpen, setCreateOpen] = useState(false);
  const [formState, setFormState] = useState({
    title: '',
    courseId: '',
    subjectName: '',
    semester: 3,
    academicYear: ACADEMIC_YEARS[2] as string,
    description: '',
    status: 'PUBLISHED' as CollectionStatus,
  });

  // Add book to collection modal
  const [addBookTarget, setAddBookTarget] = useState<ReadingCollection | null>(null);
  const [selectedBookId, setSelectedBookId] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ReadingCategory>('REQUIRED_READING');
  const [facultyNotes, setFacultyNotes] = useState('');

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<ReadingCollection | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cols, crs, booksPage] = await Promise.all([
        facultyApi.getCollections(),
        facultyApi.getCourses(),
        bookApi.listCatalog({ page: 0, size: 50 }),
      ]);
      setCollections(cols);
      setCourses(crs);
      setCatalogBooks(booksPage.content);
      if (crs[0]) {
        setFormState((prev) => ({
          ...prev,
          courseId: prev.courseId || crs[0].id,
          semester: prev.courseId ? prev.semester : crs[0].semester,
        }));
      }
      if (booksPage.content[0]) {
        setSelectedBookId((prev) => prev || booksPage.content[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reading collections.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.title.trim() || !formState.courseId) return;
    setBusy(true);
    try {
      const created = await facultyApi.createCollection(formState);
      notify({
        title: 'Reading collection created',
        description: `"${created.title}" saved as ${created.status}.`,
        variant: 'success',
      });
      setCreateOpen(false);
      setFormState((prev) => ({ ...prev, title: '', subjectName: '', description: '' }));
      await load();
    } catch (err) {
      notify({
        title: 'Creation failed',
        description: err instanceof Error ? err.message : 'Could not create reading collection.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePublish = async (col: ReadingCollection) => {
    const nextStatus: CollectionStatus = col.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    try {
      await facultyApi.updateCollection(col.id, { status: nextStatus });
      notify({
        title: nextStatus === 'PUBLISHED' ? 'Collection published' : 'Moved to draft',
        description:
          nextStatus === 'PUBLISHED'
            ? `"${col.title}" is now discoverable by students.`
            : `"${col.title}" is hidden from student view.`,
        variant: 'success',
      });
      await load();
    } catch (err) {
      notify({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Could not update collection status.',
        variant: 'error',
      });
    }
  };

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addBookTarget || !selectedBookId) return;
    setBusy(true);
    try {
      await facultyApi.addBookToCollection(addBookTarget.id, {
        bookId: selectedBookId,
        category: selectedCategory,
        facultyNotes,
      });
      notify({
        title: 'Book added to collection',
        description: `Catalog title tagged as ${selectedCategory.replace(/_/g, ' ')}.`,
        variant: 'success',
      });
      setAddBookTarget(null);
      setFacultyNotes('');
      await load();
    } catch (err) {
      notify({
        title: 'Unable to add book',
        description: err instanceof Error ? err.message : 'Failed to link book.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveBook = async (collectionId: string, itemId: string) => {
    try {
      await facultyApi.removeBookFromCollection(collectionId, itemId);
      notify({ title: 'Book removed', description: 'Removed from reading list.', variant: 'info' });
      await load();
    } catch (err) {
      notify({
        title: 'Remove failed',
        description: err instanceof Error ? err.message : 'Could not remove book.',
        variant: 'error',
      });
    }
  };

  const handleDeleteCollection = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await facultyApi.deleteCollection(deleteTarget.id);
      notify({
        title: 'Reading collection deleted',
        description: `"${deleteTarget.title}" has been removed.`,
        variant: 'info',
      });
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify({
        title: 'Delete failed',
        description: err instanceof Error ? err.message : 'Could not delete collection.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingSkeleton variant="cards" rows={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172B3A]">My Course Reading Collections</h2>
          <p className="mt-0.5 text-sm text-[#828782]">
            Create, edit, publish, and manage syllabus-aligned book lists exclusively for your
            assigned courses.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          disabled={courses.length === 0}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#172B3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E384B] disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New Reading Collection</span>
        </button>
      </div>

      {collections.length === 0 ? (
        <EmptyState
          icon={Plus}
          title="No reading collections created yet"
          description="Create your first course reading collection to share required and recommended library titles with students."
        />
      ) : (
        <div className="space-y-5">
          {collections.map((col) => (
            <section
              key={col.id}
              className="rounded-md border border-[#E5E3DC] bg-white overflow-hidden"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5E3DC] px-5 py-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[#E8EFEA] px-2 py-0.5 font-mono text-xs font-semibold text-[#172B3A]">
                      {col.courseCode}
                    </span>
                    <StatusBadge status={col.status} />
                    <span className="text-xs text-[#828782]">
                      Semester {col.semester} · AY {col.academicYear}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-semibold text-[#172B3A]">{col.title}</h3>
                  <p className="mt-0.5 text-xs text-[#5C615D]">
                    {col.courseTitle} — {col.subjectName} · Updated {formatDate(col.updatedAt)}
                  </p>
                  <p className="mt-2 max-w-3xl text-xs leading-relaxed text-[#5C615D]">
                    {col.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAddBookTarget(col)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#55796F] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#46665D]"
                  >
                    <BookPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add Book</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTogglePublish(col)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DC] bg-white px-3 py-1.5 text-xs font-medium text-[#172B3A] hover:bg-[#F5F4EF]"
                  >
                    {col.status === 'PUBLISHED' ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Unpublish</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#55796F]" aria-hidden="true" />
                        <span>Publish</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(col)}
                    aria-label={`Delete ${col.title}`}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#B6534C] hover:bg-[#FBECEB]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {col.items.length === 0 ? (
                <p className="px-5 py-6 text-center text-xs text-[#828782]">
                  No library titles added yet. Click &ldquo;Add Book&rdquo; to attach required or
                  recommended texts from the READORA catalog.
                </p>
              ) : (
                <div className="divide-y divide-[#E5E3DC]">
                  {col.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={item.category} />
                          <span className="font-mono text-[11px] text-[#828782]">
                            ISBN {item.bookIsbn}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-[#172B3A]">{item.bookTitle}</p>
                        <p className="text-xs text-[#5C615D]">
                          {item.bookAuthor} · Shelf: {item.shelfLocation}
                        </p>
                        {item.facultyNotes && (
                          <p className="mt-1 text-xs italic text-[#5C615D]">
                            Note: {item.facultyNotes}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-4">
                        <div className="text-right text-xs tabular-nums">
                          <p
                            className={`font-semibold ${
                              item.availableCopies > 0 ? 'text-[#55796F]' : 'text-[#C18A53]'
                            }`}
                          >
                            {item.availableCopies} / {item.totalCopies} available
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveBook(col.id, item.id)}
                          className="rounded border border-[#E5E3DC] px-2.5 py-1 text-xs text-[#B6534C] hover:bg-[#FBECEB]"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {/* Create Reading Collection Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Course Reading Collection"
        description="Curate a syllabus reading list for one of your assigned courses."
      >
        <form onSubmit={handleCreateCollection} className="space-y-4">
          <FormField id="col-title" label="Collection Title" required>
            <input
              id="col-title"
              value={formState.title}
              onChange={(e) => setFormState({ ...formState, title: e.target.value })}
              placeholder="Semester 3 Core Algorithms Reading List"
              className={INPUT_CLASS}
              required
            />
          </FormField>

          <FormField id="col-course" label="Assigned Course" required>
            <select
              id="col-course"
              value={formState.courseId}
              onChange={(e) => {
                const chosen = courses.find((c) => c.id === e.target.value);
                setFormState({
                  ...formState,
                  courseId: e.target.value,
                  semester: chosen?.semester ?? formState.semester,
                });
              }}
              className={INPUT_CLASS}
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.title} (Sem {c.semester})
                </option>
              ))}
            </select>
          </FormField>

          <FormField id="col-subject" label="Subject / Unit Focus" required>
            <input
              id="col-subject"
              value={formState.subjectName}
              onChange={(e) => setFormState({ ...formState, subjectName: e.target.value })}
              placeholder="Dynamic Programming & Graph Algorithms"
              className={INPUT_CLASS}
              required
            />
          </FormField>

          <div className="grid grid-cols-3 gap-3">
            <FormField id="col-sem" label="Semester" required>
              <select
                id="col-sem"
                value={formState.semester}
                onChange={(e) => setFormState({ ...formState, semester: Number(e.target.value) })}
                className={INPUT_CLASS}
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>
                    Sem {s}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="col-ay" label="Academic Year" required>
              <select
                id="col-ay"
                value={formState.academicYear}
                onChange={(e) => setFormState({ ...formState, academicYear: e.target.value })}
                className={INPUT_CLASS}
              >
                {ACADEMIC_YEARS.map((ay) => (
                  <option key={ay} value={ay}>
                    {ay}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="col-status" label="Visibility" required>
              <select
                id="col-status"
                value={formState.status}
                onChange={(e) =>
                  setFormState({ ...formState, status: e.target.value as CollectionStatus })
                }
                className={INPUT_CLASS}
              >
                <option value="PUBLISHED">Published</option>
                <option value="DRAFT">Draft</option>
              </select>
            </FormField>
          </div>

          <FormField id="col-desc" label="Syllabus Description" required>
            <textarea
              id="col-desc"
              rows={3}
              value={formState.description}
              onChange={(e) => setFormState({ ...formState, description: e.target.value })}
              placeholder="Explain how these books align with lectures, lab assignments, and examinations."
              className={INPUT_CLASS}
              required
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-md border border-[#E5E3DC] px-4 py-2 text-xs font-medium text-[#5C615D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-md bg-[#172B3A] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E384B] disabled:opacity-50"
            >
              {busy ? 'Creating...' : 'Create Collection'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Book to Collection Modal */}
      <Modal
        open={Boolean(addBookTarget)}
        onClose={() => setAddBookTarget(null)}
        title="Add Catalog Book to Reading List"
        description={addBookTarget ? `Collection: ${addBookTarget.title}` : undefined}
      >
        <form onSubmit={handleAddBook} className="space-y-4">
          <FormField id="add-book-sel" label="Library Catalog Book" required>
            <select
              id="add-book-sel"
              value={selectedBookId}
              onChange={(e) => setSelectedBookId(e.target.value)}
              className={INPUT_CLASS}
            >
              {catalogBooks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title} — {b.author} ({b.availableCopies}/{b.totalCopies} avail)
                </option>
              ))}
            </select>
          </FormField>

          <FormField id="add-book-cat" label="Reading Category" required>
            <select
              id="add-book-cat"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as ReadingCategory)}
              className={INPUT_CLASS}
            >
              {READING_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </FormField>

          <FormField id="add-book-notes" label="Faculty Guidance / Chapters (Optional)">
            <textarea
              id="add-book-notes"
              rows={2}
              value={facultyNotes}
              onChange={(e) => setFacultyNotes(e.target.value)}
              placeholder="e.g., Study Chapters 4–6 before Mid-Semester exam."
              className={INPUT_CLASS}
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddBookTarget(null)}
              className="rounded-md border border-[#E5E3DC] px-4 py-2 text-xs font-medium text-[#5C615D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-md bg-[#55796F] px-4 py-2 text-xs font-medium text-white hover:bg-[#46665D] disabled:opacity-50"
            >
              {busy ? 'Adding...' : 'Add to Reading List'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteCollection}
        loading={busy}
        title="Delete Reading Collection"
        message={`Permanently delete "${deleteTarget?.title ?? ''}"? Students will no longer see this reading list.`}
        confirmLabel="Delete Collection"
      />
    </div>
  );
}
