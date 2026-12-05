import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Button } from '../common';
import { BorderRadius, FontSizes, Spacing } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';
import { providerService } from '../../services/provider.service';
import { dropPastSlots, toLocalDateString } from '../../utils/time';

interface Props {
  visible: boolean;
  providerUserId: number | string | null;
  duration: number;
  onClose: () => void;
  onConfirm: (date: string, time: string) => Promise<void>;
}

/** Pick another open time (next 14 days) for an unpaid group booking. */
export default function ChangeTimeModal({ visible, providerUserId, duration, onClose, onConfirm }: Props) {
  const { colors } = useTheme();
  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; });
  const [day, setDay] = useState<Date>(days[0]);
  const [slots, setSlots] = useState<string[]>([]);
  const [slot, setSlot] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible || !providerUserId) return undefined;
    let cancelled = false;
    setLoading(true); setSlot(null);
    providerService.getAvailableSlots(String(providerUserId), toLocalDateString(day), duration || 60)
      .then((list: string[]) => { if (!cancelled) setSlots(dropPastSlots(list, day)); })
      .catch(() => { if (!cancelled) setSlots([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, providerUserId, duration, day.toDateString()]);

  const confirm = async () => {
    if (!slot) return;
    setSaving(true);
    try { await onConfirm(toLocalDateString(day), slot); onClose(); } finally { setSaving(false); }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: colors.background }]}>
          <Text style={[styles.title, { color: colors.text }]}>Pick another time</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }}>
            {days.map((d) => {
              const on = d.toDateString() === day.toDateString();
              return (
                <TouchableOpacity key={d.toDateString()} onPress={() => setDay(d)} style={[styles.chip, { borderColor: colors.border, backgroundColor: on ? colors.primary : colors.surface }]}>
                  <Text style={{ color: on ? '#fff' : colors.text }}>{d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          {loading ? <ActivityIndicator style={{ margin: Spacing.lg }} /> : slots.length === 0 ? (
            <Text style={{ color: colors.textSecondary, marginVertical: Spacing.md }}>No open times that day.</Text>
          ) : (
            <View style={styles.wrap}>
              {slots.map((t) => (
                <TouchableOpacity key={t} onPress={() => setSlot(t)} style={[styles.chip, { borderColor: colors.border, backgroundColor: slot === t ? colors.primary : colors.surface }]}>
                  <Text style={{ color: slot === t ? '#fff' : colors.text }}>{t}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          <Button title="Move to this time" onPress={confirm} disabled={!slot || saving} loading={saving} fullWidth />
          <Button title="Close" variant="outline" onPress={onClose} fullWidth style={{ marginTop: 8 }} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { padding: Spacing.lg, borderTopLeftRadius: BorderRadius.lg, borderTopRightRadius: BorderRadius.lg, gap: 10, maxHeight: '80%' },
  title: { fontSize: FontSizes.lg, fontWeight: '700' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: BorderRadius.md, paddingHorizontal: 12, paddingVertical: 8, marginRight: 8 },
});
