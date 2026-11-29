import apiService from './api';

export interface AiSearchResult {
  category_id: string | null;
  service_id: string | null;
  location: string | null;
  max_price: number | null;
  provider_type: 'individual' | 'business' | null;
  sort: string | null;
  summary: string;
}

export const aiService = {
  describeService: (body: { service_name: string; category?: string; duration_minutes?: number; existing?: string }) =>
    apiService.post<{ description: string }>('/ai/describe-service', body),
  search: (query: string) => apiService.post<AiSearchResult>('/ai/search', { query }),
  support: (messages: { role: 'user' | 'assistant'; content: string }[]) =>
    apiService.post<{ reply: string; suggest_ticket: boolean }>('/ai/support', { messages }),
};
