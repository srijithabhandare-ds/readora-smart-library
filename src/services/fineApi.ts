import type { Fine, FinePayment, PaymentMethod, QueryParams } from '../types/domain';
import { apiRequest } from './apiClient';
import { IS_DEMO_MODE } from './config';
import { demoEngine } from './demo/demoEngine';

export const fineApi = {
  async listAdmin(params: QueryParams = {}, signal?: AbortSignal): Promise<Fine[]> {
    if (IS_DEMO_MODE) return demoEngine.getAdminFines(params);
    return apiRequest<Fine[]>('/admin/fines', { params, signal });
  },

  async listMine(signal?: AbortSignal): Promise<Fine[]> {
    if (IS_DEMO_MODE) return demoEngine.getStudentFines();
    return apiRequest<Fine[]>('/student/me/fines', { signal });
  },

  async recordPayment(fineId: string): Promise<Fine> {
    if (IS_DEMO_MODE) return demoEngine.recordFinePayment(fineId);
    return apiRequest<Fine>(`/admin/fines/${encodeURIComponent(fineId)}/pay`, { method: 'POST' });
  },

  async recordManualPayment(payload: {
    fineId: string;
    amountPaid: number;
    paymentMethod: PaymentMethod;
    transactionReference: string;
    notes?: string;
  }): Promise<{ fine: Fine; payment: FinePayment }> {
    if (IS_DEMO_MODE) return demoEngine.recordManualFinePayment(payload);
    return apiRequest<{ fine: Fine; payment: FinePayment }>('/admin/payments', {
      method: 'POST',
      body: payload,
    });
  },

  async waive(fineId: string, reason: string): Promise<Fine> {
    if (IS_DEMO_MODE) return demoEngine.waiveFine(fineId, reason);
    return apiRequest<Fine>(`/admin/fines/${encodeURIComponent(fineId)}/waive`, {
      method: 'POST',
      body: { reason },
    });
  },
};
