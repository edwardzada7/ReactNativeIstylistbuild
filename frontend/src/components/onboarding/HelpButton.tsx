import React from 'react';
import { TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '../../contexts/ThemeContext';

/** A small "?" that opens the matching How it works topic. */
export function HelpButton({ topic }: { topic: string }) {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      onPress={() => router.push({ pathname: '/settings/how-it-works', params: { topic } } as any)}
      accessibilityRole="button"
      accessibilityLabel="How this works"
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
    >
      <Ionicons name="help-circle-outline" size={24} color={colors.textSecondary} />
    </TouchableOpacity>
  );
}
