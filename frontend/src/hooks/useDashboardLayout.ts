import { useCallback, useEffect, useState } from 'react';
import { profileExtrasService } from '../services/profileExtras.service';

export const DASHBOARD_BLOCKS: [string, string][] = [
  ['queue', "Today's queue"], ['events', 'Season & events'], ['stats', 'Earnings & stats'], ['wallet', 'Wallet'],
  ['plan', 'Your plan'], ['attention', 'Needs your attention'], ['today', 'Today'], ['checklist', 'Finish setting up'],
  ['growth', 'Level & rewards'], ['quick', 'Quick actions'], ['analytics', 'Booking analytics'], ['services', 'Services'],
  ['orders', 'Orders'], ['bookings', 'Bookings'],
];
const DEFAULT_ORDER = DASHBOARD_BLOCKS.map(([id]) => id);
export const BLOCK_NAMES: Record<string, string> = Object.fromEntries(DASHBOARD_BLOCKS);

const fullOrder = (saved?: string[]) => {
  const known = (saved || []).filter((id) => DEFAULT_ORDER.includes(id));
  return [...known, ...DEFAULT_ORDER.filter((id) => !known.includes(id))];
};

/** Provider's dashboard card order / hidden cards, saved to the account so web and app match. */
export function useDashboardLayout() {
  const [order, setOrder] = useState<string[]>(DEFAULT_ORDER);
  const [hidden, setHidden] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    profileExtrasService.getPrefs().then((p) => {
      const lay = (p?.dashboard_layout as any)?.app; // the phone app keeps its own layout; the website's cards differ
      setOrder(fullOrder(lay?.order));
      setHidden((lay?.hidden || []).filter((id: string) => DEFAULT_ORDER.includes(id)));
    }).catch(() => undefined);
  }, []);

  const save = useCallback((o: string[], h: string[]) => {
    profileExtrasService.setPrefs({ dashboard_layout: { order: o, hidden: h, platform: 'app' } as any }).catch(() => undefined);
  }, []);

  const move = useCallback((id: string, dir: number) => {
    const i = order.indexOf(id); const j = i + dir;
    if (i < 0 || j < 0 || j >= order.length) return;
    const next = [...order]; [next[i], next[j]] = [next[j], next[i]];
    setOrder(next); save(next, hidden);
  }, [order, hidden, save]);

  const toggle = useCallback((id: string) => {
    const next = hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id];
    setHidden(next); save(order, next);
  }, [order, hidden, save]);

  const reset = useCallback(() => { setOrder(DEFAULT_ORDER); setHidden([]); save(DEFAULT_ORDER, []); }, [save]);

  return { order, hidden, editing, setEditing, move, toggle, reset };
}
