import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { FontSizes, Spacing } from '../../constants/theme';
import { MascotExpression } from '../../constants/mascot';
import { Mascot } from './Mascot';

/** Mascot + short message for empty, error and waiting screens. */
export function MascotState({ expression, title, subtitle, size = 120 }: { expression: MascotExpression; title?: string; subtitle?: string; size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      <Mascot expression={expression} size={size} />
      {title ? <Text style={[styles.title, { color: colors.text }]}>{title}</Text> : null}
      {subtitle ? <Text style={[styles.sub, { color: colors.textSecondary }]}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', padding: Spacing.lg, gap: 6 },
  title: { fontSize: FontSizes.lg, fontWeight: '700', textAlign: 'center', marginTop: 6 },
  sub: { fontSize: FontSizes.sm, textAlign: 'center' },
});
