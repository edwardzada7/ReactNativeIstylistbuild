import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { Spacing, BorderRadius } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';
import apiService from '../../services/api';

type Summary = { requested?: number; quoted?: number; accepted?: number; upcoming?: number; accepted_value?: number };

// Event planner block on the provider dashboard: requests waiting, quotes out, confirmed events.
export function EventPlannerCard() {
  const { colors } = useTheme();
  const router = useRouter();
  const [s, setS] = useState<Summary>({});
  useFocusEffect(useCallback(() => {
    apiService.get<Summary>('/event-quotes/provider/summary').then((r) => setS(r || {})).catch(() => setS({}));
  }, []));
  const tile = (label: string, value?: number, hot?: boolean) => (
    <TouchableOpacity key={label} onPress={() => router.push('/events/requests' as any)} style={[styles.tile, { backgroundColor: hot ? `${colors.primary}18` : colors.surface, borderColor: colors.border }]}>
      <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{label}</Text>
      <Text style={{ color: colors.text, fontSize: 20, fontWeight: '700' }}>{value ?? 0}</Text>
    </TouchableOpacity>
  );
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
        <Ionicons name="balloon-outline" size={18} color={colors.primary} />
        <Text style={{ flex: 1, marginLeft: 8, fontWeight: '700', color: colors.text }}>Event requests</Text>
        <TouchableOpacity onPress={() => router.push('/events/requests' as any)} accessibilityRole="button"><Text style={{ color: colors.primary, fontWeight: '700' }}>Open inbox</Text></TouchableOpacity>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {tile('New requests', s.requested, (s.requested || 0) > 0)}
        {tile('Quotes sent', s.quoted)}
        {tile('Confirmed', s.accepted)}
        {tile('Upcoming', s.upcoming)}
      </View>
      {(s.accepted_value || 0) > 0 ? <Text style={{ color: colors.textSecondary, marginTop: 10 }}>Confirmed value: ₦{Number(s.accepted_value).toLocaleString()}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: BorderRadius.md, padding: Spacing.md, marginHorizontal: Spacing.md, marginBottom: Spacing.md },
  tile: { width: '48%', borderWidth: 1, borderRadius: BorderRadius.md, padding: 10 },
});
