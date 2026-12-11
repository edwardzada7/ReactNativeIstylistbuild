import React from 'react';
import Svg, { Path, Circle } from 'react-native-svg';
import { useTheme } from '../../contexts/ThemeContext';

// A four-point sparkle with two smaller ones. It takes the app's theme colours (so it changes with Christmas,
// Sky Blue and the other themes), and glows a little brighter when its tab is selected.
const star = (cx: number, cy: number, r: number) =>
  `M ${cx} ${cy - r} Q ${cx} ${cy} ${cx + r} ${cy} Q ${cx} ${cy} ${cx} ${cy + r} Q ${cx} ${cy} ${cx - r} ${cy} Q ${cx} ${cy} ${cx} ${cy - r} Z`;

export function SparkleTabIcon({ size = 24, focused = false }: { size?: number; focused?: boolean }) {
  const { colors } = useTheme();
  const main = colors.primary;
  const accent = colors.accent || colors.primary;
  const op = focused ? 1 : 0.7;
  return (
    <Svg width={size + 4} height={size + 4} viewBox="0 0 24 24">
      <Path d={star(11, 13.5, 9.5)} fill={main} opacity={op} />
      <Path d={star(19.5, 5.5, 4.6)} fill={accent} opacity={op} />
      <Path d={star(4.5, 5, 3)} fill={accent} opacity={op * 0.9} />
      <Circle cx={20} cy={19} r={1.3} fill={main} opacity={op * 0.8} />
    </Svg>
  );
}
