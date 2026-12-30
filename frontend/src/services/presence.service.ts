import apiService from './api';

export type PresenceStatus = 'online' | 'away' | 'offline';

const cache = new Map<string, { status: PresenceStatus | null; at: number }>();
const waiting = new Set<string>();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;

export const presenceService = {
  sendTyping: (toAuthId: string) => apiService.post('/presence/typing', { to: toAuthId }),
  isTyping: async (fromAuthId: string): Promise<boolean> => {
    const r = await apiService.get<{ typing: boolean }>(`/presence/typing?from_id=${encodeURIComponent(fromAuthId)}`);
    return !!r?.typing;
  },
  heartbeat: (state: 'active' | 'away') => apiService.post('/presence/heartbeat', { state }),
  getSettings: async (): Promise<boolean> => {
    const r = await apiService.get<{ show_status: boolean }>('/presence/settings');
    return r?.show_status !== false;
  },
  setSettings: (show: boolean) => apiService.put('/presence/settings', { show_status: show }),

  /** Cached status (null = unknown or the person switched it off). */
  peek: (id?: string | null): PresenceStatus | null => (id ? cache.get(id)?.status ?? null : null),
  subscribe: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; },

  /** Ask for a status; requests made in the same moment go out as one call, cached for 60s. */
  request(id: string) {
    const hit = cache.get(id);
    if (hit && Date.now() - hit.at < 60000) return;
    waiting.add(id);
    if (timer) return;
    timer = setTimeout(async () => {
      const ids = Array.from(waiting).slice(0, 100);
      waiting.clear();
      timer = null;
      try {
        const r = await apiService.get<{ statuses: Record<string, PresenceStatus> }>(`/presence?ids=${ids.map(encodeURIComponent).join(',')}`);
        ids.forEach((i) => cache.set(i, { status: r?.statuses?.[i] ?? null, at: Date.now() }));
      } catch {
        ids.forEach((i) => cache.set(i, { status: null, at: Date.now() }));
      }
      listeners.forEach((fn) => fn());
    }, 150);
  },
};
