import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Image, Animated, StyleSheet, ImageSourcePropType } from 'react-native';
import apiService from '../../services/api';

type Slide = { source: ImageSourcePropType; focus?: number; ad?: { id: number; advertiser: string } };

const PHOTOS: Slide[] = [
  { source: require('../../../assets/bg/lagos-waterfront.jpg') },
  { source: require('../../../assets/bg/abuja-gate.jpg'), focus: 0.7 },
  { source: require('../../../assets/bg/enugu-keke.jpg'), focus: 0.55 },
  { source: require('../../../assets/bg/lagos-danfo.jpg') },
  { source: require('../../../assets/bg/enugu-market.jpg'), focus: 0.4 },
  { source: require('../../../assets/bg/lagos-overpass.jpg'), focus: 0.6 },
];
const SECONDS = 6;

/** City photos (and any live "Sponsored" ads) fading at the top of the login / sign-up screens. Not tappable. */
export function AuthBanner({ placement }: { placement: 'login' | 'signup' }) {
  const [slides, setSlides] = useState<Slide[]>(PHOTOS);
  const [a, setA] = useState<Slide>(PHOTOS[0]);
  const [b, setB] = useState<Slide>(PHOTOS[1]);
  const [label, setLabel] = useState<string | null>(null);
  const fade = useRef(new Animated.Value(0)).current; // 0 shows A, 1 shows B
  const idx = useRef(1);
  const bFront = useRef(false);

  useEffect(() => {
    let alive = true;
    apiService.get<any>(`/ads/active?placement=${placement}`).then((d: any) => {
      if (!alive || !d?.ads?.length) return;
      const mixed: Slide[] = [];
      PHOTOS.forEach((p, i) => {
        mixed.push(p);
        if (i % 2 === 1) {
          const ad = d.ads[Math.floor(i / 2) % d.ads.length];
          mixed.push({ source: { uri: ad.image_url }, ad: { id: ad.id, advertiser: ad.advertiser } });
        }
      });
      setSlides(mixed);
    }).catch(() => undefined);
    return () => { alive = false; };
  }, [placement]);

  useEffect(() => {
    const t = setInterval(() => {
      const s = slides[idx.current % slides.length];
      idx.current += 1;
      const toB = !bFront.current;
      if (toB) setB(s); else setA(s);
      Animated.timing(fade, { toValue: toB ? 1 : 0, duration: 1500, useNativeDriver: true }).start();
      bFront.current = toB;
      setLabel(s.ad ? s.ad.advertiser : null);
      if (s.ad) apiService.post(`/ads/${s.ad.id}/view`, { placement }).catch(() => undefined);
    }, SECONDS * 1000);
    return () => clearInterval(t);
  }, [slides, placement, fade]);

  return (
    <View style={styles.wrap} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image source={a.source} style={styles.img} resizeMode="cover" />
      <Animated.Image source={b.source} style={[styles.img, { opacity: fade }]} resizeMode="cover" />
      <View style={styles.tint} />
      {label ? <Text style={styles.tag}>Sponsored · {label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { height: 150, borderRadius: 18, overflow: 'hidden', marginTop: 12, backgroundColor: '#111' },
  img: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  tint: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(60,20,90,0.25)' },
  tag: { position: 'absolute', right: 8, bottom: 8, color: '#fff', fontSize: 11, backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, overflow: 'hidden' },
});
