import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';

/** Small pill that says the person is checking out / booking as a guest (no account). */
export function GuestBadge({ label = 'Guest checkout' }: { label?: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.pill, { backgroundColor: `${colors.warning}22`, borderColor: `${colors.warning}66` }]} accessibilityLabel={label}>
      <Ionicons name="person-outline" size={12} color={colors.warning} />
      <Text style={{ color: colors.warning, fontSize: 11, fontWeight: '800' }}>{label.toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 12, borderWidth: 1 },
});
