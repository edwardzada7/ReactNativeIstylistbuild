import apiService from '../services/api';

// The phone's own clock can be wrong. We ask the server for the real time once, remember the difference, and use that.
let offsetMs = 0;
let synced = false;
let syncing: Promise<void> | null = null;

export function syncServerTime(): Promise<void> {
  if (synced) return Promise.resolve();
  if (!syncing) {
    const started = Date.now();
    syncing = apiService.get<{ epoch_ms?: number }>('/time')
      .then((r) => {
        if (typeof r?.epoch_ms === 'number') {
          const roundTrip = Date.now() - started;
          offsetMs = r.epoch_ms + roundTrip / 2 - Date.now();
          synced = true;
        }
      })
      .catch(() => undefined)
      .finally(() => { syncing = null; });
  }
  return syncing;
}

export const serverNow = (): number => Date.now() + offsetMs;

/** The user's own time zone, from the phone's region settings, e.g. "Africa/Lagos". */
export function localZone(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
}

export const zoneCity = (zone: string): string => (zone.split('/').pop() || zone).replace(/_/g, ' ');

/** "just now", "5 secs ago", "3 mins ago", "2 hours ago", "4 days ago". */
export function timeAgo(iso?: string | null): string {
  if (!iso) return '';
  const raw = /[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`; // server times are UTC
  const t = new Date(raw).getTime();
  if (!Number.isFinite(t)) return '';
  const s = Math.max(0, Math.round((serverNow() - t) / 1000));
  if (s < 5) return 'just now';
  if (s < 60) return `${s} secs ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min${m === 1 ? '' : 's'} ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} day${d === 1 ? '' : 's'} ago`;
  return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** The exact time in the viewer's own zone, e.g. "7 Dec 2026, 21:40". */
export function exactTime(iso?: string | null): string {
  if (!iso) return '';
  const raw = /[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`;
  const d = new Date(raw);
  if (!Number.isFinite(d.getTime())) return '';
  return d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
}

/** "Joined Nov 2026". */
export function joinedLabel(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`);
  if (!Number.isFinite(d.getTime())) return '';
  return `Joined ${d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}`;
}
