import type {
  CollectionStatus,
  Course,
  Faculty,
  FacultyDashboardData,
  QueryParams,
  ReadingCategory,
  ReadingCollection,
  ReadingCollectionItem,
} from '../types/domain';
import { apiRequest } from './apiClient';
import { IS_DEMO_MODE } from './config';
import { demoEngine } from './demo/demoEngine';

export interface CreateCollectionPayload {
  title: string;
  courseId: string;
  subjectName: string;
  semester: number;
  academicYear: string;
  description: string;
  status?: CollectionStatus;
}

export const facultyApi = {
  async getMe(signal?: AbortSignal): Promise<Faculty> {
    if (IS_DEMO_MODE) return demoEngine.getFacultyMe();
    return apiRequest<Faculty>('/faculty/me', { signal });
  },

  async getDashboard(signal?: AbortSignal): Promise<FacultyDashboardData> {
    if (IS_DEMO_MODE) return demoEngine.getFacultyDashboard();
    const [faculty, assignedCourses, collections] = await Promise.all([
      apiRequest<Faculty>('/faculty/me', { signal }),
      apiRequest<Course[]>('/faculty/courses', { signal }),
      apiRequest<ReadingCollection[]>('/faculty/collections', { signal }),
    ]);
    const allItems = collections.flatMap((c) => c.items);
    return {
      faculty,
      assignedCourses,
      collections,
      stats: {
        assignedCoursesCount: assignedCourses.length,
        publishedCollectionsCount: collections.filter((c) => c.status === 'PUBLISHED').length,
        draftCollectionsCount: collections.filter((c) => c.status === 'DRAFT').length,
        totalCuratedBooks: allItems.length,
        requiredBooksCount: allItems.filter((i) => i.category === 'REQUIRED_READING').length,
        recommendedBooksCount: allItems.filter((i) => i.category === 'RECOMMENDED_READING').length,
      },
    };
  },

  async getCourses(signal?: AbortSignal): Promise<Course[]> {
    if (IS_DEMO_MODE) return demoEngine.getFacultyCourses();
    return apiRequest<Course[]>('/faculty/courses', { signal });
  },

  async getCollections(signal?: AbortSignal): Promise<ReadingCollection[]> {
    if (IS_DEMO_MODE) return demoEngine.getFacultyCollections();
    return apiRequest<ReadingCollection[]>('/faculty/collections', { signal });
  },

  async createCollection(payload: CreateCollectionPayload): Promise<ReadingCollection> {
    if (IS_DEMO_MODE) return demoEngine.createReadingCollection(payload);
    return apiRequest<ReadingCollection>('/faculty/collections', { method: 'POST', body: payload });
  },

  async updateCollection(
    id: string,
    payload: Partial<Omit<CreateCollectionPayload, 'courseId'>>
  ): Promise<ReadingCollection> {
    if (IS_DEMO_MODE) return demoEngine.updateReadingCollection(id, payload);
    return apiRequest<ReadingCollection>(`/faculty/collections/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
    });
  },

  async deleteCollection(id: string): Promise<void> {
    if (IS_DEMO_MODE) return demoEngine.deleteReadingCollection(id);
    await apiRequest<void>(`/faculty/collections/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async addBookToCollection(
    collectionId: string,
    payload: { bookId: string; category: ReadingCategory; facultyNotes?: string }
  ): Promise<ReadingCollection> {
    if (IS_DEMO_MODE) return demoEngine.addBookToCollection(collectionId, payload);
    return apiRequest<ReadingCollection>(
      `/faculty/collections/${encodeURIComponent(collectionId)}/books`,
      { method: 'POST', body: payload }
    );
  },

  async removeBookFromCollection(
    collectionId: string,
    itemId: string
  ): Promise<ReadingCollection> {
    if (IS_DEMO_MODE) return demoEngine.removeBookFromCollection(collectionId, itemId);
    return apiRequest<ReadingCollection>(
      `/faculty/collections/${encodeURIComponent(collectionId)}/books/${encodeURIComponent(itemId)}`,
      { method: 'DELETE' }
    );
  },

  async listStudentCollections(
    params: QueryParams = {},
    signal?: AbortSignal
  ): Promise<ReadingCollection[]> {
    if (IS_DEMO_MODE) return demoEngine.getStudentCollections(params);
    return apiRequest<ReadingCollection[]>('/student/collections', { params, signal });
  },

  async getStudentCollection(id: string, signal?: AbortSignal): Promise<ReadingCollection> {
    if (IS_DEMO_MODE) return demoEngine.getStudentCollectionById(id);
    return apiRequest<ReadingCollection>(`/student/collections/${encodeURIComponent(id)}`, {
      signal,
    });
  },

  async getStudentCollectionBooks(
    id: string,
    signal?: AbortSignal
  ): Promise<ReadingCollectionItem[]> {
    if (IS_DEMO_MODE) return demoEngine.getStudentCollectionBooks(id);
    return apiRequest<ReadingCollectionItem[]>(
      `/student/collections/${encodeURIComponent(id)}/books`,
      { signal }
    );
  },
};
