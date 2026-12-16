import React from 'react';
import { View } from 'react-native';

const HOLES = 22;

function Holes({ side, isDark }: { side: 'top' | 'bottom'; isDark: boolean }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 8, right: 8, [side]: 5, height: 9, overflow: 'hidden', flexDirection: 'row' }}>
      {Array.from({ length: HOLES }).map((_, i) => (
        <View key={i} style={{ width: 14, height: 9, marginRight: 10, borderRadius: 3, backgroundColor: isDark ? 'rgba(255,255,255,0.22)' : 'rgba(192,132,252,0.55)' }} />
      ))}
    </View>
  );
}

/** Film-reel frame (sprocket holes along the top and bottom edges) wrapped around one feed post. The feed is a strip of these frames you swipe sideways. */
export default function ReelFrame({ children, isDark }: { children: React.ReactNode; isDark: boolean }) {
  return (
    <View style={{ marginHorizontal: 4, marginBottom: 12, borderRadius: 14, paddingVertical: 20, paddingHorizontal: 6, overflow: 'hidden', backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.85)', borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(216,180,254,0.8)' }}>
      <Holes side="top" isDark={isDark} />
      <Holes side="bottom" isDark={isDark} />
      {children}
    </View>
  );
}
