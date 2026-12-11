import React, { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import apiService from '../../services/api';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';

type Info = {
  is_dropship: boolean; stage?: string; steps?: { key: string; label: string; done: boolean }[];
  promised_date?: string | null; tracking_carrier?: string | null; tracking_number?: string | null;
  buyer_confirmed?: boolean; can_confirm?: boolean; problem?: boolean;
};

// Delivery timeline for orders that iStylist fulfils itself. Renders nothing for ordinary seller orders.
export function DropshipTracker({ orderId, onChanged }: { orderId: number | string; onChanged?: () => void }) {
  const { colors } = useTheme();
  const [info, setInfo] = useState<Info | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setInfo(await apiService.get<Info>(`/shop/orders/${orderId}/delivery`)); } catch { setInfo(null); }
  }, [orderId]);
  useEffect(() => { load(); }, [load]);

  if (!info?.is_dropship) return null;

  const confirm = async () => {
    setBusy(true);
    try {
      setInfo(await apiService.post<Info>(`/shop/orders/${orderId}/confirm-received`));
      onChanged?.();
    } catch (e: any) {
      Alert.alert('Could not confirm', e?.response?.data?.detail || 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: Colors.primary }]} testID="dropship-tracker">
      <View style={styles.head}>
        <Ionicons name="car-outline" size={20} color={Colors.primary} />
        <Text style={[styles.title, { color: colors.text }]}>Delivery by iStylist</Text>
      </View>
      {(info.steps || []).map((s) => (
        <View key={s.key} style={styles.row}>
          <Ionicons name={s.done ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={s.done ? '#16a34a' : colors.textSecondary} />
          <Text style={{ color: s.done ? colors.text : colors.textSecondary }}>{s.label}</Text>
        </View>
      ))}
      {info.promised_date && info.stage !== 'delivered' ? <Text style={[styles.meta, { color: colors.textSecondary }]}>Expected delivery by {info.promised_date}</Text> : null}
      {info.tracking_carrier || info.tracking_number ? (
        <Text style={[styles.meta, { color: colors.textSecondary }]}>Courier: {info.tracking_carrier || '-'}{info.tracking_number ? `  ·  Tracking: ${info.tracking_number}` : ''}</Text>
      ) : null}
      {info.problem ? <Text style={[styles.meta, { color: Colors.error }]}>We are looking into a delay with this order. We will update you soon.</Text> : null}
      {info.can_confirm ? (
        <TouchableOpacity disabled={busy} onPress={confirm} style={styles.btn} accessibilityRole="button" accessibilityLabel="I have received it">
          <Text style={styles.btnText}>{busy ? 'Saving…' : 'I have received it'}</Text>
        </TouchableOpacity>
      ) : null}
      {info.buyer_confirmed ? <Text style={[styles.meta, { color: '#16a34a' }]}>You confirmed this order arrived.</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: BorderRadius.lg, padding: Spacing.md, marginBottom: Spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  title: { fontSize: FontSizes.md, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 3 },
  meta: { fontSize: 13, marginTop: 6 },
  btn: { marginTop: 12, backgroundColor: Colors.primary, borderRadius: BorderRadius.md, paddingVertical: 12, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700' },
});
