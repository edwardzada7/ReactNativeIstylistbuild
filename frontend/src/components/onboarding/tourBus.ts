// Lets any screen ask for the full tour, which always plays on the home screen so every highlight is on screen.
type Role = 'customer' | 'provider';
let pending: Role | null = null;
const listeners = new Set<(r: Role) => void>();

export function requestTour(role: Role) {
  pending = role;
  listeners.forEach((l) => l(role));
}
export function consumeTour(role: Role): boolean {
  if (pending === role) { pending = null; return true; }
  return false;
}
export function onTourRequest(fn: (r: Role) => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

// Opens the guide for the screen the person is looking at (used by the floating help button).
type Guide = { key: string };
const guideListeners = new Set<(g: Guide) => void>();
export function openScreenGuide(key: string) { guideListeners.forEach((l) => l({ key })); }
export function onScreenGuide(fn: (g: Guide) => void) {
  guideListeners.add(fn);
  return () => { guideListeners.delete(fn); };
}
