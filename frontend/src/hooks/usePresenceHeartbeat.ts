import { useEffect } from 'react';
import { AppState } from 'react-native';
import { presenceService } from '../services/presence.service';

/** Tells the server this person is here: "active" while the app is open, "away" once it goes to the background. */
export function usePresenceHeartbeat(authId?: string | null) {
  useEffect(() => {
    if (!authId) return undefined;
    let iv: ReturnType<typeof setInterval> | null = null;
    const stop = () => { if (iv) { clearInterval(iv); iv = null; } };
    const start = () => {
      stop();
      presenceService.heartbeat('active').catch(() => {});
      iv = setInterval(() => presenceService.heartbeat('active').catch(() => {}), 60000);
    };
    if (AppState.currentState === 'active') start();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') start();
      else { stop(); presenceService.heartbeat('away').catch(() => {}); }
    });
    return () => { stop(); sub.remove(); };
  }, [authId]);
}
