import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import apiService from '../../services/api';
import { useTheme } from '../../contexts/ThemeContext';

// Delivery, refund and returns rules shown at checkout, only when the cart holds items iStylist ships itself.
export function DropshipReturnsNotice({ productIds }: { productIds: Array<number | string> }) {
  const { colors } = useTheme();
  const [info, setInfo] = useState<Record<string, any>>({});
  const key = productIds.join(',');
  useEffect(() => {
    let alive = true;
    if (!key) return;
    apiService.get<Record<string, any>>(`/shop/dropship-info?ids=${key}`).then((r) => { if (alive) setInfo(r || {}); }).catch(() => undefined);
    return () => { alive = false; };
  }, [key]);
  const rows = Object.values(info);
  if (!rows.length) return null;
  const intl = rows.some((r: any) => r.origin === 'international');
  const maxDays = Math.max(...rows.map((r: any) => Number(r.lead_days_max) || 0));
  const window = intl ? 7 : 3;
  const lines = [
    `Delivery: up to ${maxDays} days${intl ? ' (some items ship from abroad)' : ''}. Track it in My Orders.`,
    `When it arrives, tap "Confirm received". If you don't, we treat it as received ${window} days after delivery.`,
    'Report a problem (not delivered, wrong, damaged or faulty item) in the order before then, with photos, and we will refund you.',
    'Not delivered in time? You get a full refund.',
    'Opened beauty and personal-care items cannot be returned for change of mind.',
    'Refunds are paid back by iStylist, usually within a few working days.',
  ];
  return (
    <View style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.head}>
        <Ionicons name="shield-checkmark-outline" size={18} color={colors.primary} />
        <Text style={[styles.title, { color: colors.text }]}>Delivery, refunds and returns</Text>
      </View>
      {lines.map((l) => (
        <Text key={l} style={[styles.line, { color: colors.textSecondary }]}>• {l}</Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  title: { fontSize: 14, fontWeight: '700' },
  line: { fontSize: 12, lineHeight: 18, marginTop: 2 },
});
