import type {
  CopyCondition,
  MaintenanceIssueType,
  MaintenanceRecord,
  MaintenanceStatus,
  QueryParams,
} from '../types/domain';
import { apiRequest } from './apiClient';
import { IS_DEMO_MODE } from './config';
import { demoEngine } from './demo/demoEngine';

export const maintenanceApi = {
  async list(params: QueryParams = {}, signal?: AbortSignal): Promise<MaintenanceRecord[]> {
    if (IS_DEMO_MODE) return demoEngine.getMaintenanceRecords(params);
    return apiRequest<MaintenanceRecord[]>('/admin/maintenance', { params, signal });
  },

  async report(payload: {
    copyId: string;
    issueType: MaintenanceIssueType;
    description: string;
    initialStatus: MaintenanceStatus;
    repairCostInr?: number;
  }): Promise<MaintenanceRecord> {
    if (IS_DEMO_MODE) return demoEngine.createMaintenanceRecord(payload);
    return apiRequest<MaintenanceRecord>('/admin/maintenance', { method: 'POST', body: payload });
  },

  async update(
    id: string,
    payload: {
      status: MaintenanceStatus;
      resolution?: string;
      repairCostInr?: number;
      restoreCopyCondition?: CopyCondition;
      restoreAvailability?: boolean;
    }
  ): Promise<MaintenanceRecord> {
    if (IS_DEMO_MODE) return demoEngine.updateMaintenanceRecord(id, payload);
    return apiRequest<MaintenanceRecord>(`/admin/maintenance/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
    });
  },
};
