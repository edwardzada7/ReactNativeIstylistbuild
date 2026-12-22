import { useCallback, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiService from '../services/api';
import { useAuth } from '../contexts/AuthContext';

/** Sections a customer can turn off or move on the home screen ("today" always stays on top). */
export const HOME_SECTIONS: { key: string; label: string; movable: boolean }[] = [
  { key: 'today', label: "Today's bookings", movable: false },
  { key: 'group', label: 'Group booking', movable: true },
  { key: 'events', label: 'Events', movable: true },
  { key: 'upcoming', label: 'Next appointment', movable: true },
  { key: 'rebook', label: 'Book again', movable: true },
  { key: 'discover', label: 'Discover', movable: true },
  { key: 'categories', label: 'Categories', movable: true },
  { key: 'new', label: 'New on iStylist', movable: true },
  { key: 'featured', label: 'Featured providers', movable: true },
  { key: 'popular', label: 'Popular providers', movable: true },
];
export const DEFAULT_ORDER = HOME_SECTIONS.filter((s) => s.movable).map((s) => s.key);

type Prefs = { hidden: string[]; order: string[] };
const EMPTY: Prefs = { hidden: [], order: [] };

/** Keeps saved order, drops unknown keys, and adds any newer sections at the end. */
function normalise(p: Partial<Prefs> | null | undefined): Prefs {
  const known = new Set(HOME_SECTIONS.map((s) => s.key));
  const hidden = (p?.hidden || []).filter((k) => known.has(k));
  const saved = (p?.order || []).filter((k) => DEFAULT_ORDER.includes(k));
  const order = [...saved, ...DEFAULT_ORDER.filter((k) => !saved.includes(k))];
  return { hidden, order };
}

export function useDashboardPrefs() {
  const { user } = useAuth();
  const uid = (user as any)?.auth_id as string | undefined;
  const [prefs, setPrefs] = useState<Prefs>(normalise(EMPTY));

  useEffect(() => {
    if (!uid) { setPrefs(normalise(EMPTY)); return undefined; }
    let alive = true;
    AsyncStorage.getItem(`dashboardPrefs:${uid}`).then((raw) => {
      if (alive && raw) setPrefs(normalise(JSON.parse(raw)));
    }).catch(() => undefined);
    apiService.get<any>('/me/dashboard-prefs?platform=app').then((r: any) => {
      if (!alive || !r?.prefs) return;
      const n = normalise(r.prefs);
      setPrefs(n);
      AsyncStorage.setItem(`dashboardPrefs:${uid}`, JSON.stringify(n)).catch(() => undefined);
    }).catch(() => undefined);
    return () => { alive = false; };
  }, [uid]);

  const save = useCallback((next: Prefs) => {
    const n = normalise(next);
    setPrefs(n);
    if (uid) {
      AsyncStorage.setItem(`dashboardPrefs:${uid}`, JSON.stringify(n)).catch(() => undefined);
      apiService.put('/me/dashboard-prefs', { ...n, platform: 'app' }).catch(() => undefined); // the device copy still works if this fails
    }
  }, [uid]);

  const hidden = useMemo(() => new Set(prefs.hidden), [prefs.hidden]);
  return { hidden, order: prefs.order, save };
}
