import React, { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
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
  const [failed, setFailed] = useState(false);
  const [kit, setKit] = useState<any>(null);
  useEffect(() => {
    apiService.get<Summary>('/creator/summary').then(setS).catch(() => setFailed(true));
    apiService.get<any>('/creator/profile').then((r) => setKit(r?.profile || null)).catch(() => setKit(null));
  }, []);
  const url = (v: string) => (/^https?:\/\//.test(v) ? v : `https://${v}`);
  const socials: [string, string][] = kit ? ([['Instagram', kit.instagram], ['TikTok', kit.tiktok], ['YouTube', kit.youtube], ['Website', kit.website]] as [string, string][]).filter((x) => x[1]) : [];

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
      ) : failed ? (
        <Text style={{ color: colors.textSecondary }}>Your request numbers could not load right now. They appear here once you receive content requests.</Text>
      ) : <Text style={{ color: colors.textSecondary }}>Loading...</Text>}
      <View style={{ marginTop: 12, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 }}>
        <Text style={{ color: colors.textSecondary, fontSize: FontSizes.xs, fontWeight: '700', marginBottom: 6 }}>YOUR LINKS</Text>
        {socials.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {socials.map(([name, v]) => (
              <Text key={name} onPress={() => void Linking.openURL(url(v))} style={{ color: colors.primary, borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, fontSize: FontSizes.sm }}>{name}</Text>
            ))}
          </View>
        ) : (
          <Text onPress={() => router.push('/(provider)/media-kit' as any)} style={{ color: colors.primary }}>Add your Instagram, YouTube or TikTok so clients can see your work</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: BorderRadius.lg, padding: Spacing.lg, marginHorizontal: Spacing.lg, marginBottom: Spacing.md },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: '48%', borderRadius: BorderRadius.md, padding: 10 },
});
