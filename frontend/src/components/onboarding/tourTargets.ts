import type { View } from 'react-native';

// Screens register the real on-screen buttons here so the tour can highlight them.
const refs: Record<string, View | null> = {};

export function setTourTarget(key: string) {
  return (el: View | null) => { refs[key] = el; };
}

export type Rect = { x: number; y: number; w: number; h: number };

export function measureTourTarget(key: string): Promise<Rect | null> {
  return new Promise((resolve) => {
    const el = refs[key];
    if (!el || typeof el.measureInWindow !== 'function') return resolve(null);
    try {
      el.measureInWindow((x: number, y: number, w: number, h: number) => resolve(w > 0 && h > 0 ? { x, y, w, h } : null));
    } catch {
      resolve(null);
    }
  });
}
