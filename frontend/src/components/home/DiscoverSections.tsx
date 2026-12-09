import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { FontSizes, Spacing, BorderRadius } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { ProfileAvatar, ProviderBadges, RatingStars, VerifiedBadge, isVerifiedProfile } from '../common';
import { apiService } from '../../services/api';
import { Provider } from '../../types';

/** "Popular services", "Available now" and "Near you" rows for the user home screen. Empty rows are hidden. */
export function DiscoverSections({ providers }: { providers: Provider[] }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const [open, setOpen] = useState<Record<string, { closes_at: string }>>({});
  const [popular, setPopular] = useState<{ name: string; bookings: number }[]>([]);

  const idsKey = useMemo(() => providers.slice(0, 150).map((p) => p.user_id).filter(Boolean).join(','), [providers]);

  useEffect(() => {
    if (!idsKey) return;
    let live = true;
    apiService.get<any>(`/providers/open-now?ids=${encodeURIComponent(idsKey)}`)
      .then((r) => { if (live) setOpen(r?.open || {}); })
      .catch(() => undefined);
    return () => { live = false; };
  }, [idsKey]);

  useEffect(() => {
    let live = true;
    apiService.get<any>('/services/popular?limit=8')
      .then((r) => { if (live) setPopular(Array.isArray(r?.services) ? r.services : []); })
      .catch(() => undefined);
    return () => { live = false; };
  }, []);

  const rank = (p: Provider) => (isVerifiedProfile(p) ? 3 : 0) + Number(p.rating || 0);
  const availableNow = useMemo(
    () => providers.filter((p) => open[p.user_id]).sort((a, b) => rank(b) - rank(a)).slice(0, 10),
    [providers, open],
  );
  const userAreaId = (user as any)?.area_id;
  const nearYou = useMemo(
    () => (userAreaId ? providers.filter((p) => p.area_id === userAreaId).sort((a, b) => rank(b) - rank(a)).slice(0, 10) : []),
    [providers, userAreaId],
  );
  const areaName = nearYou[0]?.area_name;

  const header = (title: string, icon: any) => (
    <View style={styles.header}>
      <Ionicons name={icon} size={18} color={colors.primary} />
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
    </View>
  );

  const card = (p: Provider, note?: string) => (
    <TouchableOpacity
      key={p.id}
      style={[styles.card, { backgroundColor: colors.surface }]}
      onPress={() => router.push(`/provider/${p.id}` as any)}
      accessibilityRole="button"
      accessibilityLabel={p.business_name}
    >
      <ProfileAvatar
        uri={p.avatarUrl || p.user?.avatarUrl || p.profileImage || p.user?.profileImage || p.profile_image_url || p.avatar}
        name={p.business_name}
        size={56}
        type="provider"
        authId={p.user_id}
      />
      <View style={styles.nameRow}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>{p.business_name}</Text>
        <VerifiedBadge verified={isVerifiedProfile(p)} size={13} />
      </View>
      <ProviderBadges provider={p} size={10} />
      <RatingStars rating={p.rating || p.avgRating} count={p.ratingCount ?? p.reviewsCount ?? p.review_count} size={12} createdAt={p.created_at} />
      {note ? <Text style={[styles.note, { color: colors.success }]} numberOfLines={1}>{note}</Text> : null}
    </TouchableOpacity>
  );

  return (
    <>
      {popular.length > 0 && (
        <View style={styles.section}>
          {header('Popular services', 'flame-outline')}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.sm, paddingHorizontal: Spacing.lg }}>
            {popular.map((s) => (
              <TouchableOpacity
                key={s.name}
                style={[styles.chip, { borderColor: colors.border, backgroundColor: colors.surface }]}
                onPress={() => router.push({ pathname: '/(tabs)/search', params: { q: s.name } } as any)}
                accessibilityRole="button"
              >
                <Text style={{ color: colors.text, fontWeight: '600' }}>{s.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {availableNow.length > 0 && (
        <View style={styles.section}>
          {header('Available now', 'time-outline')}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.md, paddingHorizontal: Spacing.lg }}>
            {availableNow.map((p) => card(p, `Open until ${open[p.user_id]?.closes_at}`))}
          </ScrollView>
        </View>
      )}

      {nearYou.length > 0 && (
        <View style={styles.section}>
          {header(areaName ? `Near you · ${areaName}` : 'Near you', 'location-outline')}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.md, paddingHorizontal: Spacing.lg }}>
            {nearYou.map((p) => card(p))}
          </ScrollView>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: Spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: Spacing.lg, marginBottom: Spacing.sm },
  title: { fontSize: FontSizes.lg, fontWeight: '700' },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  card: { width: 150, alignItems: 'center', padding: Spacing.md, borderRadius: BorderRadius.lg, gap: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '100%', marginTop: 4 },
  name: { fontSize: FontSizes.sm, fontWeight: '700', flexShrink: 1 },
  note: { fontSize: FontSizes.xs, fontWeight: '600', marginTop: 2 },
});
