import type { AuthUser, IndianAddress, UserRole } from '../types/domain';
import { apiRequest } from './apiClient';
import { IS_DEMO_MODE } from './config';
import { demoEngine } from './demo/demoEngine';

export interface LoginPayload {
  identifier: string;
  password: string;
  rememberMe?: boolean;
  portal: UserRole;
}

export interface StudentRegisterPayload {
  fullName: string;
  studentId: string;
  email: string;
  department: string;
  programme?: string;
  course: string;
  semester: number;
  academicYear?: string;
  admissionYear?: number;
  phone: string;
  address?: IndianAddress;
  password: string;
}

const LOGIN_ENDPOINT: Record<UserRole, string> = {
  ADMIN: '/auth/admin/login',
  FACULTY: '/auth/faculty/login',
  STUDENT: '/auth/student/login',
};

export const authApi = {
  async login(payload: LoginPayload): Promise<AuthUser> {
    if (IS_DEMO_MODE) {
      return demoEngine.login(payload.identifier, payload.password, payload.portal);
    }
    return apiRequest<AuthUser>(LOGIN_ENDPOINT[payload.portal], {
      method: 'POST',
      body: {
        identifier: payload.identifier.trim(),
        password: payload.password,
        rememberMe: Boolean(payload.rememberMe),
      },
    });
  },

  async registerStudent(payload: StudentRegisterPayload): Promise<AuthUser> {
    if (IS_DEMO_MODE) return demoEngine.registerStudent(payload);
    return apiRequest<AuthUser>('/auth/student/register', { method: 'POST', body: payload });
  },

  async logout(): Promise<void> {
    if (IS_DEMO_MODE) {
      await demoEngine.logout();
      return;
    }
    await apiRequest<void>('/auth/logout', { method: 'POST' });
  },

  async getMe(signal?: AbortSignal): Promise<AuthUser | null> {
    if (IS_DEMO_MODE) return demoEngine.getMe();
    try {
      return await apiRequest<AuthUser>('/auth/me', { signal });
    } catch {
      return null;
    }
  },
};
