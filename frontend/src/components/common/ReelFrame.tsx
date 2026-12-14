import React from 'react';
import { View } from 'react-native';

const HOLES = 40;

function Holes({ side, isDark }: { side: 'left' | 'right'; isDark: boolean }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, [side]: 3, width: 9, overflow: 'hidden', justifyContent: 'flex-start' }}>
      {Array.from({ length: HOLES }).map((_, i) => (
        <View key={i} style={{ width: 9, height: 14, marginTop: i === 0 ? 8 : 10, borderRadius: 3, backgroundColor: isDark ? 'rgba(255,255,255,0.22)' : 'rgba(192,132,252,0.55)' }} />
      ))}
    </View>
  );
}

/** Film-reel frame (sprocket holes down both sides) wrapped around a feed post. Static; scrolls with the post. */
export default function ReelFrame({ children, isDark }: { children: React.ReactNode; isDark: boolean }) {
  return (
    <View style={{ marginBottom: 12, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 15, overflow: 'hidden', backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.8)', borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(216,180,254,0.8)' }}>
      <Holes side="left" isDark={isDark} />
      <Holes side="right" isDark={isDark} />
      {children}
    </View>
  );
}
