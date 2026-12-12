import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Line, Path, Stop } from 'react-native-svg';
import { useTheme } from '../../contexts/ThemeContext';

// The Feed tab as a raised centre button: a gradient circle with a sparkle, a soft glow and little rays above it.
// Its colours come from the active theme (Christmas, Sky Blue and the others), so it always matches the app.
const star = (cx: number, cy: number, r: number) =>
  `M ${cx} ${cy - r} Q ${cx} ${cy} ${cx + r} ${cy} Q ${cx} ${cy} ${cx} ${cy + r} Q ${cx} ${cy} ${cx - r} ${cy} Q ${cx} ${cy} ${cx} ${cy - r} Z`;

function shade(hex: string, amount: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v + (amount >= 0 ? (255 - v) * amount : v * amount))));
  const r = ch((n >> 16) & 255), g = ch((n >> 8) & 255), b = ch(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

const BUTTON = 54;

export function FeedTabIcon({ focused }: { color?: string; size?: number; focused: boolean }) {
  const { colors } = useTheme();
  const main = colors.primary;
  const light = shade(main, 0.28);
  const dark = shade(main, -0.22);
  const box = BUTTON + 26;
  return (
    <View style={{ width: box, height: BUTTON + 8, alignItems: 'center', justifyContent: 'flex-start', marginTop: -26 }} pointerEvents="none">
      <Svg width={box} height={BUTTON + 8} viewBox={`0 0 ${box} ${BUTTON + 8}`}>
        <Defs>
          <LinearGradient id="feedGrad" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={light} />
            <Stop offset="1" stopColor={dark} />
          </LinearGradient>
        </Defs>
        {/* glow */}
        <Circle cx={box / 2} cy={BUTTON / 2 + 8} r={BUTTON / 2 + (focused ? 9 : 5)} fill={main} opacity={focused ? 0.22 : 0.12} />
        {/* rays */}
        {focused ? (
          <>
            <Line x1={box / 2} y1={0} x2={box / 2} y2={5} stroke={main} strokeWidth={2.2} strokeLinecap="round" />
            <Line x1={box / 2 - 13} y1={3} x2={box / 2 - 10} y2={7} stroke={main} strokeWidth={2.2} strokeLinecap="round" />
            <Line x1={box / 2 + 13} y1={3} x2={box / 2 + 10} y2={7} stroke={main} strokeWidth={2.2} strokeLinecap="round" />
          </>
        ) : null}
        {/* white ring + gradient button */}
        <Circle cx={box / 2} cy={BUTTON / 2 + 8} r={BUTTON / 2 + 2} fill="#FFFFFF" />
        <Circle cx={box / 2} cy={BUTTON / 2 + 8} r={BUTTON / 2 - 2} fill="url(#feedGrad)" />
        {/* sparkles */}
        <Path d={star(box / 2 - 1, BUTTON / 2 + 9, 14)} fill="#FFFFFF" />
        <Path d={star(box / 2 + 11, BUTTON / 2 - 2, 5.5)} fill="#FFFFFF" opacity={0.95} />
      </Svg>
    </View>
  );
}

// Label under the raised button: "Feed" in a soft pill of the theme colour.
export function FeedTabLabel({ focused }: { focused: boolean; color?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ backgroundColor: focused ? `${colors.primary}22` : 'transparent', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 1, marginTop: 2 }}>
      <Text style={{ fontSize: 12, fontWeight: '700', color: focused ? colors.primary : colors.textMuted }}>Feed</Text>
    </View>
  );
}
