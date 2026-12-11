import type { AdminDashboardData, QueryParams, ReportsBundle } from '../types/domain';
import { apiRequest } from './apiClient';
import { IS_DEMO_MODE } from './config';
import { demoEngine } from './demo/demoEngine';

export const reportApi = {
  async getAdminDashboard(signal?: AbortSignal): Promise<AdminDashboardData> {
    if (IS_DEMO_MODE) return demoEngine.getAdminDashboard();
    return apiRequest<AdminDashboardData>('/admin/dashboard', { signal });
  },

  async getReports(params: QueryParams = {}, signal?: AbortSignal): Promise<ReportsBundle> {
    if (IS_DEMO_MODE) return demoEngine.getReports(params);
    return apiRequest<ReportsBundle>('/admin/reports/summary', { params, signal });
  },
};
