import { api } from './apiClient';
import { endpoints } from './endpoints';
import type {
  AssistantHistory,
  AssistantLanguage,
  AssistantReply,
  AssistantSource,
  EligibilityResult,
} from '../types/models';
import type { Scheme } from '../types/models';

export type SendAssistantMessageInput = {
  message: string;
  language?: 'auto' | string;
  conversationId?: string | null;
  schemeId?: string | null;
  includeProfile?: boolean;
};

/** One authenticated call into the Phase 5 LangGraph assistant. */
export async function sendAssistantMessage(input: SendAssistantMessageInput): Promise<AssistantReply> {
  return api.post<AssistantReply>(endpoints.assistant.message, {
    message: input.message,
    language: input.language ?? 'auto',
    conversationId: input.conversationId ?? null,
    schemeId: input.schemeId ?? null,
    includeProfile: input.includeProfile ?? true,
  });
}

export async function fetchAssistantHistory(conversationId?: string | null): Promise<AssistantHistory> {
  const query = conversationId ? `?conversationId=${encodeURIComponent(conversationId)}` : '';
  return api.get<AssistantHistory>(`${endpoints.assistant.history}${query}`);
}

export async function clearAssistantHistory(conversationId?: string | null): Promise<{ cleared: boolean; message: string }> {
  const query = conversationId ? `?conversationId=${encodeURIComponent(conversationId)}` : '';
  return api.delete<{ cleared: boolean; message: string }>(`${endpoints.assistant.clearHistory}${query}`);
}

export async function fetchAssistantLanguages(): Promise<{ languages: AssistantLanguage[]; default: string }> {
  return api.get(endpoints.assistant.languages);
}

export async function fetchAssistantSuggestions(language = 'auto'): Promise<{ language: string; items: string[] }> {
  return api.get(`${endpoints.assistant.suggestions}?language=${encodeURIComponent(language)}`);
}

export async function checkEligibility(
  schemeId: string,
  language: string,
): Promise<{ language: string; eligibility: EligibilityResult; scheme: Scheme }> {
  return api.post(endpoints.assistant.eligibilityCheck, { schemeId, language });
}

export type { AssistantSource };
