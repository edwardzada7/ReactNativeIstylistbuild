import React from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';

// The Feeds tab: the usual newspaper icon with a little row of sparkles right under it, in the app's theme colours
// (they change with Christmas, Sky Blue and the other themes). A soft glow sits behind the icon when selected.
const star = (cx: number, cy: number, r: number) =>
  `M ${cx} ${cy - r} Q ${cx} ${cy} ${cx + r} ${cy} Q ${cx} ${cy} ${cx} ${cy + r} Q ${cx} ${cy} ${cx - r} ${cy} Q ${cx} ${cy} ${cx} ${cy - r} Z`;

export function FeedTabIcon({ color, size, focused }: { color: string; size: number; focused: boolean }) {
  const { colors } = useTheme();
  const main = colors.primary;
  const accent = colors.accent || colors.primary;
  return (
    <View style={{ alignItems: 'center', width: size + 14 }}>
      <View
        style={{
          width: size + 10,
          height: size + 6,
          borderRadius: (size + 10) / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: focused ? `${main}22` : 'transparent',
        }}
      >
        <Ionicons name="newspaper" size={size} color={color} />
      </View>
      <Svg width={size + 8} height={9} viewBox="0 0 32 12" style={{ marginTop: 1 }}>
        <Path d={star(6, 6, 4)} fill={accent} opacity={focused ? 1 : 0.75} />
        <Path d={star(16, 6, 5.5)} fill={main} opacity={focused ? 1 : 0.85} />
        <Path d={star(26, 6, 4)} fill={accent} opacity={focused ? 1 : 0.75} />
      </Svg>
    </View>
  );
}
