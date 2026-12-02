import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { FontSizes, Spacing, BorderRadius } from '../../constants/theme';
import { profileExtrasService, ReturnPolicy } from '../../services/profileExtras.service';

/** Seller's return policy shown to shoppers on a product page. */
export function ReturnPolicyCard({ sellerAuthId }: { sellerAuthId?: string | null }) {
  const { colors } = useTheme();
  const [policy, setPolicy] = useState<ReturnPolicy | null>(null);

  useEffect(() => {
    if (!sellerAuthId) return;
    let live = true;
    profileExtrasService.returnPolicy(sellerAuthId).then((p) => live && setPolicy(p)).catch(() => {});
    return () => { live = false; };
  }, [sellerAuthId]);

  if (!policy) return null;
  const window = policy.window_days > 0
    ? `Return window: ${policy.window_days} day${policy.window_days === 1 ? '' : 's'} after delivery`
    : 'No returns, except damaged or wrong items';
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.row}>
        <Ionicons name="return-down-back-outline" size={18} color={colors.primary} />
        <Text style={[styles.title, { color: colors.text }]}>Return policy</Text>
      </View>
      <Text style={[styles.window, { color: colors.textSecondary }]}>{window}</Text>
      <Text style={[styles.body, { color: colors.text }]}>{policy.policy}</Text>
      <View style={[styles.row, { marginTop: Spacing.md }]}>
        <Ionicons name="car-outline" size={18} color={colors.primary} />
        <Text style={[styles.title, { color: colors.text }]}>Shipping and delivery</Text>
      </View>
      <Text style={[styles.body, { color: colors.text }]}>{policy.shipping_note}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: BorderRadius.md, padding: Spacing.md, marginBottom: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  title: { fontSize: FontSizes.md, fontWeight: '700' },
  window: { fontSize: FontSizes.sm, marginTop: 4 },
  body: { fontSize: FontSizes.sm, lineHeight: 20, marginTop: Spacing.sm },
});
