import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Image, Animated, StyleSheet, ImageSourcePropType } from 'react-native';
import { WebView } from 'react-native-webview';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiService from '../../services/api';

type Slide = {
  source: ImageSourcePropType;
  focus?: number;
  seconds?: number;
  video?: string; // https URL of a short muted video; `source` is then its cover picture
  ad?: { id: number; advertiser: string };
};

// Built-in photos: used until the admin page's backgrounds arrive, and whenever there are none or the phone is offline.
const PHOTOS: Slide[] = [
  { source: require('../../../assets/bg/lagos-waterfront.jpg') },
  { source: require('../../../assets/bg/abuja-gate.jpg'), focus: 0.7 },
  { source: require('../../../assets/bg/enugu-airport-roundabout.jpg') },
  { source: require('../../../assets/bg/lagos-danfo.jpg') },
  { source: require('../../../assets/bg/abuja-zuma.jpg'), focus: 0.5 },
  { source: require('../../../assets/bg/lagos-overpass.jpg'), focus: 0.6 },
];
const SECONDS = 6;
const CACHE_KEY = (p: string) => `authBackgrounds:${p}`;

const videoHtml = (url: string, poster: string) =>
  `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>` +
  `<body style="margin:0;background:#000;overflow:hidden"><video src="${url}" poster="${poster}" autoplay muted loop playsinline ` +
  `style="position:fixed;inset:0;width:100%;height:100%;object-fit:cover"></video></body></html>`;

function fromRemote(items: any[]): Slide[] {
  return (items || [])
    .filter((b) => b?.url && (b.kind !== 'video' || b.poster_url))
    .map((b) => ({
      source: { uri: b.kind === 'video' ? b.poster_url : b.url },
      seconds: Number(b.seconds) || undefined,
      video: b.kind === 'video' ? b.url : undefined,
    }));
}

function Layer({ slide, style }: { slide: Slide; style: any }) {
  return (
    <View style={style}>
      <Image source={slide.source} style={StyleSheet.absoluteFill} resizeMode="cover" />
      {slide.video ? (
        <WebView
          key={slide.video}
          style={[StyleSheet.absoluteFill, { backgroundColor: 'transparent' }]}
          source={{ html: videoHtml(slide.video, (slide.source as any)?.uri || '') }}
          originWhitelist={['*']}
          scrollEnabled={false}
          pointerEvents="none"
          javaScriptEnabled
          mediaPlaybackRequiresUserAction={false}
          allowsInlineMediaPlayback
          androidLayerType="hardware"
          setBuiltInZoomControls={false}
        />
      ) : null}
    </View>
  );
}

/** Photos / short videos (set in the admin page) and any live "Sponsored" ads fading at the top of the login / sign-up screens. Not tappable. */
export function AuthBanner({ placement }: { placement: 'login' | 'signup' }) {
  const [base, setBase] = useState<Slide[]>(PHOTOS);
  const [ads, setAds] = useState<any[]>([]);
  const [a, setA] = useState<Slide>(PHOTOS[0]);
  const [b, setB] = useState<Slide>(PHOTOS[1]);
  const [label, setLabel] = useState<string | null>(null);
  const fade = useRef(new Animated.Value(0)).current; // 0 shows A, 1 shows B
  const idx = useRef(1);
  const bFront = useRef(false);

  useEffect(() => {
    let alive = true;
    // Last good list first (instant), then refresh from the server.
    AsyncStorage.getItem(CACHE_KEY(placement)).then((raw) => {
      if (!alive || !raw) return;
      const list = fromRemote(JSON.parse(raw));
      if (list.length) setBase(list);
    }).catch(() => undefined);
    apiService.get<any>(`/backgrounds?placement=${placement}`).then((d: any) => {
      if (!alive) return;
      const items = d?.items || [];
      AsyncStorage.setItem(CACHE_KEY(placement), JSON.stringify(items)).catch(() => undefined);
      setBase(items.length ? fromRemote(items) : PHOTOS);
    }).catch(() => undefined);
    apiService.get<any>(`/ads/active?placement=${placement}`).then((d: any) => {
      if (alive && d?.ads?.length) setAds(d.ads);
    }).catch(() => undefined);
    return () => { alive = false; };
  }, [placement]);

  const slides = useMemo<Slide[]>(() => {
    if (!ads.length) return base;
    const mixed: Slide[] = [];
    base.forEach((p, i) => {
      mixed.push(p);
      if (i % 2 === 1) {
        const ad = ads[Math.floor(i / 2) % ads.length];
        mixed.push({ source: { uri: ad.image_url }, ad: { id: ad.id, advertiser: ad.advertiser } });
      }
    });
    return mixed;
  }, [base, ads]);

  // Show the first slide as soon as the list changes.
  useEffect(() => {
    idx.current = 1;
    bFront.current = false;
    fade.setValue(0);
    setA(slides[0]);
    setB(slides[1 % slides.length]);
    setLabel(null);
  }, [slides, fade]);

  useEffect(() => {
    if (slides.length < 2) return undefined;
    let timer: ReturnType<typeof setTimeout>;
    let current = slides[0];
    const step = () => {
      const s = slides[idx.current % slides.length];
      idx.current += 1;
      const toB = !bFront.current;
      if (toB) setB(s); else setA(s);
      Animated.timing(fade, { toValue: toB ? 1 : 0, duration: 1500, useNativeDriver: true }).start();
      bFront.current = toB;
      setLabel(s.ad ? s.ad.advertiser : null);
      if (s.ad) apiService.post(`/ads/${s.ad.id}/view`, { placement }).catch(() => undefined);
      current = s;
      timer = setTimeout(step, (current.seconds || SECONDS) * 1000);
    };
    timer = setTimeout(step, (current.seconds || SECONDS) * 1000);
    return () => clearTimeout(timer);
  }, [slides, placement, fade]);

  return (
    <View style={styles.wrap} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Layer slide={a} style={styles.img} />
      <Animated.View style={[styles.img, { opacity: fade }]}>
        <Layer slide={b} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <View style={styles.tint} pointerEvents="none" />
      {label ? <Text style={styles.tag}>Sponsored · {label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { height: 150, borderRadius: 18, overflow: 'hidden', marginTop: 12, backgroundColor: '#111' },
  img: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  tint: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(60,20,90,0.25)' },
  tag: { position: 'absolute', right: 8, bottom: 8, color: '#fff', fontSize: 11, backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, overflow: 'hidden' },
});
