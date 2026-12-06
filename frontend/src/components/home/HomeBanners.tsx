import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { BrandLogo } from '../branding';
import { useTheme } from '../../contexts/ThemeContext';
import { BorderRadius, FontSizes, Spacing } from '../../constants/theme';

const SLIDE_MS = 4500;

/** Home banners that slide by themselves: Book with confidence, Lifestyle, Events. Colours follow the chosen theme. */
export function HomeBanners() {
  const router = useRouter();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const slideW = width - Spacing.lg * 2;
  const ref = useRef<ScrollView>(null);
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const pausedUntil = useRef(0);

  const slides = [
    { key: 'confidence', title: 'Book with confidence', subtitle: 'Verified stylists and secure wallet payments', cta: 'Find a stylist', path: '/(tabs)/search', grad: [colors.primary, colors.secondary] },
    { key: 'lifestyle', title: 'Lifestyle', subtitle: 'Trends, looks and inspiration from stylists you can book', cta: 'Explore the feed', path: '/(tabs)/feed', grad: [colors.secondary, colors.primary] },
    { key: 'events', title: 'Events', subtitle: 'Beauty and lifestyle events near you. Grab your tickets', cta: 'See events', path: '/events', grad: [colors.primary, colors.accent || colors.secondary] },
  ];

  useEffect(() => {
    const t = setInterval(() => {
      if (Date.now() < pausedUntil.current) return;
      const next = (indexRef.current + 1) % slides.length;
      ref.current?.scrollTo({ x: next * slideW, animated: true });
      indexRef.current = next;
      setIndex(next);
    }, SLIDE_MS);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slideW]);

  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / slideW);
    indexRef.current = i;
    setIndex(i);
    pausedUntil.current = Date.now() + SLIDE_MS * 2; // do not fight the person's swipe
  };

  return (
    <View style={styles.wrap}>
      <ScrollView ref={ref} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onEnd} style={{ width: slideW }}>
        {slides.map((s) => (
          <LinearGradient key={s.key} colors={s.grad as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.banner, { width: slideW }]}>
            <View style={styles.content}>
              <Text style={styles.title}>{s.title}</Text>
              <Text style={styles.subtitle}>{s.subtitle}</Text>
              <TouchableOpacity
                style={[styles.button, { backgroundColor: colors.surfaceLight }]}
                onPress={() => router.push(s.path as any)}
                accessibilityRole="button"
                accessibilityLabel={s.cta}
              >
                <Text style={[styles.buttonText, { color: colors.primary }]}>{s.cta}</Text>
              </TouchableOpacity>
            </View>
            <BrandLogo size={56} />
          </LinearGradient>
        ))}
      </ScrollView>
      <View style={styles.dots}>
        {slides.map((s, i) => (
          <View key={s.key} style={[styles.dot, { backgroundColor: i === index ? colors.primary : colors.border }]} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginHorizontal: Spacing.lg, marginBottom: Spacing.lg, alignItems: 'center' },
  banner: { padding: Spacing.lg, borderRadius: BorderRadius.lg, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  content: { flex: 1 },
  title: { fontSize: FontSizes.xl, fontWeight: 'bold', marginBottom: 4, color: '#fff' },
  subtitle: { fontSize: FontSizes.sm, marginBottom: Spacing.sm, color: '#fff', opacity: 0.9 },
  button: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: BorderRadius.sm, alignSelf: 'flex-start' },
  buttonText: { fontSize: FontSizes.sm, fontWeight: '600' },
  dots: { flexDirection: 'row', gap: 6, marginTop: 8 },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
