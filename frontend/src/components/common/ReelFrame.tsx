import React from 'react';
import { View } from 'react-native';

const HOLES = 40;

function Holes({ side, isDark }: { side: 'left' | 'right'; isDark: boolean }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, [side]: 4, width: 10, overflow: 'hidden', justifyContent: 'flex-start' }}>
      {Array.from({ length: HOLES }).map((_, i) => (
        <View key={i} style={{ width: 10, height: 14, marginTop: i === 0 ? 8 : 10, borderRadius: 3, backgroundColor: isDark ? 'rgba(255,255,255,0.22)' : 'rgba(135,206,235,0.9)' }} />
      ))}
    </View>
  );
}

/** Film-reel frame (sprocket holes down both sides) wrapped around a feed post. Static; scrolls with the post. */
export default function ReelFrame({ children, isDark }: { children: React.ReactNode; isDark: boolean }) {
  return (
    <View style={{ marginBottom: 12, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 20, overflow: 'hidden', backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.8)', borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(135,206,235,0.7)' }}>
      <Holes side="left" isDark={isDark} />
      <Holes side="right" isDark={isDark} />
      {children}
    </View>
  );
}
