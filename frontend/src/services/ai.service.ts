import apiService from './api';

export interface AiLinkItem { key: string; label: string }

export interface AiSearchResult {
  intent?: 'search' | 'help';
  reply?: string;
  links?: AiLinkItem[];
  suggest_ticket?: boolean;
  category_id?: string | null;
  service_id?: string | null;
  location?: string | null;
  max_price?: number | null;
  provider_type?: 'individual' | 'business' | null;
  sort?: string | null;
  summary?: string;
}

export const aiService = {
  describeService: (body: { service_name: string; category?: string; duration_minutes?: number; existing?: string }) =>
    apiService.post<{ description: string }>('/ai/describe-service', body),
  search: (query: string) => apiService.post<AiSearchResult>('/ai/search', { query }),
  support: (messages: { role: 'user' | 'assistant'; content: string }[]) =>
    apiService.post<{ reply: string; suggest_ticket: boolean; links?: AiLinkItem[] }>('/ai/support', { messages }),
};
