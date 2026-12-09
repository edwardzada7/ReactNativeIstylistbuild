import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '../../contexts/ThemeContext';
import { BorderRadius, FontSizes, Spacing } from '../../constants/theme';
import { Booking } from '../../types';

const LIVE = ['pending_payment', 'pending', 'confirmed'];

function localToday(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function startMs(b: Booking): number {
  if (!b.date || !b.time) return NaN;
  return new Date(`${b.date}T${String(b.time).slice(0, 5)}:00`).getTime();
}

function prettyTime(b: Booking): string {
  const t = String(b.time || '').slice(0, 5);
  if (!t) return 'Today';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

function countdown(ms: number, now: number): string {
  if (!Number.isFinite(ms)) return '';
  const mins = Math.round((ms - now) / 60000);
  if (mins <= -60) return 'Started';
  if (mins <= 0) return 'Now';
  if (mins < 60) return `in ${mins} min`;
  const h = Math.floor(mins / 60);
  return `in ${h}h${mins % 60 ? ` ${mins % 60}m` : ''}`;
}

const STATUS: Record<string, string> = { pending_payment: 'Awaiting payment', pending: 'Awaiting provider', confirmed: 'Confirmed' };

/** Today's appointments in time order, with a reminder that helps cut no-shows. Renders nothing when there are none. */
export function TodayQueue({ bookings }: { bookings: Booking[] }) {
  const router = useRouter();
  const { colors } = useTheme();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);

  const today = localToday();
  const items = useMemo(
    () => bookings
      .filter((b) => b.date === today && LIVE.includes(String(b.status).toLowerCase()))
      .sort((a, b) => (startMs(a) || 0) - (startMs(b) || 0)),
    [bookings, today]
  );
  if (!items.length) return null;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: `${colors.primary}55` }]}>
      <View style={styles.head}>
        <Ionicons name="today-outline" size={20} color={colors.primary} />
        <Text style={[styles.title, { color: colors.text }]}>Today's bookings ({items.length})</Text>
      </View>
      {items.map((b) => {
        const when = countdown(startMs(b), now);
        return (
          <TouchableOpacity
            key={String(b.id)}
            style={[styles.row, { borderTopColor: colors.border }]}
            onPress={() => router.push(`/bookings/${b.id}` as any)}
            accessibilityRole="button"
            accessibilityLabel={`${b.provider_name} at ${prettyTime(b)}`}
          >
            <View style={[styles.time, { backgroundColor: `${colors.primary}1A` }]}>
              <Text style={{ color: colors.primary, fontWeight: '800', fontSize: FontSizes.sm }}>{prettyTime(b)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '700' }} numberOfLines={1}>{b.provider_name}</Text>
              <Text style={{ color: colors.textSecondary, fontSize: FontSizes.xs }} numberOfLines={1}>
                {[b.service_name && b.service_name !== 'Service' ? b.service_name : '', STATUS[String(b.status).toLowerCase()]].filter(Boolean).join(' · ')}
              </Text>
            </View>
            {when ? <Text style={{ color: colors.primary, fontWeight: '700', fontSize: FontSizes.xs }}>{when}</Text> : null}
          </TouchableOpacity>
        );
      })}
      <TouchableOpacity onPress={() => router.push('/(tabs)/bookings' as any)} accessibilityRole="button" accessibilityLabel="Open my bookings" style={styles.note}>
        <Text style={{ color: colors.textSecondary, fontSize: FontSizes.xs, flex: 1, lineHeight: 17 }}>
          Can't make it? You can reschedule an appointment in <Text style={{ color: colors.primary, fontWeight: '700' }}>My Bookings</Text>.
        </Text>
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: Spacing.lg, marginBottom: Spacing.md, padding: Spacing.md, borderRadius: BorderRadius.lg, borderWidth: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  title: { fontSize: FontSizes.md, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth },
  time: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10, minWidth: 74, alignItems: 'center' },
  note: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, paddingTop: 8, borderTopWidth: 0 },
});
