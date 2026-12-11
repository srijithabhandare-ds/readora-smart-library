import type {
  OraAssistantStatus,
  OraChatRequest,
  OraChatResponse,
  OraConfirmActionRequest,
  OraConfirmActionResponse,
  OraConversation,
  OraConversationSummary,
} from '../types/ora';
import { apiRequest } from './apiClient';
import { IS_DEMO_MODE } from './config';
import { oraDemoOrchestrator } from './oraDemoOrchestrator';

export const assistantApi = {
  getStatus(): Promise<OraAssistantStatus> {
    if (IS_DEMO_MODE) return oraDemoOrchestrator.getStatus();
    return apiRequest<OraAssistantStatus>('/assistant/status');
  },

  chat(payload: OraChatRequest): Promise<OraChatResponse> {
    if (IS_DEMO_MODE) return oraDemoOrchestrator.chat(payload);
    return apiRequest<OraChatResponse>('/assistant/chat', {
      method: 'POST',
      body: payload,
    });
  },

  listConversations(): Promise<OraConversationSummary[]> {
    if (IS_DEMO_MODE) return oraDemoOrchestrator.listConversations();
    return apiRequest<OraConversationSummary[]>('/assistant/conversations');
  },

  getConversation(conversationId: string): Promise<OraConversation> {
    if (IS_DEMO_MODE) return oraDemoOrchestrator.getConversation(conversationId);
    return apiRequest<OraConversation>(
      `/assistant/conversations/${encodeURIComponent(conversationId)}`
    );
  },

  deleteConversation(conversationId: string): Promise<void> {
    if (IS_DEMO_MODE) return oraDemoOrchestrator.deleteConversation(conversationId);
    return apiRequest<void>(`/assistant/conversations/${encodeURIComponent(conversationId)}`, {
      method: 'DELETE',
    });
  },

  clearConversation(conversationId: string): Promise<void> {
    if (IS_DEMO_MODE) return oraDemoOrchestrator.clearConversation(conversationId);
    return apiRequest<void>(
      `/assistant/conversations/${encodeURIComponent(conversationId)}/clear`,
      { method: 'POST' }
    );
  },

  confirmAction(payload: OraConfirmActionRequest): Promise<OraConfirmActionResponse> {
    if (IS_DEMO_MODE) return oraDemoOrchestrator.confirmAction(payload);
    return apiRequest<OraConfirmActionResponse>('/assistant/actions/confirm', {
      method: 'POST',
      body: payload,
    });
  },

  submitFeedback(
    conversationId: string,
    messageId: string,
    feedback: 'UP' | 'DOWN'
  ): Promise<void> {
    if (IS_DEMO_MODE) {
      return oraDemoOrchestrator.setMessageFeedback(conversationId, messageId, feedback);
    }
    return apiRequest<void>(`/assistant/messages/${encodeURIComponent(messageId)}/feedback`, {
      method: 'POST',
      body: { conversationId, feedback },
    });
  },
};
