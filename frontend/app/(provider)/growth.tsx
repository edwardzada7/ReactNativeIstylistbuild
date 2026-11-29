import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { useTheme } from '../../src/contexts/ThemeContext';
import { growthService, GrowthMe } from '../../src/services/growth.service';
import { LevelBadge } from '../../src/components/growth/LevelBadge';

const Bar = ({ pct, color }: { pct: number; color: string }) => (
  <View style={{ height: 10, borderRadius: 5, backgroundColor: '#E5E7EB', overflow: 'hidden' }}>
    <View style={{ height: 10, borderRadius: 5, backgroundColor: color, width: `${Math.max(3, Math.min(100, pct))}%` }} />
  </View>
);
const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

// Profile checklist items point at web paths; map them to app screens.
const PATHS: Record<string, string> = {
  photo: '/(provider)/profile', bio: '/(provider)/profile', location: '/(provider)/profile', phone: '/(provider)/profile',
  service: '/(provider)/services', availability: '/(provider)/availability', portfolio: '/(provider)/create-post', kyc: '/(provider)/kyc',
};

export default function ProviderGrowth() {
  const router = useRouter();
  const { colors } = useTheme();
  const [data, setData] = useState<GrowthMe | null>(null);
  const [error, setError] = useState('');

  useFocusEffect(
    useCallback(() => {
      growthService.getMine().then(setData).catch((e: any) => setError(e?.friendlyMessage || 'Could not load your growth page'));
    }, [])
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>My Growth</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {!!error && <Text style={{ color: Colors.error ?? '#DC2626', textAlign: 'center', marginTop: 40 }}>{error}</Text>}
        {!data && !error && <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />}
        {data && (
          <>
            {!!data.warning && (
              <View style={[styles.card, { backgroundColor: '#FFFBEB', borderColor: '#FCD34D', borderWidth: 1 }]}>
                <Text style={{ color: '#92400E' }}>{data.warning}</Text>
              </View>
            )}

            <View style={[styles.card, { backgroundColor: colors.surface }]}>
              <View style={styles.rowBetween}>
                <View>
                  <Text style={{ color: colors.textSecondary, fontSize: FontSizes.xs }}>Your level</Text>
                  <Text style={{ color: colors.text, fontSize: FontSizes.xl, fontWeight: 'bold' }}>
                    {data.level_info ? `${data.level_info.emoji} ${data.level_info.name}` : 'Getting started'}
                  </Text>
                </View>
                <LevelBadge level={data.level_info?.key} size="md" />
              </View>
              {data.next_info ? (
                <>
                  <Text style={{ color: colors.text, fontWeight: '600', marginVertical: 8 }}>
                    You're {data.growth.progress_pct}% of the way to {data.next_info.emoji} {data.next_info.name}
                  </Text>
                  <Bar pct={data.growth.progress_pct} color={colors.primary} />
                  <View style={{ marginTop: 12, gap: 8 }}>
                    {data.growth.requirements.map((r) => (
                      <View key={r.key} style={styles.rowBetween}>
                        <Text style={{ color: colors.text }}>{r.met ? '✅' : '⬜'} {r.label}</Text>
                        <Text style={{ color: r.met ? '#15803D' : colors.textSecondary, fontWeight: r.met ? '700' : '400' }}>
                          {r.op === '<=' ? '≤ ' : ''}{fmt(r.current)} / {fmt(r.target)}
                        </Text>
                      </View>
                    ))}
                  </View>
                </>
              ) : (
                <Text style={{ color: colors.textSecondary, marginTop: 8 }}>You're at the top level. Keep your numbers up to stay here.</Text>
              )}
            </View>

            <View style={styles.statsGrid}>
              {([
                ['Completed bookings', String(data.stats.completed_bookings)],
                ['Rating', `${data.stats.rating || '-'} (${data.stats.review_count})`],
                ['Response rate', `${fmt(data.stats.response_rate)}%`],
                ['Cancellations', `${fmt(data.stats.cancellation_rate)}%`],
              ] as [string, string][]).map(([l, v]) => (
                <View key={l} style={[styles.stat, { backgroundColor: colors.surface }]}>
                  <Text style={{ color: colors.textSecondary, fontSize: FontSizes.xs }}>{l}</Text>
                  <Text style={{ color: colors.text, fontSize: FontSizes.lg, fontWeight: 'bold' }}>{v}</Text>
                </View>
              ))}
            </View>

            <View style={[styles.card, { backgroundColor: colors.surface }]}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>Profile completion: {data.profile.percent}%</Text>
              <Bar pct={data.profile.percent} color="#16A34A" />
              <View style={{ marginTop: 12, gap: 10 }}>
                {data.profile.items.map((i) => (
                  <View key={i.key} style={styles.rowBetween}>
                    <Text style={{ color: i.done ? colors.textSecondary : colors.text, textDecorationLine: i.done ? 'line-through' : 'none', flex: 1 }}>
                      {i.done ? '✅' : '⬜'} {i.label}
                    </Text>
                    {!i.done && PATHS[i.key] && (
                      <TouchableOpacity onPress={() => router.push(PATHS[i.key] as any)}>
                        <Text style={{ color: colors.primary, fontWeight: '600' }}>Do it</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ))}
              </View>
            </View>

            <View style={[styles.card, { backgroundColor: colors.surface }]}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                Achievements ({data.achievements.filter((a) => a.earned).length}/{data.achievements.length})
              </Text>
              <View style={styles.achGrid}>
                {data.achievements.map((a) => (
                  <View key={a.key} style={[styles.ach, { borderColor: a.earned ? colors.primary : colors.border, opacity: a.earned ? 1 : 0.5 }]}>
                    <Text style={{ color: colors.text, fontWeight: '600' }}>{a.emoji} {a.title}</Text>
                    <Text style={{ color: colors.textSecondary, fontSize: FontSizes.xs }}>{a.earned ? 'Earned' : a.hint}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={[styles.card, { backgroundColor: colors.surface }]}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>All levels</Text>
              {data.levels.map((l) => (
                <View key={l.key} style={{ marginTop: 10 }}>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>{l.emoji} {l.name}</Text>
                  <Text style={{ color: colors.textSecondary, fontSize: FontSizes.xs }}>
                    {l.requirements.bookings}+ bookings · {l.requirements.rating}+ rating · {l.requirements.reviews}+ reviews
                    {l.requirements.response ? ` · ${l.requirements.response}% response` : ''}{l.requirements.verified ? ' · verified' : ''}
                  </Text>
                  <Text style={{ color: colors.text, fontSize: FontSizes.xs }}>{l.benefits.join(' · ')}</Text>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  title: { fontSize: FontSizes.lg, fontWeight: 'bold' },
  content: { paddingHorizontal: Spacing.lg, paddingBottom: 60, gap: Spacing.md },
  card: { borderRadius: BorderRadius.md, padding: Spacing.md },
  cardTitle: { fontSize: FontSizes.md, fontWeight: 'bold', marginBottom: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  stat: { width: '48%', borderRadius: BorderRadius.md, padding: Spacing.md },
  achGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ach: { width: '48%', borderWidth: 1, borderRadius: BorderRadius.md, padding: 8 },
});
