import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { useMyUsername } from '../../hooks/useMyUsername';
import { useTheme } from '../../contexts/ThemeContext';
import { BorderRadius, FontSizes, Spacing } from '../../constants/theme';

/** Shows a provider how their @username looks to clients, with a shortcut to change it. */
export function UsernameShowcase({ displayName, profilePath }: { displayName: string; profilePath: string }) {
  const { colors } = useTheme();
  const router = useRouter();
  const { username: name } = useMyUsername();
  if (!name) return null;
  return (
    <View style={{ marginHorizontal: Spacing.lg, marginBottom: Spacing.md, padding: Spacing.md, borderRadius: BorderRadius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
      <Text style={{ color: colors.textSecondary, fontSize: FontSizes.xs, marginBottom: 6 }}>This is how clients see you</Text>
      <Text style={{ color: colors.text, fontSize: FontSizes.lg, fontWeight: '700' }} numberOfLines={1}>{displayName}</Text>
      <Text style={{ color: colors.primary, fontSize: FontSizes.md, fontWeight: '600' }}>@{name}</Text>
      <TouchableOpacity onPress={() => router.push(profilePath as any)} style={{ marginTop: 8 }}>
        <Text style={{ color: colors.primary, fontSize: FontSizes.sm }}>Change username</Text>
      </TouchableOpacity>
    </View>
  );
}
