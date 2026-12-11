import type { Book, BookCopy, CopyCondition, PageResponse, QueryParams } from '../types/domain';
import { apiRequest } from './apiClient';
import { IS_DEMO_MODE } from './config';
import { demoEngine } from './demo/demoEngine';

export interface CreateBookPayload {
  isbn: string;
  title: string;
  author: string;
  publisher: string;
  category: string;
  publicationYear: number;
  description: string;
  coverImageUrl?: string;
  initialCopies?: number;
  shelfLocation?: string;
}

export const bookApi = {
  async listCatalog(params: QueryParams = {}, signal?: AbortSignal): Promise<PageResponse<Book>> {
    if (IS_DEMO_MODE) return demoEngine.getBooks(params);
    return apiRequest<PageResponse<Book>>('/books', { params, signal });
  },

  async listAdminBooks(params: QueryParams = {}, signal?: AbortSignal): Promise<PageResponse<Book>> {
    if (IS_DEMO_MODE) return demoEngine.getBooks(params);
    return apiRequest<PageResponse<Book>>('/admin/books', { params, signal });
  },

  async getById(id: string, signal?: AbortSignal): Promise<Book> {
    if (IS_DEMO_MODE) return demoEngine.getBookById(id);
    return apiRequest<Book>(`/books/${encodeURIComponent(id)}`, { signal });
  },

  async create(payload: CreateBookPayload): Promise<Book> {
    if (IS_DEMO_MODE) return demoEngine.createBook(payload);
    return apiRequest<Book>('/admin/books', { method: 'POST', body: payload });
  },

  async update(id: string, payload: Partial<CreateBookPayload>): Promise<Book> {
    if (IS_DEMO_MODE) return demoEngine.updateBook(id, payload);
    return apiRequest<Book>(`/admin/books/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
    });
  },

  async remove(id: string): Promise<void> {
    if (IS_DEMO_MODE) return demoEngine.deleteBook(id);
    await apiRequest<void>(`/admin/books/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async addCopy(
    bookId: string,
    payload: { accessionNumber: string; condition: CopyCondition; shelfLocation: string }
  ): Promise<BookCopy> {
    if (IS_DEMO_MODE) return demoEngine.addBookCopy(bookId, payload);
    return apiRequest<BookCopy>(`/admin/books/${encodeURIComponent(bookId)}/copies`, {
      method: 'POST',
      body: payload,
    });
  },

  async updateCopy(
    copyId: string,
    payload: Partial<Pick<BookCopy, 'condition' | 'status' | 'shelfLocation'>>
  ): Promise<BookCopy> {
    if (IS_DEMO_MODE) return demoEngine.updateBookCopy(copyId, payload);
    return apiRequest<BookCopy>(`/admin/books/copies/${encodeURIComponent(copyId)}`, {
      method: 'PUT',
      body: payload,
    });
  },
};
