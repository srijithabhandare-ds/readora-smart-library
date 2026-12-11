import type {
  Course,
  DegreeProgramme,
  Department,
  Faculty,
  QueryParams,
  ReadingCollection,
  Subject,
} from '../types/domain';
import { apiRequest } from './apiClient';
import { IS_DEMO_MODE } from './config';
import { demoEngine } from './demo/demoEngine';

export const academicApi = {
  async listDepartments(signal?: AbortSignal): Promise<Department[]> {
    if (IS_DEMO_MODE) return demoEngine.getDepartments();
    return apiRequest<Department[]>('/admin/departments', { signal });
  },

  async createDepartment(payload: {
    code: string;
    name: string;
    headOfDepartment?: string;
  }): Promise<Department> {
    if (IS_DEMO_MODE) return demoEngine.createDepartment(payload);
    return apiRequest<Department>('/admin/departments', { method: 'POST', body: payload });
  },

  async listProgrammes(signal?: AbortSignal): Promise<DegreeProgramme[]> {
    if (IS_DEMO_MODE) return demoEngine.getProgrammes();
    return apiRequest<DegreeProgramme[]>('/admin/programmes', { signal });
  },

  async createProgramme(payload: {
    code: string;
    name: string;
    departmentId: string;
    totalSemesters: number;
    isCustom?: boolean;
  }): Promise<DegreeProgramme> {
    if (IS_DEMO_MODE) return demoEngine.createProgramme(payload);
    return apiRequest<DegreeProgramme>('/admin/programmes', { method: 'POST', body: payload });
  },

  async listCourses(params: QueryParams = {}, signal?: AbortSignal): Promise<Course[]> {
    if (IS_DEMO_MODE) return demoEngine.getCourses(params);
    return apiRequest<Course[]>('/admin/courses', { params, signal });
  },

  async createCourse(payload: {
    code: string;
    title: string;
    departmentId: string;
    programmeId: string;
    semester: number;
    academicYear: string;
    assignedFacultyId?: string;
  }): Promise<Course> {
    if (IS_DEMO_MODE) return demoEngine.createCourse(payload);
    return apiRequest<Course>('/admin/courses', { method: 'POST', body: payload });
  },

  async assignFacultyToCourse(courseId: string, facultyId: string): Promise<Course> {
    if (IS_DEMO_MODE) return demoEngine.assignFacultyToCourse(courseId, facultyId);
    return apiRequest<Course>(`/admin/courses/${encodeURIComponent(courseId)}/faculty`, {
      method: 'PUT',
      body: { facultyId },
    });
  },

  async listSubjects(signal?: AbortSignal): Promise<Subject[]> {
    if (IS_DEMO_MODE) return demoEngine.getSubjects();
    return apiRequest<Subject[]>('/admin/subjects', { signal });
  },

  async createSubject(payload: {
    code: string;
    name: string;
    courseId: string;
    semester: number;
    assignedFacultyId?: string;
  }): Promise<Subject> {
    if (IS_DEMO_MODE) return demoEngine.createSubject(payload);
    return apiRequest<Subject>('/admin/subjects', { method: 'POST', body: payload });
  },

  async listFaculty(signal?: AbortSignal): Promise<Faculty[]> {
    if (IS_DEMO_MODE) return demoEngine.getFacultyList();
    return apiRequest<Faculty[]>('/admin/faculty', { signal });
  },

  async createFaculty(payload: {
    facultyId: string;
    fullName: string;
    email: string;
    department: string;
    designation: string;
    phone: string;
  }): Promise<Faculty> {
    if (IS_DEMO_MODE) return demoEngine.createFaculty(payload);
    return apiRequest<Faculty>('/admin/faculty', { method: 'POST', body: payload });
  },

  async listAdminCollections(signal?: AbortSignal): Promise<ReadingCollection[]> {
    if (IS_DEMO_MODE) return demoEngine.getAdminCollections();
    return apiRequest<ReadingCollection[]>('/admin/collections', { signal });
  },
};
