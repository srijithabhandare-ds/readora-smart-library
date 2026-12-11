import type { AdminAccount, LibraryPolicy } from '../types/domain';
import { apiRequest } from './apiClient';
import { IS_DEMO_MODE } from './config';
import { demoEngine } from './demo/demoEngine';

export const policyApi = {
  async getPublicPolicy(signal?: AbortSignal): Promise<LibraryPolicy> {
    if (IS_DEMO_MODE) return demoEngine.getPolicy();
    return apiRequest<LibraryPolicy>('/policies', { signal });
  },

  async getPolicy(signal?: AbortSignal): Promise<LibraryPolicy> {
    if (IS_DEMO_MODE) return demoEngine.getPolicy();
    return apiRequest<LibraryPolicy>('/admin/settings/policies', { signal });
  },

  async updatePolicy(
    payload: Partial<Omit<LibraryPolicy, 'currencyCode' | 'updatedAt' | 'updatedBy'>>
  ): Promise<LibraryPolicy> {
    if (IS_DEMO_MODE) return demoEngine.updatePolicy(payload);
    return apiRequest<LibraryPolicy>('/admin/settings/policies', {
      method: 'PUT',
      body: payload,
    });
  },

  async listAdmins(signal?: AbortSignal): Promise<AdminAccount[]> {
    if (IS_DEMO_MODE) return demoEngine.getAdmins();
    return apiRequest<AdminAccount[]>('/admin/settings/administrators', { signal });
  },

  async createAdmin(payload: {
    fullName: string;
    email: string;
    staffTitle: string;
    phone?: string;
    password: string;
  }): Promise<AdminAccount> {
    if (IS_DEMO_MODE) return demoEngine.createAdminAccount(payload);
    return apiRequest<AdminAccount>('/admin/settings/administrators', {
      method: 'POST',
      body: payload,
    });
  },
};
