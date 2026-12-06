import React, { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import apiService from '../../services/api';
import { useTheme } from '../../contexts/ThemeContext';
import { BorderRadius, FontSizes, Spacing } from '../../constants/theme';

const fmt = (n?: number | null) => (n == null ? '' : n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n));
const url = (v: string) => (/^https?:\/\//.test(v) ? v : `https://${v}`);

/** Public media kit on a creator's profile. Renders nothing if the kit is empty. */
export function CreatorKitCard({ authId }: { authId?: string | null }) {
  const { colors } = useTheme();
  const [p, setP] = useState<any>(null);
  useEffect(() => {
    if (!authId) return;
    apiService.get<any>(`/creator/profile/${authId}`).then((r) => setP(r?.profile || null)).catch(() => setP(null));
  }, [authId]);
  if (!p) return null;
  const socials = [['Instagram', p.instagram, p.followers_instagram], ['TikTok', p.tiktok, p.followers_tiktok], ['YouTube', p.youtube, p.followers_youtube]].filter((x) => x[1]);
  const links: string[] = p.portfolio_links || [];
  if (!p.niche && !socials.length && !links.length && !p.website) return null;
  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]} testID="creator-kit">
      <Text style={{ color: colors.text, fontSize: FontSizes.lg, fontWeight: '700', marginBottom: 6 }}>Media kit</Text>
      {p.niche ? <Text style={{ color: colors.text, marginBottom: 6 }}>Niche: <Text style={{ fontWeight: '700' }}>{p.niche}</Text></Text> : null}
      <View style={styles.row}>
        {socials.map(([name, v, f]) => (
          <Text key={String(name)} onPress={() => void Linking.openURL(url(String(v)))} style={[styles.chip, { color: colors.primary, borderColor: colors.border }]}>{name}{f ? ` · ${fmt(f as number)}` : ''}</Text>
        ))}
        {p.website ? <Text onPress={() => void Linking.openURL(url(p.website))} style={[styles.chip, { color: colors.primary, borderColor: colors.border }]}>Website</Text> : null}
      </View>
      {links.length ? <Text style={{ color: colors.textSecondary, marginTop: 6 }}>Portfolio</Text> : null}
      {links.map((l) => <Text key={l} onPress={() => void Linking.openURL(l)} style={{ color: colors.primary, marginTop: 2 }}>{l}</Text>)}
      {p.equipment ? <Text style={{ color: colors.textSecondary, marginTop: 6 }}>Equipment: {p.equipment}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: BorderRadius.lg, padding: Spacing.lg, marginBottom: Spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, fontSize: FontSizes.sm },
});
