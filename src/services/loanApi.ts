import type { CopyCondition, Fine, Loan, PageResponse, QueryParams, Reservation } from '../types/domain';
import { apiRequest } from './apiClient';
import { IS_DEMO_MODE } from './config';
import { demoEngine } from './demo/demoEngine';

export interface ReturnBookResult {
  loan: Loan;
  assessedFine: Fine | null;
  allocatedReservation: Reservation | null;
}

export const loanApi = {
  async list(params: QueryParams = {}, signal?: AbortSignal): Promise<PageResponse<Loan>> {
    if (IS_DEMO_MODE) return demoEngine.getLoans(params);
    return apiRequest<PageResponse<Loan>>('/admin/loans', { params, signal });
  },

  async issue(payload: { studentInternalId: string; copyId: string }): Promise<Loan> {
    if (IS_DEMO_MODE) return demoEngine.issueBook(payload);
    return apiRequest<Loan>('/admin/loans/issue', { method: 'POST', body: payload });
  },

  async returnLoan(
    loanId: string,
    payload: { returnCondition: CopyCondition; notes?: string }
  ): Promise<ReturnBookResult> {
    if (IS_DEMO_MODE) return demoEngine.returnBook(loanId, payload);
    return apiRequest<ReturnBookResult>(`/admin/loans/${encodeURIComponent(loanId)}/return`, {
      method: 'POST',
      body: payload,
    });
  },
};
