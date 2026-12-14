import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

/** Feed background: static light purple, pink and white gradient (deep blue in dark mode). Posts are wrapped in ReelFrame. */
export default function FeedReelBackground({ isDark }: { isDark: boolean }) {
  const colors = isDark ? ['#0B2545', '#13315C', '#0B2545'] : ['#F3E8FF', '#FCE7F3', '#FFFFFF'];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient colors={colors as any} style={StyleSheet.absoluteFill} />
    </View>
  );
}
