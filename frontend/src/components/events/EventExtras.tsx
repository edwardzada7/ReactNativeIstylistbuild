import React, { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';

const pad = (n: number) => String(n).padStart(2, '0');

/** Live countdown. compact = one short line for list cards. */
export function EventCountdown({ startsAt, endsAt, compact = false }: { startsAt?: string; endsAt?: string | null; compact?: boolean }) {
  const { colors } = useTheme();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), compact ? 30000 : 1000);
    return () => clearInterval(t);
  }, [compact]);
  if (!startsAt) return null;
  const start = new Date(startsAt).getTime();
  const end = endsAt ? new Date(endsAt).getTime() : start + 6 * 3600 * 1000;
  if (now >= end) return compact ? null : <Text style={{ color: colors.textSecondary }}>This event has ended</Text>;
  if (now >= start) return <Text style={{ color: '#15803d', fontWeight: '700' }} testID="event-countdown">Happening now</Text>;
  const s = Math.floor((start - now) / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  if (compact) return <Text style={{ color: Colors.primary, fontWeight: '700', fontSize: 12 }} testID="event-countdown">Starts in {d > 0 ? `${d}d ${h}h` : `${h}h ${m}m`}</Text>;
  return (
    <View style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.border }]} testID="event-countdown">
      <Text style={{ color: Colors.primary, fontWeight: '600', marginBottom: 8 }}>Starts in</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {([['Days', d], ['Hours', h], ['Mins', m], ['Secs', sec]] as const).map(([label, v]) => (
          <View key={label} style={[styles.cell, { backgroundColor: colors.background }]}>
            <Text style={{ fontSize: 22, fontWeight: '800', color: Colors.primary }}>{pad(v)}</Text>
            <Text style={{ fontSize: 10, color: colors.textSecondary, textTransform: 'uppercase' }}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const icsDate = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** Map, directions and add-to-calendar buttons. */
export function EventActions({ event }: { event: { id: number | string; title: string; starts_at: string; ends_at?: string | null; venue?: string | null; address?: string | null } }) {
  const { colors } = useTheme();
  const where = [event.venue, event.address].filter(Boolean).join(', ');
  const enc = encodeURIComponent(where);
  const end = event.ends_at || new Date(new Date(event.starts_at).getTime() + 3 * 3600 * 1000).toISOString();
  const details = `${event.title}\nhttps://app.istylist.online/events/${event.id}`;
  const calendarUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(event.title)}&dates=${icsDate(event.starts_at)}/${icsDate(end)}&details=${encodeURIComponent(details)}&location=${enc}`;
  const btn = (icon: any, label: string, url: string) => (
    <TouchableOpacity style={[styles.btn, { borderColor: colors.border, backgroundColor: colors.surface }]} onPress={() => Linking.openURL(url).catch(() => undefined)} accessibilityRole="button">
      <Ionicons name={icon} size={18} color={Colors.primary} />
      <Text style={{ color: colors.text, fontWeight: '600' }}>{label}</Text>
    </TouchableOpacity>
  );
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {btn('calendar-outline', 'Add to my calendar', calendarUrl)}
      </View>
      {where ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {btn('map-outline', 'View on map', `https://www.google.com/maps/search/?api=1&query=${enc}`)}
          {btn('navigate-outline', 'Directions', `https://www.google.com/maps/dir/?api=1&destination=${enc}`)}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 12, padding: 12 },
  cell: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 8 },
  btn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11, borderRadius: 10, borderWidth: 1 },
});
