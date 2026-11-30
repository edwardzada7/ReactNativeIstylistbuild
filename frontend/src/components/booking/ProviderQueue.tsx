import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '../../contexts/ThemeContext';
import { sessionService, ProviderQueueData, QueueItem } from '../../services/session.service';

const fmt = (t: string) => {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};

/** Today's queue for a provider: in session now, then up next. */
export function ProviderQueue() {
  const { colors } = useTheme();
  const router = useRouter();
  const [data, setData] = useState<ProviderQueueData | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(() => { sessionService.providerQueue().then(setData).catch(() => {}); }, []);
  useEffect(() => {
    load();
    const iv = setInterval(load, 30000);
    return () => clearInterval(iv);
  }, [load]);

  const run = async (fn: (id: number) => Promise<any>, id: number) => {
    setBusyId(id);
    try { await fn(id); load(); } catch (e: any) { Alert.alert('Queue', e?.friendlyMessage || e?.response?.data?.detail || 'Could not update'); } finally { setBusyId(null); }
  };

  if (!data) return null;
  const total = data.in_session.length + data.up_next.length;

  const row = (i: QueueItem, highlight: boolean) => (
    <View key={i.id} style={[styles.row, { borderColor: highlight ? '#86efac' : colors.border, backgroundColor: highlight ? '#f0fdf4' : colors.background }]}>
      <TouchableOpacity onPress={() => router.push(`/bookings/${i.id}` as any)} style={{ flex: 1 }}>
        <Text style={{ color: '#111827', fontWeight: '700' }} numberOfLines={1}>{fmt(i.time)} · {i.customer_name}</Text>
        <Text style={{ color: '#6b7280', fontSize: 12 }}>{i.minutes} min{i.staff_name ? ` · ${i.staff_name}` : ''}{i.state === 'checked_in' ? ' · Checked in' : ''}{i.state === 'in_session' ? ' · In session' : ''}</Text>
      </TouchableOpacity>
      {i.state !== 'in_session' && (
        <View style={styles.actions}>
          {i.state === 'confirmed' && (
            <TouchableOpacity disabled={busyId === i.id} onPress={() => run(sessionService.checkIn, i.id)} style={[styles.small, { borderColor: colors.border, borderWidth: 1 }]} accessibilityRole="button" accessibilityLabel="Check in"><Text style={{ fontWeight: '600', color: '#111827' }}>Check in</Text></TouchableOpacity>
          )}
          <TouchableOpacity disabled={busyId === i.id} onPress={() => run(sessionService.start, i.id)} style={[styles.small, { backgroundColor: '#16a34a' }]} accessibilityRole="button" accessibilityLabel="Start session"><Text style={{ fontWeight: '700', color: '#fff' }}>Start</Text></TouchableOpacity>
        </View>
      )}
    </View>
  );

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <Text style={[styles.title, { color: colors.text }]}>Today's queue</Text>
      {total === 0 ? (
        <Text style={{ color: colors.textSecondary }}>No sessions left today.{data.completed.length ? ` ${data.completed.length} completed.` : ''}</Text>
      ) : (
        <>
          {data.in_session.length > 0 && <Text style={[styles.section, { color: '#15803d' }]}>IN SESSION NOW</Text>}
          {data.in_session.map((i) => row(i, true))}
          {data.up_next.length > 0 && <Text style={[styles.section, { color: colors.textSecondary }]}>UP NEXT</Text>}
          {data.up_next.map((i, idx) => row(i, idx === 0 && data.in_session.length === 0))}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, padding: 16, marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '700', marginBottom: 8 },
  section: { fontSize: 11, fontWeight: '700', marginTop: 8, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, padding: 10, marginBottom: 8, gap: 8 },
  actions: { flexDirection: 'row', gap: 6 },
  small: { paddingHorizontal: 10, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});
