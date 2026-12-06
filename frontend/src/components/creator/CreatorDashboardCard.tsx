import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import apiService from '../../services/api';
import { useTheme } from '../../contexts/ThemeContext';
import { BorderRadius, FontSizes, Spacing } from '../../constants/theme';

type Summary = { requests: number; awaiting_work: number; in_review: number; completed: number; earned: number };

/** Creator-only block on the provider dashboard: what needs doing, earnings and the media kit. */
export function CreatorDashboardCard() {
  const router = useRouter();
  const { colors } = useTheme();
  const [s, setS] = useState<Summary | null>(null);
  useEffect(() => { apiService.get<Summary>('/creator/summary').then(setS).catch(() => setS(null)); }, []);

  const tile = (label: string, value: string | number) => (
    <TouchableOpacity key={label} style={[styles.tile, { backgroundColor: colors.background }]} onPress={() => router.push('/(provider)/bookings' as any)} accessibilityRole="button">
      <Text style={{ color: colors.textSecondary, fontSize: FontSizes.xs }}>{label}</Text>
      <Text style={{ color: colors.text, fontSize: FontSizes.lg, fontWeight: '700' }}>{value}</Text>
    </TouchableOpacity>
  );
  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]} testID="creator-dashboard-card">
      <View style={styles.head}>
        <Text style={{ color: colors.text, fontSize: FontSizes.lg, fontWeight: '700' }}>Your content work</Text>
        <TouchableOpacity onPress={() => router.push('/(provider)/media-kit' as any)} accessibilityRole="button">
          <Text style={{ color: colors.primary, fontWeight: '600' }}>Edit media kit</Text>
        </TouchableOpacity>
      </View>
      {s ? (
        <View style={styles.grid}>
          {tile('New requests', s.requests)}
          {tile('To deliver', s.awaiting_work)}
          {tile('In client review', s.in_review)}
          {tile('Earned', `₦${Number(s.earned || 0).toLocaleString()}`)}
        </View>
      ) : <Text style={{ color: colors.textSecondary }}>Loading...</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: BorderRadius.lg, padding: Spacing.lg, marginHorizontal: Spacing.lg, marginBottom: Spacing.md },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: '48%', borderRadius: BorderRadius.md, padding: 10 },
});
