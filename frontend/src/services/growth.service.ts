import apiService from './api';

export interface GrowthRequirement { key: string; label: string; current: number; target: number; met: boolean; op: '>=' | '<=' }
export interface GrowthAchievement { key: string; emoji: string; title: string; hint?: string; earned: boolean }
export interface GrowthMe {
  profile: { percent: number; items: { key: string; label: string; done: boolean; path: string }[] };
  stats: { completed_bookings: number; rating: number; review_count: number; response_rate: number; cancellation_rate: number; earnings: number | null };
  growth: { level: string; next_level: string | null; progress_pct: number; requirements: GrowthRequirement[] };
  warning: string | null;
  level_info: { key: string; name: string; emoji: string; benefits: string[] } | null;
  next_info: { key: string; name: string; emoji: string; benefits: string[] } | null;
  levels: { key: string; name: string; emoji: string; benefits: string[]; requirements: Record<string, any> }[];
  achievements: GrowthAchievement[];
}

export const growthService = {
  getMine: (): Promise<GrowthMe> => apiService.get<GrowthMe>('/provider/growth/me'),
  getPublic: (providerId: string): Promise<{ level: string; level_info: any; achievements: GrowthAchievement[] }> =>
    apiService.get(`/providers/${providerId}/growth`),
};
