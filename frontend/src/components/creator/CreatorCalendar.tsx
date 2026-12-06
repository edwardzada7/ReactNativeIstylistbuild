import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import apiService from '../../services/api';
import { useTheme } from '../../contexts/ThemeContext';
import { BorderRadius, FontSizes, Spacing } from '../../constants/theme';

type Day = { date: string; events: { id: number; time: string; minutes?: number | null; status: string }[]; due: number };
type Cal = { days: Day[]; active_projects?: number; max_active_projects?: number; failed?: boolean };

const pad = (n: number) => String(n).padStart(2, '0');

/** Month calendar for a creator: event-coverage days are booked, project due dates are marked, other days are free. */
export function CreatorCalendar() {
  const { colors } = useTheme();
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() + 1 });
  const [data, setData] = useState<Cal | null>(null);
  const [pick, setPick] = useState<string | null>(null);

  useEffect(() => {
    setData(null);
    apiService.get<Cal>(`/creator/calendar?month=${ym.y}-${pad(ym.m)}`).then(setData).catch(() => setData({ days: [], failed: true }));
  }, [ym]);

  const move = (d: number) => setYm(({ y, m }) => { const t = new Date(y, m - 1 + d, 1); return { y: t.getFullYear(), m: t.getMonth() + 1 }; });
  const first = new Date(ym.y, ym.m - 1, 1);
  const lead = (first.getDay() + 6) % 7; // week starts Monday
  const total = new Date(ym.y, ym.m, 0).getDate();
  const byDate: Record<string, Day> = {};
  (data?.days || []).forEach((d) => { byDate[d.date] = d; });
  const todayKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)];
  const sel = pick ? byDate[pick] : null;

  const FREE = { bg: '#ECFDF5', fg: '#065F46', bd: '#A7F3D0' };
  const BOOKED = { bg: '#FEE2E2', fg: '#991B1B', bd: '#FCA5A5' };
  const DUE = { bg: '#FEF3C7', fg: '#92400E', bd: '#FCD34D' };

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <View style={styles.row}>
        <Text style={{ color: colors.text, fontSize: FontSizes.md, fontWeight: '700' }}>My calendar</Text>
        <View style={styles.nav}>
          <TouchableOpacity onPress={() => move(-1)} accessibilityLabel="Previous month"><Ionicons name="chevron-back" size={20} color={colors.text} /></TouchableOpacity>
          <Text style={{ color: colors.text, fontWeight: '600', minWidth: 120, textAlign: 'center' }}>{first.toLocaleString('en', { month: 'long', year: 'numeric' })}</Text>
          <TouchableOpacity onPress={() => move(1)} accessibilityLabel="Next month"><Ionicons name="chevron-forward" size={20} color={colors.text} /></TouchableOpacity>
        </View>
      </View>
      <View style={styles.grid}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <Text key={`h${i}`} style={[styles.cellWrap, { color: colors.textSecondary, textAlign: 'center', fontSize: 11 }]}>{d}</Text>
        ))}
        {cells.map((d, i) => {
          if (!d) return <View key={`e${i}`} style={styles.cellWrap} />;
          const key = `${ym.y}-${pad(ym.m)}-${pad(d)}`;
          const info = byDate[key];
          const c = info?.events?.length ? BOOKED : info?.due ? DUE : FREE;
          return (
            <View key={key} style={styles.cellWrap}>
              <TouchableOpacity
                onPress={() => setPick(key)}
                accessibilityLabel={key}
                style={[styles.cell, { backgroundColor: c.bg, borderColor: key === todayKey ? colors.primary : c.bd, borderWidth: key === todayKey ? 2 : 1 }]}
              >
                <Text style={{ color: c.fg, fontSize: 12, fontWeight: pick === key ? '800' : '500' }}>{d}</Text>
              </TouchableOpacity>
            </View>
          );
        })}
      </View>
      <View style={[styles.row, { justifyContent: 'flex-start', gap: 12, marginTop: 8, flexWrap: 'wrap' }]}>
        {[['Free', FREE], ['Event booked', BOOKED], ['Project due', DUE]].map(([label, c]: any) => (
          <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: c.bg, borderColor: c.bd, borderWidth: 1 }} />
            <Text style={{ color: colors.textSecondary, fontSize: 11 }}>{label}</Text>
          </View>
        ))}
      </View>
      {data?.failed ? <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 6 }}>The calendar could not load right now.</Text> : null}
      {pick ? (
        <View style={{ marginTop: 10 }}>
          <Text style={{ color: colors.text, fontWeight: '600' }}>{pick}</Text>
          {!sel ? <Text style={{ color: colors.textSecondary }}>Free. Nothing booked.</Text> : null}
          {sel?.events?.map((e) => (
            <Text key={e.id} style={{ color: colors.text }}>
              Event coverage{e.time ? ` at ${e.time}` : ''}{e.minutes ? ` for ${Math.round((e.minutes / 60) * 10) / 10}h` : ''} ({e.status})
            </Text>
          ))}
          {sel && sel.due > 0 ? <Text style={{ color: colors.text }}>{sel.due} project{sel.due > 1 ? 's' : ''} due</Text> : null}
        </View>
      ) : null}
      {data && !data.failed ? (
        <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 8 }}>
          Open projects: {data.active_projects ?? 0} of {data.max_active_projects ?? 5}. Packages do not block your calendar.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: BorderRadius.lg, padding: Spacing.md, marginBottom: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cellWrap: { width: `${100 / 7}%`, padding: 2 },
  cell: { aspectRatio: 1, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
});
