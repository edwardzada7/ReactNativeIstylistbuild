import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Dimensions, Easing, StyleSheet, View } from 'react-native';
import { useSeasonTheme } from '../../contexts/SeasonThemeContext';

const GLYPHS: Record<string, string[]> = {
  snow: ['❄', '❅', '❆'],
  hearts: ['💖', '💕', '❤'],
  confetti: ['🎉', '✨', '🎊'],
  stars: ['✨', '🌙', '⭐'],
};
const COUNT = 8;

function Particle({ glyph, left, size, duration, delay, height }: { glyph: string; left: number; size: number; duration: number; delay: number; height: number }) {
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(y, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [y, duration, delay]);
  const translateY = y.interpolate({ inputRange: [0, 1], outputRange: [-30, height + 30] });
  const opacity = y.interpolate({ inputRange: [0, 0.1, 0.9, 1], outputRange: [0, 0.8, 0.8, 0] });
  return (
    <Animated.Text style={{ position: 'absolute', top: 0, left: `${left}%`, fontSize: size, opacity, transform: [{ translateY }] }}>
      {glyph}
    </Animated.Text>
  );
}

/** A cloud that drifts slowly across the screen. */
function Cloud({ top, size, duration, delay, width }: { top: number; size: number; duration: number; delay: number; width: number }) {
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(x, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [x, duration, delay]);
  const translateX = x.interpolate({ inputRange: [0, 1], outputRange: [-size * 1.5, width + size] });
  const opacity = x.interpolate({ inputRange: [0, 0.08, 0.92, 1], outputRange: [0, 0.75, 0.75, 0] });
  return (
    <Animated.Text style={{ position: 'absolute', top, left: 0, fontSize: size, opacity, transform: [{ translateX }] }}>☁️</Animated.Text>
  );
}

/** Light falling decorations over the whole app. Never blocks touches. */
export function SeasonEffects() {
  const { theme, effectsOn } = useSeasonTheme();
  const height = Dimensions.get('window').height;
  const width = Dimensions.get('window').width;
  const clouds = useMemo(() => {
    if (theme?.effect !== 'clouds') return [];
    return Array.from({ length: 6 }, (_, i) => ({
      id: i, top: 60 + ((i * 131) % Math.max(200, height - 220)), size: 36 + ((i * 13) % 30),
      duration: 28000 + i * 5000, delay: i * 3500,
    }));
  }, [theme, height]);
  const items = useMemo(() => {
    const g = theme?.effect ? GLYPHS[theme.effect] : null;
    if (!g) return [];
    return Array.from({ length: COUNT }, (_, i) => ({
      id: i, glyph: g[i % g.length], left: (i * 97) % 92, size: 12 + ((i * 7) % 10),
      duration: 12000 + ((i * 3) % 9) * 1000, delay: (i * 1300) % 9000,
    }));
  }, [theme]);

  if (!theme || !effectsOn || (items.length === 0 && clouds.length === 0)) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {clouds.map((c) => <Cloud key={`c${c.id}`} {...c} width={width} />)}
      {items.map((it) => <Particle key={it.id} {...it} height={height} />)}
    </View>
  );
}
