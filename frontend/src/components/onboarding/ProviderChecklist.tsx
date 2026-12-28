import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import apiService from '../../services/api';
import { markTipSeen, tipSeen } from '../../utils/tips';

type Step = { key: string; label: string; hint: string; done: boolean; route: string };
type Checklist = { steps: Step[]; done: number; total: number; percent: number };

const ROUTES: Record<string, string> = {
  profile: '/(provider)/profile',
  services: '/(provider)/services',
  availability: '/(provider)/availability',
  'create-post': '/(provider)/create-post',
  withdraw: '/(provider)/withdraw',
  kyc: '/(provider)/kyc',
};

/** "Get your first booking" card for new providers: what is done, what is next. Hides itself when complete or dismissed. */
export function ProviderChecklist() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const [data, setData] = useState<Checklist | null>(null);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (!user?.auth_id) return;
    tipSeen(user.auth_id, 'provider_checklist_v2').then(setDismissed);
    apiService.get<Checklist>('/provider/onboarding-checklist').then(setData).catch(() => setData(null));
  }, [user?.auth_id]);

  if (dismissed || !data || data.done >= data.total) return null;
  const next = data.steps.filter((s) => !s.done);

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>Get your first booking</Text>
          <Text style={[styles.sub, { color: colors.textSecondary }]}>{data.done} of {data.total} done · a complete profile gets more bookings</Text>
        </View>
        <TouchableOpacity onPress={() => { setDismissed(true); markTipSeen(user?.auth_id, 'provider_checklist_v2'); }} accessibilityLabel="Hide checklist">
          <Ionicons name="close" size={20} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>
      <View style={[styles.track, { backgroundColor: colors.border }]}>
        <View style={[styles.fill, { width: `${Math.max(4, data.percent)}%` }]} />
      </View>
      {data.steps.map((s) => (
        <TouchableOpacity key={s.key} disabled={s.done} style={styles.row} onPress={() => router.push((ROUTES[s.route] || '/(provider)/profile') as any)}>
          <Ionicons name={s.done ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={s.done ? Colors.success : colors.textMuted} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: colors.text }, s.done && { textDecorationLine: 'line-through', opacity: 0.6 }]}>{s.label}</Text>
            {!s.done && next[0]?.key === s.key ? <Text style={[styles.hint, { color: colors.textSecondary }]}>{s.hint}</Text> : null}
          </View>
          {!s.done ? <Text style={styles.go}>Do it</Text> : null}
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: BorderRadius.lg, padding: Spacing.md, marginBottom: Spacing.md },
  head: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  title: { fontSize: FontSizes.lg, fontWeight: '700' },
  sub: { fontSize: FontSizes.sm, marginTop: 2 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', marginBottom: 6 },
  fill: { height: 8, borderRadius: 4, backgroundColor: Colors.primary },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  label: { fontSize: FontSizes.md },
  hint: { fontSize: FontSizes.sm, marginTop: 1 },
  go: { color: Colors.primary, fontWeight: '700', fontSize: FontSizes.sm },
});
