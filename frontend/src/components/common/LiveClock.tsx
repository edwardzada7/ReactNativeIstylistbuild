import React, { useEffect, useState } from 'react';
import { Text, TextStyle } from 'react-native';
import { exactTime, localZone, serverNow, syncServerTime, timeAgo, zoneCity } from '../../utils/serverTime';

/** Date and live time in the viewer's own region, taken from the server's accurate clock. */
export function LiveClock({ style, suffix }: { style?: TextStyle | TextStyle[]; suffix?: string }) {
  const [now, setNow] = useState(serverNow());
  useEffect(() => {
    let alive = true;
    void syncServerTime().then(() => { if (alive) setNow(serverNow()); });
    const t = setInterval(() => setNow(serverNow()), 1000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  const zone = localZone();
  const d = new Date(now);
  let text: string;
  try {
    const date = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: zone });
    const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: zone });
    text = `${date} · ${time} · ${zoneCity(zone)}`;
  } catch {
    text = d.toLocaleString('en-GB');
  }
  return <Text style={style} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8} accessibilityLabel={`Current time ${text}`}>{text}{suffix || ''}</Text>;
}

/** "Placed just now · 7 Dec 2026, 21:40" - the relative part keeps updating. */
export function PlacedAt({ iso, label = 'Placed', style }: { iso?: string | null; label?: string; style?: TextStyle | TextStyle[] }) {
  const [, tick] = useState(0);
  useEffect(() => {
    void syncServerTime().then(() => tick((n) => n + 1));
    const t = setInterval(() => tick((n) => n + 1), 5000);
    return () => clearInterval(t);
  }, []);
  const ago = timeAgo(iso);
  if (!ago) return null;
  return <Text style={style}>{label} {ago} · {exactTime(iso)}</Text>;
}
