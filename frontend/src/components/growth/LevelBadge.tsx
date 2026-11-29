import React from 'react';
import { View, Text } from 'react-native';

const STYLES: Record<string, { emoji: string; label: string; bg: string; fg: string }> = {
  bronze: { emoji: '🥉', label: 'Bronze', bg: '#FFEDD5', fg: '#9A3412' },
  silver: { emoji: '🥈', label: 'Silver', bg: '#F1F5F9', fg: '#334155' },
  gold: { emoji: '🥇', label: 'Gold', bg: '#FEF9C3', fg: '#854D0E' },
  platinum: { emoji: '💎', label: 'Top Provider', bg: '#CFFAFE', fg: '#155E75' },
};

/** Provider level pill. Renders nothing when there is no level. */
export function LevelBadge({ level, size = 'sm' }: { level?: string | null; size?: 'sm' | 'md' }) {
  const s = level ? STYLES[level] : undefined;
  if (!s) return null;
  const md = size === 'md';
  return (
    <View
      accessibilityLabel={`${s.label} provider`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: s.bg, borderRadius: 20, paddingHorizontal: md ? 10 : 6, paddingVertical: md ? 3 : 1, alignSelf: 'flex-start' }}
    >
      <Text style={{ fontSize: md ? 13 : 10 }}>{s.emoji}</Text>
      <Text style={{ color: s.fg, fontWeight: '700', fontSize: md ? 12 : 10 }}>{s.label}</Text>
    </View>
  );
}
