import type { Fine, FinePayment, PaymentMethod, QueryParams } from '../types/domain';
import { apiRequest } from './apiClient';
import { IS_DEMO_MODE } from './config';
import { demoEngine } from './demo/demoEngine';

export interface RecordManualPaymentPayload {
  fineId: string;
  amountPaid: number;
  paymentMethod: PaymentMethod;
  transactionReference: string;
  notes?: string;
}

export const paymentApi = {
  async listAdmin(params: QueryParams = {}, signal?: AbortSignal): Promise<FinePayment[]> {
    if (IS_DEMO_MODE) return demoEngine.getAdminPayments(params);
    return apiRequest<FinePayment[]>('/admin/payments', { params, signal });
  },

  async recordManual(
    payload: RecordManualPaymentPayload
  ): Promise<{ fine: Fine; payment: FinePayment }> {
    if (IS_DEMO_MODE) return demoEngine.recordManualFinePayment(payload);
    return apiRequest<{ fine: Fine; payment: FinePayment }>('/admin/payments', {
      method: 'POST',
      body: payload,
    });
  },

  async listMine(signal?: AbortSignal): Promise<FinePayment[]> {
    if (IS_DEMO_MODE) return demoEngine.getStudentPayments();
    return apiRequest<FinePayment[]>('/student/me/payments', { signal });
  },
};
