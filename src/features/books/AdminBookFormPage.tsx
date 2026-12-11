import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { bookApi } from '../../services/bookApi';
import { BOOK_CATEGORIES } from '../../utils/indiaConstants';
import { FormField, INPUT_CLASS } from '../../components/forms/FormField';
import { useToast } from '../../components/feedback/ToastProvider';

const createBookSchema = z.object({
  isbn: z.string().trim().min(10, 'Enter a valid 10- or 13-digit ISBN.'),
  title: z.string().trim().min(2, 'Book title is required.'),
  author: z.string().trim().min(2, 'Author name is required.'),
  publisher: z.string().trim().min(2, 'Publisher name is required.'),
  category: z.string().min(1, 'Select a category.'),
  publicationYear: z.coerce
    .number()
    .int()
    .min(1800, 'Enter a valid publication year.')
    .max(new Date().getFullYear() + 1, 'Publication year cannot be far in the future.'),
  description: z.string().trim().min(15, 'Provide a concise catalog description (at least 15 characters).'),
  coverImageUrl: z.string().trim().optional(),
  initialCopies: z.coerce.number().int().min(1, 'Add at least 1 physical copy.').max(50, 'Maximum 50 copies at once.'),
  shelfLocation: z.string().trim().min(3, 'Enter the default shelf location.'),
});

type CreateBookForm = z.infer<typeof createBookSchema>;

export function AdminBookFormPage() {
  const navigate = useNavigate();
  const { notify } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateBookForm>({
    resolver: zodResolver(createBookSchema) as Resolver<CreateBookForm>,
    defaultValues: {
      isbn: '',
      title: '',
      author: '',
      publisher: '',
      category: BOOK_CATEGORIES[0],
      publicationYear: 2024,
      description: '',
      coverImageUrl: '',
      initialCopies: 2,
      shelfLocation: 'North Wing · Aisle 1 · Shelf A',
    },
  });

  const onSubmit = async (values: CreateBookForm) => {
    setServerError(null);
    try {
      const created = await bookApi.create(values);
      notify({
        title: 'Book cataloged',
        description: `"${created.title}" added with ${created.totalCopies} physical copy record(s).`,
        variant: 'success',
      });
      navigate(`/admin/books/${created.id}`);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to create book record.');
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <Link
        to="/admin/books"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C615D] hover:text-[#172B3A]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Book Inventory</span>
      </Link>

      <div className="rounded-md border border-[#E5E3DC] bg-white p-6 sm:p-8">
        <h2 className="text-xl font-bold text-[#172B3A]">Add New Book to Catalog</h2>
        <p className="mt-1 text-sm text-[#828782]">
          Register a bibliographic title and generate its initial physical accession copies.
        </p>

        {serverError && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-md border border-[#B6534C]/35 bg-[#FBECEB] px-3.5 py-3 text-xs text-[#8F352F]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="bk-title" label="Book Title" error={errors.title?.message} required>
              <input
                id="bk-title"
                type="text"
                placeholder="Compilers: Principles, Techniques, and Tools"
                className={INPUT_CLASS}
                {...register('title')}
              />
            </FormField>

            <FormField id="bk-isbn" label="ISBN" error={errors.isbn?.message} required>
              <input
                id="bk-isbn"
                type="text"
                placeholder="978-0-321-48681-3"
                className={`${INPUT_CLASS} font-mono`}
                {...register('isbn')}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="bk-author" label="Author(s)" error={errors.author?.message} required>
              <input
                id="bk-author"
                type="text"
                placeholder="Alfred V. Aho, Monica S. Lam"
                className={INPUT_CLASS}
                {...register('author')}
              />
            </FormField>

            <FormField id="bk-publisher" label="Publisher" error={errors.publisher?.message} required>
              <input
                id="bk-publisher"
                type="text"
                placeholder="Pearson Academic"
                className={INPUT_CLASS}
                {...register('publisher')}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField id="bk-category" label="Category" error={errors.category?.message} required>
              <select id="bk-category" className={INPUT_CLASS} {...register('category')}>
                {BOOK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              id="bk-year"
              label="Publication Year"
              error={errors.publicationYear?.message}
              required
            >
              <input
                id="bk-year"
                type="number"
                className={`${INPUT_CLASS} tabular-nums`}
                {...register('publicationYear')}
              />
            </FormField>

            <FormField
              id="bk-copies"
              label="Initial Physical Copies"
              error={errors.initialCopies?.message}
              required
            >
              <input
                id="bk-copies"
                type="number"
                min={1}
                max={50}
                className={`${INPUT_CLASS} tabular-nums`}
                {...register('initialCopies')}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              id="bk-shelf"
              label="Default Shelf Location"
              error={errors.shelfLocation?.message}
              required
            >
              <input
                id="bk-shelf"
                type="text"
                className={INPUT_CLASS}
                {...register('shelfLocation')}
              />
            </FormField>

            <FormField
              id="bk-cover"
              label="Cover Image URL (Optional)"
              error={errors.coverImageUrl?.message}
              hint="Leave empty to use READORA's academic linen typographic cover."
            >
              <input
                id="bk-cover"
                type="url"
                placeholder="https://..."
                className={INPUT_CLASS}
                {...register('coverImageUrl')}
              />
            </FormField>
          </div>

          <FormField
            id="bk-desc"
            label="Catalog Description"
            error={errors.description?.message}
            required
          >
            <textarea
              id="bk-desc"
              rows={4}
              placeholder="Summarize scope, academic level, and subject coverage..."
              className={INPUT_CLASS}
              {...register('description')}
            />
          </FormField>

          <div className="flex items-center justify-end gap-3 border-t border-[#E5E3DC] pt-5">
            <Link
              to="/admin/books"
              className="rounded-md border border-[#E5E3DC] bg-white px-4 py-2 text-sm font-medium text-[#262B2D] hover:bg-[#F5F4EF]"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-md bg-[#172B3A] px-5 py-2 text-sm font-medium text-white hover:bg-[#1E384B] disabled:opacity-60"
            >
              {isSubmitting ? 'Saving Book...' : 'Save Book & Generate Copies'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
