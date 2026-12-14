import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const FRAME_H = 240;
const FRAMES = 8;

/**
 * Feed background: a sky-blue to white gradient with a giant, slowly drifting photo reel
 * (film-strip frames with sprocket holes) behind the posts. Non-interactive; posts stay solid on top.
 */
export default function FeedReelBackground({ isDark }: { isDark: boolean }) {
  const { height, width } = useWindowDimensions();
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    // Frames are identical, so sliding by exactly 4 frames and restarting is seamless.
    const loop = Animated.loop(Animated.timing(y, { toValue: -FRAME_H * 4, duration: 60000, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [y]);

  const colors = isDark ? ['#0B2545', '#13315C', '#0B2545'] : ['#87CEEB', '#CFEAFB', '#FFFFFF'];
  const strip = isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.65)';
  const hole = isDark ? 'rgba(255,255,255,0.18)' : 'rgba(135,206,235,0.55)';
  const holes = Math.ceil(FRAME_H / 28);
  const reelW = Math.min(width, 520);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient colors={colors as any} style={StyleSheet.absoluteFill} />
      <Animated.View style={{ position: 'absolute', top: 0, left: (width - reelW) / 2, width: reelW, height: Math.max(height, FRAME_H * 4) + FRAME_H * 4, transform: [{ translateY: y }], opacity: isDark ? 0.5 : 0.75 }}>
        {Array.from({ length: Math.max(FRAMES, Math.ceil(height / FRAME_H) + 5) }).map((_, i) => (
          <View key={i} style={{ height: FRAME_H, paddingVertical: 6, backgroundColor: strip }}>
            <View style={{ flex: 1, marginHorizontal: 22, borderRadius: 6, overflow: 'hidden', borderWidth: 2, borderColor: 'rgba(255,255,255,0.9)' }}>
              <Image source={require('../../../assets/images/feed-bg.jpg')} style={{ width: '100%', height: '100%', opacity: 0.55 }} resizeMode="cover" />
            </View>
            {[0, 1].map((side) => (
              <View key={side} style={{ position: 'absolute', top: 0, bottom: 0, [side ? 'right' : 'left']: 5, width: 10, justifyContent: 'space-around', paddingVertical: 4 }}>
                {Array.from({ length: holes }).map((__, h) => (<View key={h} style={{ width: 10, height: 12, borderRadius: 3, backgroundColor: hole }} />))}
              </View>
            ))}
          </View>
        ))}
      </Animated.View>
    </View>
  );
}
