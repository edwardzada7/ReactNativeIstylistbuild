import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';

type P = { provider_type?: string; account_type?: string; gender?: string | null; available_genders?: string[] | null };

export function providerKind(p: P): 'creator' | 'event_planner' | 'business' | 'individual' | null {
  if (!p?.provider_type && !p?.account_type) return null; // unknown: show nothing rather than guess
  if (p?.provider_type === 'creator') return 'creator';
  if (p?.provider_type === 'event_planner') return 'event_planner';
  if (p?.provider_type === 'business' || p?.account_type === 'business') return 'business';
  return 'individual';
}

function genderLabel(p: P): string | null {
  const list = (p?.available_genders && p.available_genders.length ? p.available_genders : p?.gender ? [p.gender] : [])
    .map((g) => String(g).toLowerCase())
    .filter((g) => g === 'male' || g === 'female');
  const uniq = Array.from(new Set(list));
  if (!uniq.length) return null;
  if (uniq.length === 2) return 'Male & Female';
  return uniq[0] === 'male' ? 'Male' : 'Female';
}

const KIND: Record<string, { label: string; icon: any }> = {
  individual: { label: 'Independent Pro', icon: 'person-outline' },
  business: { label: 'Business', icon: 'business-outline' },
  creator: { label: 'Creator', icon: 'videocam-outline' },
  event_planner: { label: 'Event Planner', icon: 'balloon-outline' },
};

/** Account type (Independent Professional / Business / Creator) and gender, shown on every provider card. */
export function ProviderBadges({ provider, size = 11 }: { provider: P; size?: number }) {
  const { colors } = useTheme();
  const k = providerKind(provider);
  const kind = k ? KIND[k] : null;
  const gender = genderLabel(provider);
  if (!kind && !gender) return null;
  return (
    <View style={styles.row}>
      {kind ? (
        <View style={[styles.pill, { backgroundColor: `${colors.primary}1A` }]} accessibilityLabel={`Account type: ${kind.label}`}>
          <Ionicons name={kind.icon} size={size + 1} color={colors.primary} />
          <Text style={{ color: colors.primary, fontSize: size, fontWeight: '700' }}>{kind.label}</Text>
        </View>
      ) : null}
      {gender ? (
        <View style={[styles.pill, { backgroundColor: colors.surfaceLight || '#00000010' }]} accessibilityLabel={`Gender: ${gender}`}>
          <Ionicons name="people-outline" size={size + 1} color={colors.textSecondary} />
          <Text style={{ color: colors.textSecondary, fontSize: size, fontWeight: '600' }}>{gender}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 4 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 },
});
