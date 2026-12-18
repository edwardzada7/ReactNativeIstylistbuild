import React, { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { BorderRadius, Spacing } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';
import { formatCurrency } from '../../utils/currency';
import { Tip, tipsService } from '../../services/tips.service';

/** Provider wallet card: total tips and the latest ones with each customer's note and who it was for. */
export function TipsReceivedCard() {
  const { colors } = useTheme();
  const [data, setData] = useState<{ total: number; tips: Tip[] } | null>(null);
  useFocusEffect(useCallback(() => { tipsService.received().then(setData).catch(() => setData(null)); }, []));
  if (!data || data.tips.length === 0) return null;
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: BorderRadius.md, padding: Spacing.md, marginBottom: Spacing.md }}>
      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16 }}>Tips received · {formatCurrency(data.total)}</Text>
      {data.tips.slice(0, 5).map((t) => (
        <View key={t.id} style={{ marginTop: 10 }}>
          <Text style={{ color: colors.text, fontWeight: '700' }}>{formatCurrency(t.amount)} from {t.customer_name || 'a customer'}{t.staff_name ? ` · for ${t.staff_name}` : ''}</Text>
          {t.note ? <Text style={{ color: colors.textSecondary }}>"{t.note}"</Text> : null}
          <Text style={{ color: colors.textSecondary, fontSize: 11 }}>{new Date(t.created_at).toLocaleDateString()}</Text>
        </View>
      ))}
    </View>
  );
}
