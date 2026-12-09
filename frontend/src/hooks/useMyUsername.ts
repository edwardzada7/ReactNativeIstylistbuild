import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import apiService from '../services/api';

/**
 * One shared copy of "my @username" for every screen (prompt, showcase, card).
 * Tab screens stay mounted, so they used to keep showing the old value after a claim.
 * Now claiming updates this store at once and every subscriber re-renders; screens also
 * re-check the server each time they come into focus.
 */
type State = { username: string | null; loaded: boolean };
let state: State = { username: null, loaded: false };
const listeners = new Set<(s: State) => void>();

function publish(next: State) {
  state = next;
  listeners.forEach((fn) => fn(state));
}

export function setMyUsername(username: string | null) {
  publish({ username, loaded: true });
}

export async function refreshMyUsername(): Promise<void> {
  try {
    const r: any = await apiService.get<any>('/username/me');
    publish({ username: r?.username || null, loaded: true });
  } catch { /* keep the last known value */ }
}

export function useMyUsername() {
  const [s, setS] = useState<State>(state);
  useEffect(() => {
    listeners.add(setS);
    setS(state);
    return () => { listeners.delete(setS); };
  }, []);
  useFocusEffect(useCallback(() => { void refreshMyUsername(); }, []));
  return s;
}
