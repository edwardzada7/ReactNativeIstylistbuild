import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { sessionService, BookingQueue } from '../../services/session.service';
import { sessionState } from '../../utils/sessionStatus';

const STEPS: [string, string][] = [
  ['confirmed', 'Confirmed'],
  ['checked_in', 'Checked in'],
  ['in_session', 'In session'],
  ['completed', 'Completed'],
];
const ORDER: Record<string, number> = { confirmed: 0, checked_in: 1, in_session: 2, completed: 3 };

/** Progress line, "I've arrived" / "Start session" buttons, and the customer's place in line. */
export function SessionProgress({ booking, isProvider, onChanged }: { booking: any; isProvider: boolean; onChanged?: () => void }) {
  const { colors } = useTheme();
  const [queue, setQueue] = useState<BookingQueue | null>(null);
  const [busy, setBusy] = useState(false);
  const state = sessionState(booking);
  const [tick, setTick] = useState(0);
  useEffect(() => { const iv = setInterval(() => setTick((n) => n + 1), 30000); return () => clearInterval(iv); }, []);
  // Booking times are Nigeria time (UTC+1). Buttons stay off until the appointment starts.
  const startMs = booking?.booking_date && booking?.booking_time ? Date.parse(`${booking.booking_date}T${String(booking.booking_time).slice(0, 5)}:00+01:00`) : NaN;
  const notYet = !Number.isNaN(startMs) && Date.now() < startMs + tick * 0;
  const startLabel = (() => {
    if (Number.isNaN(startMs)) return '';
    const [h, m] = String(booking.booking_time).slice(0, 5).split(':').map(Number);
    return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
  })();
  const active = ['confirmed', 'checked_in', 'in_session'].includes(state);

  const loadQueue = useCallback(() => {
    if (!active) return;
    sessionService.queue(booking.id).then(setQueue).catch(() => {});
  }, [booking.id, active]);

  useEffect(() => {
    loadQueue();
    if (!active) return undefined;
    const iv = setInterval(() => { loadQueue(); onChanged?.(); }, 30000);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadQueue, active]);

  if (!(state in ORDER)) return null;
  const cur = ORDER[state];
  const today = queue?.is_today;

  const act = async (fn: (id: string | number) => Promise<any>) => {
    setBusy(true);
    try {
      await fn(booking.id);
      onChanged?.();
      loadQueue();
    } catch (e: any) {
      Alert.alert('Booking', e?.friendlyMessage || e?.response?.data?.detail || e?.message || 'Could not update the booking');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <View style={styles.steps}>
        {STEPS.map(([key, label], i) => {
          const done = i < cur || (state === 'completed' && i === 3);
          const now = i === cur && state !== 'completed';
          return (
            <View key={key} style={styles.step}>
              <Ionicons
                name={done ? 'checkmark-circle' : now ? 'radio-button-on' : 'ellipse-outline'}
                size={24}
                color={done ? '#16a34a' : now ? colors.primary : colors.border}
              />
              <Text style={[styles.stepLabel, { color: now ? colors.primary : done ? '#16a34a' : colors.textMuted, fontWeight: now ? '700' : '400' }]}>{label}</Text>
            </View>
          );
        })}
      </View>

      {state === 'in_session' && <Text style={[styles.note, { color: '#15803d', fontWeight: '600' }]}>Session in progress</Text>}

      {!isProvider && today && queue?.position != null && (state === 'confirmed' || state === 'checked_in') && (
        <Text style={[styles.note, { color: colors.text }]}>
          {queue.ahead === 0 ? (queue.someone_in_session ? "You're next" : "You're first in line") : `You're number ${queue.position} in line`}
          {queue.estimated_wait_minutes ? ` · about ${queue.estimated_wait_minutes} min wait` : ''}
        </Text>
      )}

      {active && today && (
        <View style={styles.buttons}>
          {state === 'confirmed' && (
            <TouchableOpacity disabled={busy || notYet} onPress={() => act(sessionService.checkIn)} style={[styles.btn, { borderColor: colors.border, borderWidth: 1 }, notYet && styles.off]} accessibilityRole="button" accessibilityLabel="I have arrived">
              {busy ? <ActivityIndicator size="small" /> : <Text style={[styles.btnText, { color: colors.text }]}>I've arrived</Text>}
            </TouchableOpacity>
          )}
          {isProvider && state !== 'in_session' && (
            <TouchableOpacity disabled={busy || notYet} onPress={() => act(sessionService.start)} style={[styles.btn, { backgroundColor: '#16a34a' }, notYet && styles.off]} accessibilityRole="button" accessibilityLabel="Start session">
              {busy ? <ActivityIndicator size="small" color="#fff" /> : <Text style={[styles.btnText, { color: '#fff' }]}>Start session</Text>}
            </TouchableOpacity>
          )}
        </View>
      )}
      {active && today && notYet && state !== 'in_session' && (
        <Text style={[styles.note, { color: colors.textMuted, marginTop: 8 }]}>Available from {startLabel}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, padding: 16, marginBottom: 12 },
  steps: { flexDirection: 'row', justifyContent: 'space-between' },
  step: { flex: 1, alignItems: 'center' },
  stepLabel: { fontSize: 11, marginTop: 4, textAlign: 'center' },
  note: { textAlign: 'center', marginTop: 12, fontSize: 14 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 12 },
  btn: { flex: 1, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.4 },
  btnText: { fontWeight: '700' },
});
